precision highp float;
varying vec4 col;
varying vec3 point;
varying vec2 uv;
uniform vec3 eye;
uniform float day, mist, clock;

#ifndef HALO
#include<valleyShadowProjection>
uniform sampler2D sunMap;

float shadeAt(vec3 p, vec3 normal) {
  vec2 offset = shadowUV(p) - .5;
  float fade = 1. - smoothstep(.36, .49, length(offset));
  if (fade <= 0.) return 0.;
  float texel = shadowGrid.z / shadowSpan;
  vec2 pixel = (offset + .5) / texel;
  vec2 centre = floor(pixel) + .5;
  vec2 fraction = pixel - centre;
  float depth = sunDepth(p);
  // Raise the comparison bias on steep surfaces so neighbouring samples
  // on the same wall or branch do not create stripes.
  float incidence = abs(normal.y + dot(normal.xz, sunSlope));
  vec2 slope = min(vec2(3.), abs(normal.xz) / max(incidence, 1e-8));
  float shade = 0.;
  // Quadratic weights blend comparisons continuously across texel boundaries.
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 tap = vec2(float(x), float(y));
      vec2 delta = abs(tap - fraction);
      vec2 edge = 1.5 - delta;
      vec2 w = mix(.75 - delta * delta, .5 * edge * edge, step(.5, delta));
      vec2 packedDepth = texture2D(sunMap, (centre + tap) * texel).rg;
      float gap = (depth - dot(packedDepth, vec2(1., 1./255.))) * 240.;
      float bias = .035 + shadowGrid.z * dot(slope, delta);
      shade += w.x * w.y * smoothstep(bias, bias + .12, gap);
    }
  }
  return fade * shade;
}
#endif

vec3 sky(vec3 direction) {
  float height = clamp(direction.y * 1.65, 0., 1.);
  vec3 base = mix(vec3(.35, .46, .76), vec3(.016, .036, .17), pow(height, .58));
  base = mix(base, mix(vec3(.88, .93, 1.), vec3(.14, .54, .94), sqrt(height)), day);
  base += vec3(.42, .12, .05) * exp(-abs(direction.y) * 7.) * (1. - day);
  return mix(base, vec3(.72, .8, .92), mist * .65);
}

void main() {
  vec3 direction = normalize(point - eye);
  float distanceToEye = length(point - eye);
  float fog = 1. - exp(-pow(distanceToEye * (.00172 + mist * mist * .018), 1.52));
#ifdef HALO
  float falloff = max(0., 1. - length(uv));
  gl_FragColor = vec4(col.rgb, falloff * falloff * (.38 + 1.2 * pow(falloff, 6.)) * (1. - fog * .85));
#else
  if (col.a > 8.) {
    vec3 skyColor = sky(direction);
    float moonDistance = distance(direction, normalize(vec3(.355, .236, 1.)));
    vec2 starUV = vec2(atan(direction.x, direction.z), direction.y) * 145.;
    float star = fract(sin(dot(floor(starUV), vec2(43.81, 31.74))) * 42758.215);
    skyColor += ((1. - smoothstep(.055, .057, moonDistance)) * vec3(.98, .91, .65)
               + vec3(.29, .52, .73) * exp(-moonDistance * 11.)
               + step(.986, star) * (1. - smoothstep(.0, .17, length(fract(starUV) - .5)))
               * smoothstep(.06, .35, direction.y) * (1. - day)) * (1. - mist);
    gl_FragColor = vec4(skyColor, 1.);
    return;
  }

  vec3 surface = col.rgb * mix(vec3(.46, .60, .86), vec3(.96, .98, 1.), day);
  if (col.a < .05 && col.b > .74 && col.r > .55) {
    float grains = fract(sin(dot(floor(point.xz * 21.), vec2(18.4, 88.7))) * 22435.);
    surface += .013 * (grains - .5) * (1. - smoothstep(8., 26., distanceToEye));
    surface += .015 * sin(point.x * .65 + sin(point.z) * .65 + point.z * .35);
  }
  vec3 normal = cross(dFdx(point), dFdy(point));
  if (col.a < 1. && distanceToEye > 1.) {
    float shadow = shadeAt(point, normal) * smoothstep(1., 1.6, distanceToEye)
                 * (.67 + .33 * day) * (1. - .8 * mist);
    surface *= 1. - vec3(.40, .30, .16) * shadow;
  }
  surface = mix(surface, col.rgb * 1.19, min(col.a, 1.));
  if (col.a > 1.2) surface *= 1. + .14 * sin(clock * 4. + point.x * 2.);
  gl_FragColor = vec4(mix(surface, sky(direction), fog * (1. - min(.69, col.a * .48))), 1.);
#endif
}
