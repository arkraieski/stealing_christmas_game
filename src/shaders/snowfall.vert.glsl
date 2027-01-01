precision highp float;
attribute vec3 position;
attribute vec4 variation;
uniform mat4 view, projection;
uniform vec3 eye;
uniform float clock, drift, pixelScale;
uniform vec4 footprints[ROOF_COUNT];
uniform float ceilings[ROOF_COUNT];
uniform int activeRoofs;
varying float opacity;

void main() {
  const float width = FIELD_WIDTH;
  float phase = variation.x * 6.283185;
  float flutter = phase + clock * mix(0.8, 1.7, variation.y);
  float fall = mix(1.05, 2.95, variation.y);
  vec3 motion = vec3(drift + 0.32 * sin(flutter),
                     -clock * fall + 0.07 * sin(flutter * 1.6),
                     0.35 * drift + 0.25 * cos(flutter * 0.8));

  // Wrap in world space. Fade before crossing a boundary or passing the eye.
  vec3 offset = mod(position + motion - eye + width * 0.5, width) - width * 0.5;
  float distanceToEye = length(offset);
  float fade = smoothstep(1.0, 2.8, distanceToEye)
             * (1.0 - smoothstep(width * 0.34, width * 0.5, distanceToEye));
  opacity = fade * mix(0.32, 0.88, variation.w);
  float diameter = mix(1.25, 3.95, variation.z) * 10.0 / max(distanceToEye, 1.0);
  gl_PointSize = clamp(diameter, 1.25, 5.5) * pixelScale;
  gl_Position = projection * vec4(mat3(view) * offset, 1.0);
  if (fade == 0.0 || any(greaterThan(abs(gl_Position.xy), vec2(gl_Position.w)))) return;

  vec3 point = eye + offset;
  for (int i = 0; i < ROOF_COUNT; i++) {
    if (i >= activeRoofs) break;
    vec4 bounds = footprints[i];
    if (point.y < ceilings[i] && all(greaterThanEqual(point.xz, bounds.xy))
                              && all(lessThanEqual(point.xz, bounds.zw))) {
      opacity = 0.0;
      break;
    }
  }
}
