import {
  chairlift,
  liftLength,
  type Save,
  Mission,
  Weapon,
  Upgrade,
  ground,
  sin,
  cos,
  PI,
  clamp,
  wrap,
  max,
  toward,
  district,
} from './valley'
import { Geo, gold, type Mesh, type renderer } from './render'
import type { Goal } from './objectives'
import type { World } from './world'
import type { Snowmobile } from './snowmobile'
import type { Weapons } from './weapons'
import { viewModel, snowmobileModel, gift, snowGear } from './models'

type Pose = {
  bob: number
  heading: number
  roll: number
  zoomMix: number
  reach: number
  recoil: number
  motor: Snowmobile
  sliding: boolean
}
const ringShape = { segments: 16, radius: 5, centerHeight: 3, thickness: 0.135 }
const visibility = { minCheer: 15, firstGifts: 5, alwaysVisible: [9, 22, 24], cheerPerLayer: 25 }
const handMotion = {
  referenceScale: 0.8,
  zoomShift: 0.14,
  switchShift: 0.095,
  bob: 0.36,
  reloadRate: 2.55,
  reloadDrop: 0.207,
  reloadTilt: 0.32,
  reachHeight: 0.16,
  reachDistance: 0.3,
  switchDrop: 0.62,
  switchPitch: 0.61,
  switchTilt: 0.42,
  recoilDistance: 0.28,
  recoilPitch: 0.86,
}
const cockpit = {
  restPitch: 0.12,
  pitchScale: 0.48,
  minTravel: -0.15,
  maxTravel: 0.11,
  travelScale: 0.12,
}

function raceRing(color: number) {
  const { segments, radius, centerHeight, thickness } = ringShape
  const geometry = new Geo()
  function point(segment: number): [number, number, number] {
    const angle = (segment * PI) / (segments / 2)
    return [radius * cos(angle), centerHeight + radius * sin(angle), 0]
  }
  for (let index = 0; index < segments; index++)
    geometry.line(point(index), point(index + 1), thickness, color, 1)
  return geometry.mesh()
}

export function createSceneModels(
  state: Save,
  world: World,
  camera: ReturnType<typeof renderer>['camera'],
  weapons: Weapons,
) {
  const { things } = world
  let signature = ''
  let model = ''
  let gear: Mesh | undefined
  let hands: Mesh
  const cars = state.cars.map(() => snowmobileModel()),
    loads = cars.map(() => {
      const geometry = new Geo()
      gift(geometry, 0, 0, 0, 1)
      return geometry.mesh()
    })

  const gates = [raceRing(gold), raceRing(0x21dfff)]
  const has = (id: string) => state.found.includes(id)
  const hasUpgrade = (id: number) => state.up.includes(id)

  function giftVisible(id: string, x: number, z: number) {
    const index = Number(id.slice('gift'.length))
    return (
      state.cheer[district(x, z)] > visibility.minCheer ||
      index < visibility.firstGifts ||
      visibility.alwaysVisible.includes(index)
    )
  }
  function refresh() {
    const signatureKey = [
      ...state.cheer,
      state.found.join(),
      ...state.up,
      state.history.length,
      state.stored,
    ].join('|')
    if (signature === signatureKey) return
    signature = signatureKey

    for (const thing of things)
      thing.mesh?.setEnabled(
        !has(thing.id) && (thing.kind !== 'gift' || giftVisible(thing.id, thing.x, thing.z)),
      )
    world.decor.forEach((group, districtIndex) =>
      group.forEach((mesh, layer) => {
        const lit = state.cheer[districtIndex] > layer * visibility.cheerPerLayer
        mesh.setEnabled(lit)
        world.bulbs[districtIndex][layer].setEnabled(lit)
      }),
    )
    world.topper.setEnabled(!has('star'))
    world.coal.setEnabled(has('star'))
    world.starGlow.setEnabled(!has('star'))
    world.gate.setEnabled(!hasUpgrade(Upgrade.GhostRun))
    world.trophies.forEach((mesh, index) => mesh.setEnabled(state.history.includes(index)))
    world.vault.forEach((mesh, index) => mesh.setEnabled(index < state.stored))
    world.annex.setEnabled(hasUpgrade(Upgrade.VaultAnnex))
    world.vaultDoor.setEnabled(!hasUpgrade(Upgrade.VaultAnnex))
  }

  function updateViewModel({ bob, heading, roll, zoomMix, reach, recoil, motor, sliding }: Pose) {
    const ride = state.cars[state.ride]
    const carrying = state.bag > 0 || state.job?.id === Mission.DownhillDash
    const goldCuffs = hasUpgrade(Upgrade.GoldCuffs)
    const quiet = state.settings.reduced
    const { shown, reload } = weapons
    const drop = quiet ? 0 : weapons.dip ** 2 * (3 - 2 * weapons.dip)

    const key = [state.mode, shown, carrying, goldCuffs, state.comet].join()
    if (model !== key) {
      hands?.dispose()
      gear?.dispose()
      gear = sliding ? snowGear(state.mode, state.comet) : undefined
      if (gear) gear.parent = camera
      model = key

      hands = viewModel(state.mode, shown, carrying, goldCuffs)
      if (!ride) hands.parent = camera
    }
    const scale = Math.tan(camera.fov * 0.5) / handMotion.referenceScale
    if (gear) {
      // The skis point along the run even while the player looks over a shoulder.
      gear.rotation.y = wrap(heading - state.yaw)
      gear.rotation.x = clamp(0.22 - state.pitch, -1.2, 1.4)
      gear.rotation.z = -roll
      gear.scaling.set(scale, scale, 1)
    }
    hands.scaling.set(scale, scale, 1)
    hands.position.set(
      (-zoomMix * handMotion.zoomShift + drop * handMotion.switchShift) * scale,
      (shown >= 0
        ? -0.046 - zoomMix * (shown === Weapon.SnowballLauncher ? 0.04 : -0.01)
        : carrying
          ? -0.035
          : 0) -
        bob * handMotion.bob -
        Math.sin(max(0, reload) * handMotion.reloadRate) * handMotion.reloadDrop +
        reach * handMotion.reachHeight -
        drop * handMotion.switchDrop * scale,
      (shown >= 0 ? 0.12 : 0) + reach * handMotion.reachDistance - recoil * handMotion.recoilDistance,
    )
    hands.rotation.x = -recoil * handMotion.recoilPitch + drop * handMotion.switchPitch
    hands.rotation.z =
      Math.sin(reload * handMotion.reloadRate) * handMotion.reloadTilt - drop * handMotion.switchTilt
    if (ride) {
      // Anchor the machine in world space. Looking down and over a shoulder
      // must not pivot the seat or handlebars with the camera.
      hands.position.copyFrom(camera.position)
      hands.rotation.y = ride.yaw
      hands.rotation.x = cockpit.restPitch + (quiet ? 0 : motor.pitch * cockpit.pitchScale)
      hands.rotation.z = quiet ? 0 : -motor.lean
      if (!quiet)
        hands.position.y -=
          clamp(motor.travel, cockpit.minTravel, cockpit.maxTravel) * cockpit.travelScale
    }
  }

  function updateWorldModels(goal: Goal | undefined) {
    cars.forEach((mesh, index) => {
      const vehicle = state.cars[index]
      mesh.setEnabled(state.ride !== index)
      mesh.position.set(vehicle.x, ground(vehicle.x, vehicle.z), vehicle.z)
      mesh.rotation.y = vehicle.yaw
      const cargo = loads[index]
      cargo.setEnabled(state.ride !== index && vehicle.load > 0)
      cargo.position.set(vehicle.x - sin(vehicle.yaw), mesh.position.y + 1, vehicle.z - cos(vehicle.yaw))
    })
    world.chairs.forEach((mesh, index) => {
      const { cableSpeed, spacing, baseZ, centerX, laneOffset, height } = chairlift
      const distance = (state.elapsed * cableSpeed + index * spacing) % (liftLength * 2)
      const uphill = distance < liftLength
      const z = baseZ - (uphill ? distance : liftLength * 2 - distance)
      mesh.position.set(centerX + (uphill ? laneOffset : -laneOffset), ground(centerX, z) + height, z)
    })
    gates.forEach((mesh, index) => {
      mesh.setEnabled(
        !!goal &&
          ['gate', 'ice'].includes(goal.id) &&
          index === +(state.job?.id === Mission.SlalomSpecial),
      )
      if (goal) {
        mesh.position.set(goal.x, ground(goal.x, goal.z), goal.z)
        mesh.rotation.y = goal.id === 'ice' ? toward(state, goal) : 0
      }
    })
    refresh()
  }

  return { updateViewModel, updateWorldModels }
}
