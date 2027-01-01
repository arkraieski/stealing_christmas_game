precision highp float;
attribute vec3 position;
uniform mat4 world;
#include<valleyShadowProjection>
void main() {
  vec3 p = (world * vec4(position, 1.)).xyz;
  gl_Position = vec4(vec3(shadowUV(p), sunDepth(p)) * 2. - 1., 1.);
}
