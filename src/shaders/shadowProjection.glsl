uniform vec3 shadowGrid; // projected centre in metres, texel size in metres
const vec2 sunSlope = vec2(SUN_SLOPE_X, SUN_SLOPE_Z);
const float shadowSpan = SHADOW_SPAN;
vec2 shadowUV(vec3 p) {
  return (p.xz - p.y * sunSlope - shadowGrid.xy) / shadowSpan + .5;
}
// Reserve room below the lake and above the highest tree at the summit.
float sunDepth(vec3 p) { return (220. - p.y) / 240.; }
