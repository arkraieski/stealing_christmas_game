import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'

// Project along the valley's sun direction. A fixed ground footprint keeps
// shadows stable when the player turns, changes FOV or rides the lift.
const span = 152
const resolutions = [768, 1536, 2048]
const lightX = 0.42
const lightZ = 0.78
const projection = `
uniform vec3 shadowGrid; // projected centre in metres, texel size in metres
const vec2 sunSlope = vec2(${lightX}, ${lightZ});
const float shadowSpan = ${span}.0;
vec2 shadowUV(vec3 p) {
  return (p.xz - p.y * sunSlope - shadowGrid.xy) / shadowSpan + .5;
}
// Reserve room below the lake and above the highest tree at the summit.
float sunDepth(vec3 p) { return (220. - p.y) / 240.; }
`

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
${projection}
void main() {
  vec3 p = (world * vec4(position, 1.)).xyz;
  gl_Position = vec4(vec3(shadowUV(p), sunDepth(p)) * 2. - 1., 1.);
}`

// Store depth in two bytes so the pass works without floating-point targets.
const fragmentSource = `
precision highp float;
void main() {
  float depth = gl_FragCoord.z * 255.;
  gl_FragColor = vec4(floor(depth) / 255., fract(depth), 0., 1.);
}`

export const shadowShader = `
${projection}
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
}`

export function createShadows(scene: Scene, surface: ShaderMaterial) {
  const map = new RenderTargetTexture('Sun shadows', resolutions[1], scene, {
    samplingMode: Texture.NEAREST_SAMPLINGMODE,
  })
  map.clearColor = new Color4(1, 1, 1, 1)
  map.renderParticles = false
  const caster = new ShaderMaterial(
    'Sun depth',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: ['world', 'shadowGrid'],
    },
  )
  caster.backFaceCulling = false
  const grid = new Vector3()
  map.renderListPredicate = (mesh) => {
    if (mesh.material !== surface || mesh.renderingGroupId || !mesh.isEnabled() || !mesh.isVisible)
      return false
    if (mesh.name === 'sky' || mesh.name === 'snowfield' || mesh.name === 'fx') return false
    // Include off-screen casters, e.g. a tree behind the camera.
    const bounds = mesh.getBoundingInfo().boundingSphere
    const { x, y, z } = bounds.centerWorld
    const reach = span / 2 + bounds.radiusWorld * 1.5
    if (Math.abs(x - y * lightX - grid.x) > reach || Math.abs(z - y * lightZ - grid.y) > reach)
      return false
    if (mesh.getMaterialForRenderPass(map.renderPassId) !== caster)
      map.setMaterialForRendering(mesh, caster)
    return true
  }
  scene.customRenderTargets.push(map)
  surface.setTexture('sunMap', map)
  return (eye: Vector3, quality: number) => {
    const size = resolutions[quality]
    if (map.getRenderWidth() !== size) map.resize(size)
    const texel = span / size
    const snap = (value: number) => Math.round(value / texel) * texel
    grid.set(snap(eye.x - eye.y * lightX), snap(eye.z - eye.y * lightZ), texel)
    caster.setVector3('shadowGrid', grid)
    surface.setVector3('shadowGrid', grid)
  }
}
