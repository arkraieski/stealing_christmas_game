import {
  chairlift,
  liftLength,
  type Save,
  type SkiCourse,
  Mission,
  Weapon,
  Upgrade,
  ground,
  skiCourses,
  sin,
  cos,
  PI,
  clamp,
  wrap,
  max,
  toward,
} from './valley'
import { Geo, gold, dark, type Mesh, type renderer } from './render'
import type { Goal } from './objectives'
import type { World } from './world'
import { litLayers } from './cheer'
import { createSnowfall } from './snowfall'
import type { Snowmobile } from './snowmobile'
import type { Weapons } from './weapons'
import { viewModel, snowmobileModel, patrolSnowmobile, gift, snowGear, christmasFir } from './models'
import { carryingTree, livingRoomTree, lodgeTree, treeStage } from './treeHeist'
import { type PatrolSled, patrolSledLimit } from './patrolSled'

type Pose = {
  bob: number
  heading: number
  roll: number
  zoomMix: number
  scoped: boolean
  reach: number
  recoil: number
  motor: Snowmobile
  sliding: boolean
  railPose?: { grade: number; yaw: number }
}
const ringShape = { segments: 16, radius: 5, centerHeight: 3, thickness: 0.135 }
const handMotion = {
  referenceScale: 0.8,
  zoomShift: 0.14,
  telescopeOffset: 0.075,
  telescopeDrop: 0.065,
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

function skiGate(course: SkiCourse, index: number, slalom: boolean) {
  const { x, z } = course.gates[index]
  const finish = index === course.gates.length - 1
  const color = index % 2 ? 0x0955ff : 0xf11632
  const white = 0xffffff
  const g = new Geo()
  const width = slalom ? 1.32 : 1.02
  const radius = slalom ? 0.083 : 0.063
  for (const side of [-1, 1]) {
    // Anchor the inner poles separately on the cross slope. Fabric extends
    // outwards, leaving exactly the scored opening between the two panels.
    const inner = x + side * (course.halfWidth + radius)
    const y = ground(inner, z)
    function pole(px: number) {
      g.box(px, y + 0.75, z, radius * 2, 3.1, radius * 2, color, 0.95)
      for (const band of [0.34, 1.91, 2.16])
        g.box(px, y + band, z, radius * 2.1, 0.12, radius * 2.1, white, 0.95)
    }
    pole(inner)
    if (slalom && !finish) continue
    pole(inner + side * width)
    const mid = inner + side * width / 2
    if (finish) {
      const tile = width / 6
      for (let col = 0; col < 6; col++)
        for (let row = 0; row < 4; row++)
          g.box(mid + (col - 2.5) * tile, y + 0.99 + row * tile, z,
            tile, tile, 0.045, (row + col) % 2 ? dark : white, 0.88)
    } else {
      g.box(mid, y + 1.32, z, width, 0.86, 0.045, color, 1)
      for (const sign of [-1, 1]) {
        g.box(mid, y + 1.32 + sign * 0.36, z, width, 0.045, 0.05, white, 1)
        g.box(mid, y + 1.32 + sign * 0.11, z - 0.03, 0.51, 0.105, 0.025,
          white, 1, side * sign * 0.48)
      }
    }
  }
  return g.mesh('ski gate')
}

export function createSceneModels(
  state: Save,
  world: World,
  camera: ReturnType<typeof renderer>['camera'],
  weapons: Weapons,
) {
  const { things } = world
  const updateSnowfall = createSnowfall(camera.getScene(), world)
  let signature = ''
  let model = ''
  let gear: Mesh | undefined
  let hands: Mesh
  const cars = state.cars.map(() => snowmobileModel()),
    loads = cars.map((vehicle) => {
      const geometry = new Geo()
      gift(geometry, 0, 0, 0, 1)
      const cargo = geometry.mesh()
      cargo.parent = vehicle
      cargo.position.set(0, 1, -1)
      return cargo
    })

  const fir = christmasFir()
  const strappedFir = christmasFir(true)
  strappedFir.rotation.z = -PI / 2
  strappedFir.position.set(-1.6, 1.74, -1.14)
  const ring = raceRing(gold)
  const courses = Object.keys(skiCourses).map(Number).map((id) => {
    const course = skiCourses[id]!
    const gates = course.gates.map((_, index) => skiGate(course, index, id === Mission.SlalomSpecial))
    return { id, gates }
  })
  const patrolVehicles = Array.from({ length: patrolSledLimit }, (_, index) => patrolSnowmobile(index))
  const has = (id: string) => state.found.includes(id)
  const hasUpgrade = (id: number) => state.up.includes(id)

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

    for (const thing of things) thing.mesh?.setEnabled(!has(thing.id))
    world.decor.forEach((group, districtIndex) =>
      group.forEach((mesh, layer) => {
        const lit = layer < litLayers(state.cheer[districtIndex])
        mesh.setEnabled(lit)
        world.bulbs[districtIndex][layer].setEnabled(lit)
      }),
    )
    const square = litLayers(state.cheer[2])
    world.shutters.forEach((mesh, row) => mesh.setEnabled(square <= row + 1))
    const litStar = square > 0 && !has('star')
    world.topper.setEnabled(litStar)
    world.coal.setEnabled(has('star'))
    world.starGlow.setEnabled(litStar)
    world.gate.setEnabled(!hasUpgrade(Upgrade.GhostRun))
    world.trophies.forEach((mesh, index) => mesh.setEnabled(state.history.includes(index)))
    world.vault.forEach((mesh, index) => mesh.setEnabled(index < state.stored))
    world.annex.setEnabled(hasUpgrade(Upgrade.VaultAnnex))
    world.vaultDoor.setEnabled(!hasUpgrade(Upgrade.VaultAnnex))
  }

  function updateViewModel({ bob, heading, roll, zoomMix, scoped, reach, recoil, motor, sliding, railPose }: Pose) {
    const ride = state.cars[state.ride]
    const carrying = state.bag > 0 || state.job?.id === Mission.DownhillDash
    const goldCuffs = hasUpgrade(Upgrade.GoldCuffs)
    const quiet = state.settings.reduced
    const { shown, reload } = weapons
    const drop = quiet ? 0 : weapons.dip ** 2 * (3 - 2 * weapons.dip)

    const tree = carryingTree(state.job)
    const key = [state.mode, shown, carrying, goldCuffs, state.comet, state.twinTips, tree].join()
    if (model !== key) {
      if (strappedFir.parent === hands) strappedFir.parent = null
      hands?.dispose()
      gear?.dispose()
      gear = sliding ? snowGear(state.mode, state.comet, state.twinTips) : undefined
      if (gear) gear.parent = camera
      model = key

      hands = viewModel(state.mode, shown, carrying, goldCuffs, tree)
      if (!ride) hands.parent = camera
    }
    hands.isVisible = !scoped
    const scale = Math.tan(camera.fov * 0.5) / handMotion.referenceScale
    if (gear) {
      gear.isVisible = !scoped
      // The skis point along the run even while the player looks over a shoulder.
      gear.rotation.y = wrap(heading - state.yaw)
      const pitch = railPose ? -Math.atan(railPose.grade * cos(heading - railPose.yaw)) : 0.22
      gear.rotation.x = clamp(pitch - state.pitch, -1.2, 1.4)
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
    if (shown === Weapon.NorthStar) {
      hands.position.x += handMotion.telescopeOffset * scale
      hands.position.y -= handMotion.telescopeDrop * scale
    }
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

  function updateWorldModels(
    goal: Goal | undefined,
    coasting: WeakMap<Save['cars'][number], Snowmobile>,
    sleds: readonly PatrolSled[],
  ) {
    updateSnowfall(state, camera.position)
    const hour = state.cheer[2] ? state.hour : 0
    world.clock.hour.rotation.z = -hour * PI / 6
    world.clock.minute.rotation.z = -hour * 2 * PI
    patrolVehicles.forEach(({ vehicle, rider, lamps }, index) => {
      const sled = sleds[index]
      vehicle.setEnabled(!!sled)
      if (!sled) return
      vehicle.position.set(sled.x, ground(sled.x, sled.z) + sled.motion.travel, sled.z)
      vehicle.rotation.set(sled.motion.pitch, sled.yaw, -sled.motion.lean)
      rider.setEnabled(!!sled.rider)
      const activeLamp = Math.floor(state.elapsed * 4 + index) % lamps.length
      lamps.forEach((lamp, side) => lamp.setEnabled(state.settings.reduced || side === activeLamp))
    })
    const job = state.job?.id === Mission.HomeForTheHolidays ? state.job : null
    const loaded = job?.treeRide
    const delivered = job ? job.step === treeStage.delivered : state.history.includes(Mission.HomeForTheHolidays)
    const location = job?.looseTree ?? (delivered ? lodgeTree : livingRoomTree)
    fir.setEnabled(!carryingTree(job) && loaded === undefined)
    fir.position.set(location.x, ground(location.x, location.z) + (job?.looseTree ? 0.76 : 0.17), location.z)
    fir.rotation.z = job?.looseTree ? -PI / 2 : 0
    strappedFir.setEnabled(loaded !== undefined)
    if (loaded !== undefined) {
      // The world snowmobile is hidden for its driver. Keep the rack visible when looking back.
      strappedFir.parent = loaded === state.ride ? hands : cars[loaded]
      strappedFir.position.y = loaded === state.ride ? 0.38 : 1.74
    }
    cars.forEach((mesh, index) => {
      const vehicle = state.cars[index]
      const motion = coasting.get(vehicle)
      mesh.setEnabled(state.ride !== index)
      mesh.position.set(vehicle.x, ground(vehicle.x, vehicle.z) + (motion?.travel ?? 0), vehicle.z)
      mesh.rotation.set(motion?.pitch ?? 0, vehicle.yaw, -(motion?.lean ?? 0))
      loads[index].setEnabled(vehicle.load > 0 && loaded !== index)
    })
    world.chairs.forEach((mesh, index) => {
      const { cableSpeed, spacing, baseZ, centerX, laneOffset, height } = chairlift
      const distance = (state.elapsed * cableSpeed + index * spacing) % (liftLength * 2)
      const uphill = distance < liftLength
      const z = baseZ - (uphill ? distance : liftLength * 2 - distance)
      mesh.position.set(centerX + (uphill ? laneOffset : -laneOffset), ground(centerX, z) + height, z)
    })
    const raceJob = state.job
    const showRing = goal && (goal.id === 'ice' || (goal.id === 'gate' && raceJob?.id === Mission.ChristmasEve))
    ring.setEnabled(!!showRing)
    if (showRing) {
      ring.position.set(goal.x, ground(goal.x, goal.z), goal.z)
      ring.rotation.y = goal.id === 'ice' ? toward(state, goal) : 0
    }
    for (const { id, gates } of courses) {
      const visible = id === Mission.DownhillDash ? 3 : 4
      gates.forEach((mesh, index) => {
        mesh.setEnabled(raceJob?.id === id && index >= raceJob.step && index < raceJob.step + visible)
      })
    }
    refresh()
  }

  return { updateViewModel, updateWorldModels }
}
