import { ShaderStore } from '@babylonjs/core/Engines/shaderStore'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import shadowProjection from './shaders/shadowProjection.glsl?raw'
import vertexSource from './shaders/shadowMap.vert.glsl?raw'
import fragmentSource from './shaders/shadowMap.frag.glsl?raw'

// Project along the valley's sun direction. A fixed ground footprint keeps
// shadows stable when the player turns, changes FOV or rides the lift.
const span = 152
const resolutions = [768, 1536, 2048]
const lightX = 0.42
const lightZ = 0.78

// Both passes must use the same projection as the CPU's shadow grid and culling.
ShaderStore.IncludesShadersStore.valleyShadowProjection = shadowProjection
export const shadowDefines = [
  `#define SUN_SLOPE_X ${lightX}`,
  `#define SUN_SLOPE_Z ${lightZ}`,
  `#define SHADOW_SPAN ${span.toFixed(1)}`,
]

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
      defines: shadowDefines,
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
