precision highp float;
varying float opacity;
void main() {
  float radius = length(gl_PointCoord * 2.0 - 1.0);
  gl_FragColor = vec4(0.97, 0.99, 1.0, opacity * (1.0 - smoothstep(0.48, 1.0, radius)));
}
