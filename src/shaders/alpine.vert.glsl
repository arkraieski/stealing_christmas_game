precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 world, view, projection;
varying vec4 col;
varying vec3 point;
varying vec2 uv;

void main() {
  point = (world * vec4(position, 1.)).xyz;
  col = color;
  vec4 viewPosition = view * vec4(point, 1.);
#ifdef HALO
  float corner = mod(float(gl_VertexID), 4.);
  uv = vec2(corner == 0. || corner == 3. ? -1. : 1., corner < 2. ? -1. : 1.);
  viewPosition.xy += uv * color.a / (corner + 1.);
  viewPosition.z -= min(.25, .045 * viewPosition.z);
#else
  uv = vec2(0.);
#endif
  gl_Position = projection * viewPosition;
}
