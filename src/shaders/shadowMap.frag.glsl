// Store depth in two bytes so the pass works without floating-point targets.
precision highp float;
void main() {
  float depth = gl_FragCoord.z * 255.;
  gl_FragColor = vec4(floor(depth) / 255., fract(depth), 0., 1.);
}
