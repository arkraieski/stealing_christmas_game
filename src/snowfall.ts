import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { ground, lodge, rng, Weather, type Save } from './valley'
import type { World } from './world'
import vertexSource from './shaders/snowfall.vert.glsl?raw'
import fragmentSource from './shaders/snowfall.frag.glsl?raw'

// Counts cover the whole volume around the player, including behind the camera.
const conditions: Record<number, { count: number; wind: number }> = {
  [Weather.LightSnow]: { count: 3400, wind: 0.85 },
  [Weather.Clear]: { count: 0, wind: 0 },
  [Weather.HeavySnow]: { count: 11000, wind: 2.3 },
  [Weather.Fog]: { count: 1200, wind: 0.45 },
  [Weather.Blizzard]: { count: 23000, wind: 10 },
}
const capacity = Math.max(...Object.values(conditions).map(({ count }) => count))
const transitionSeconds = 1.5
const fieldWidth = 36

// Closed buildings already hide flakes through depth testing. Mask the open
// interiors too, so snow stays visible through a doorway from either side.
function snowShelters(world: World) {
  const footprints: number[] = []
  const ceilings: number[] = []
  for (const { x, z, width, depth, height, open } of world.buildings) {
    if (!open) continue
    footprints.push(x - width / 2, z - depth / 2, x + width / 2, z + depth / 2)
    ceilings.push(ground(x, z) + height)
  }
  footprints.push(-lodge.halfWidth, lodge.backZ, lodge.halfWidth, lodge.roofEdgeZ)
  ceilings.push(ground(0, lodge.backZ) + 6)
  // The vault annex is only included after it has been purchased.
  const { minimum, maximum } = world.annex.getBoundingInfo().boundingBox
  footprints.push(minimum.x, minimum.z, maximum.x, maximum.z)
  ceilings.push(maximum.y)
  return { footprints, ceilings }
}

export function createSnowfall(scene: Scene, world: World) {
  // One point per flake, seeded independently of the valley and gameplay.
  const random = rng(812)
  const flakes = new Mesh('snowfall', scene)
  flakes.isUnIndexed = true
  flakes.isPickable = false
  flakes.alwaysSelectAsActiveMesh = true
  const positions = Float32Array.from({ length: capacity * 3 }, () => random() * fieldWidth)
  const variations = Float32Array.from({ length: capacity * 4 }, random)
  flakes.setVerticesData('position', positions)
  flakes.setVerticesData('variation', variations, false, 4)
  const { footprints, ceilings } = snowShelters(world)
  const material = new ShaderMaterial('snowfall', scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'variation'],
    uniforms: ['view', 'projection', 'eye', 'clock', 'drift', 'pixelScale', 'footprints', 'ceilings', 'activeRoofs'],
    defines: [`#define ROOF_COUNT ${ceilings.length}`, `#define FIELD_WIDTH ${fieldWidth.toFixed(1)}`],
    needAlphaBlending: true,
  })
  material.setArray4('footprints', footprints).setFloats('ceilings', ceilings)
  material.pointsCloud = true
  material.disableDepthWrite = true
  flakes.material = material

  let count = 0
  let wind = 0
  let drift = 0
  let lastTime: number | undefined
  return (state: Save, eye: Vector3) => {
    const weather = conditions[state.weather]
    const time = state.elapsed
    // A new game or an earlier save can rewind the simulation clock.
    const dt = lastTime === undefined || time < lastTime ? undefined : time - lastTime
    const blend = dt === undefined ? 1 : 1 - Math.exp(-dt * 4 / transitionSeconds)
    lastTime = time
    count += (weather.count - count) * blend
    wind += (weather.wind - wind) * blend
    const gust = 1 + 0.32 * Math.sin(time * 0.78) + 0.15 * Math.sin(time * 1.93)
    drift += (dt ?? 0) * wind * gust
    flakes.setEnabled(!state.settings.reduced && count >= 0.5)
    if (!flakes.isEnabled()) return
    flakes.subMeshes[0].verticesCount = Math.round(count)
    material.setVector3('eye', eye)
      .setInt('activeRoofs', world.annex.isEnabled() ? ceilings.length : ceilings.length - 1)
      .setFloat('clock', time)
      .setFloat('drift', drift)
      .setFloat('pixelScale', 1 / scene.getEngine().getHardwareScalingLevel())
  }
}
