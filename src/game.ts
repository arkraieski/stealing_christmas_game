import {
  type Save,
  type Job,
  awaitingEscape,
  collectibleReward,
  snowmobileHomes,
  districts,
  chairlift,
  skiCourses,
  ops,
  Mission,
  Upgrade,
  Weapon,
  facilityRange,
  type TrackedFacility,
  playerHealth,
  positions,
  holstered,
  reserveMagazines,
  scopeMagnification,
  pt,
  clamp,
  ground,
  dist,
  toward,
  min,
  max,
  abs,
  cos,
  sin,
  PI,
  hypot,
  guns,
  surface,
  district,
  round,
  type Point,
  Weather,
  weatherNames,
} from './valley'
import { localLine } from './cheer'
import { type SaveSlot, writeProgress } from './saves'
import { updatePopulation, moveAgent, warnCouriers } from './agents'
import { createCollisionMap } from './collision'
import { type World, type Thing, type Agent, underRoof } from './world'
import { Geo, Mesh, Vector3, red, gold, snow, dark } from './render'
import { glide, tangentSpeed, crossesLip, SkiSpin } from './ski'
import { inPark, ParkTrick } from './parkSession'
import { alongRail, hitsRail, landsOnRail, leavesKicker, rail, railPosition, railSurface, RailSlide } from './parkRail'
import { Patrol, maxHeat, manhuntTier, clearSight } from './patrol'
import { companion } from './jax'
import { Weapons } from './weapons'
import { Snowmobile } from './snowmobile'
import { PatrolSled } from './patrolSled'
import type { SoundCue } from './sound'
import { createSceneModels } from './sceneModels'
import { activeGoals, objectiveText } from './objectives'
import { carryingTree, doorstep, livingRoomTree, treeRules, treeStage } from './treeHeist'
export type { Goal } from './objectives'
export const giftRespawnSeconds = 120
const snowmanCooldownSeconds = 5 * 60
const cheerLoss = { present: 6, snowman: 6, relay: 19 }
const physicsHz = 120
const tickSeconds = 1 / physicsHz
const maxFrameSeconds = 0.1
const tickTolerance = 1e-10
const arrival = { gate: 6, vehicle: 5, waypoint: 4, parcels: 3 }
const summitStart = { x: 0, z: -305.5 }
const parkHeading = -0.78
const missionRideIndex = 3
export const theft = { windowSeconds: 45, alarmCount: 3, courierReach: 1.8, parcelHeight: 1 }
const alarmTier = { depot: 2, freight: 2, blackout: 3, star: 4 }
export const snowmobileReturnSeconds = 120
// Include the lodge's main and overflow parking bays.
const lodgeGarage = pt('garage')
const garageRadius = 13
const cargoReach = 4
const parking = { playerClearance: 30, bayClearance: 2.2, checkSeconds: 1 }
const finaleUnlockCount = 5
const timing = {
  gameHoursPerSecond: 0.014,
  weatherSeconds: 110,
  autosaveSeconds: 9,
}
const movement = {
  walkSpeed: 5.6,
  sprintSpeed: 10.2,
  crouchSpeed: 2.8,
  iceResponse: 3,
  airResponse: 4.7,
  groundResponse: 15,
  jumpGravity: 16,
  skiJumpVelocity: 5.25,
  jumpVelocity: 5.9,
  crashThreshold: 10,
  wipeoutSeconds: 0.82,
  bodyRadius: 0.37,
  rideRadius: 0.62,
  parkedRadius: 0.59,
  airThreshold: 0.1,
  airborneGap: 0.001,
  bankResponse: 8,
  skiBankSpeed: 7,
  motorLeanScale: 3,
  hullDamage: 1.6,
  crashRetention: 0.16,
  playerDamage: 0.7,
  crashShake: 0.25,
}
const spray = {
  ski: { minSpeed: 5, rate: 4, scrapeRate: 42, side: 0.52, forward: 1.35, height: 0.15 },
  motor: { minSpeed: 4, rate: 6, scrapeRate: 35, side: 0.55, forward: 1.45, height: 0.12 },
}
const landingRules = {
  hardSpeed: 15,
  sidewaysSpeed: 17,
  sidewaysClosing: 8,
  wipeoutImpact: 15,
  motorThreshold: 1.55,
  motorImpact: 0.82,
  motorShake: 0.012,
  maxMotorShake: 0.16,
  motorVolumeSpeed: 7,
  shake: 0.009,
  maxShake: 0.14,
  volumeSpeed: 8,
}
const takeoff = { minSpeed: 6, boost: 1.4, railPop: 4, minVertical: -6, maxVertical: 7 }
const footsteps = { minSpeed: 0.3, sprintStride: 1.68, walkStride: 1.26, quiet: 0.32, normal: 0.81 }
const view = {
  standing: 1.72,
  crouched: 1.02,
  sled: 0.73,
  driving: 1.25,
  lift: 6,
  heightResponse: 12,
  speedResponse: 7,
  bobRate: 9,
  bobPerSpeed: 0.2,
  bobAmplitude: 0.057,
  fallenBank: 0.2,
  skiBank: 0.056,
  driveBank: 0.047,
  rollResponse: 8,
  rollEpsilon: 0.0001,
  interpolationLimit: 1,
  maxPitch: 1.41,
  shake: 0.18,
  recoil: 0.18,
  zoomResponse: 23,
  zoomDegrees: 19,
  maxSpeedDegrees: 10,
  degreesPerSpeed: 0.39,
}
type Ride = Save['cars'][number]
type Velocity = { vx: number; vz: number }
const dismount = { distance: 2.47, clearance: 0.45, directions: 8 }
const vehicleAudio = { audibleRange: 55, coastFadeSpeed: 4, bumpSpeed: 3 }
const impactRules = {
  halfLength: 1.62,
  halfWidth: 0.88,
  above: 1.55,
  below: 1.1,
  snowmanSpeed: 1,
  injurySpeed: 3,
  lethalSpeed: 8,
  retainedSpeed: 0.84,
}
const mouseLook = { radiansPerPixel: 0.0024, aimScale: 0.62, maxPitch: 1.39 }
const ballistics = {
  rayStep: 0.2,
  shotgunRange: 24,
  rifleRange: 100,
  northStarRange: 400,
  shotgunRadius: 2,
  muzzleOffset: 0.6,
  lifetime: 4,
  gravity: 4,
  debrisGravity: 15,
  maxStep: 0.5,
  bufferSeconds: 0.12,
  snowballRadius: 0.94,
  coalRadius: 4,
  explosionRadius: 2.7,
}
const patrolShot = {
  readyDelay: 0.55,
  stagger: 0.18,
  groups: 5,
  interval: 2.6,
  intervalPerTier: 0.28,
  jitter: 0.65,
  launchHeight: 1.42,
  speed: 22,
  maxLead: 0.65,
  leadPerTier: 0.2,
  aimBelowEye: 0.38,
  dropCompensation: 0.091,
  lifetime: 2.5,
  baseDamage: 4,
}
const particleType = { snow: 0, spark: 1, ornament: 2, coal: 3, patrol: 4 }
const vehicleImpact = -1
const ski = (state: Save) => state.mode === 'Skis' || state.mode === 'Sled'
const level = (state: Save) => Math.ceil(state.heat)
export const avg = (state: Save) =>
  round(state.cheer.reduce((sum, cheer) => sum + cheer) / districts.length)
// A single point left in one district rounds to zero in the patrol calculation.
const allDistrictsDark = (state: Save) =>
  districts.every((_, index) => state.cheer[index] === 0)
export function cheerLabel(state: Save) {
  const rounded = avg(state)
  return rounded === 0 && !allDistrictsDark(state) ? '<1%' : rounded + '%'
}
export const locked = (state: Save, id: number) =>
  state.heat > 0 || (id === Mission.ChristmasEve && new Set(state.history).size < finaleUnlockCount)
export const race = (id: number) => !!skiCourses[id]
const replayRates = { standard: 0.5, majorHeist: 0.75, race: 1 }
export function missionPay(state: Save, id: number) {
  const replay = state.history.includes(id)
  const majorHeist = id === Mission.ChristmasEve || id === Mission.HomeForTheHolidays
  const rate = race(id) ? replayRates.race : majorHeist ? replayRates.majorHeist : replayRates.standard
  const firstPay = ops[id].reward
  return { replay, base: replay ? Math.ceil(firstPay * rate) : firstPay }
}
export const raceTarget = (state: Save, id: number) => race(id) ? state.best[id] : undefined
export const raceTime = (seconds: number) => seconds.toFixed(3) + 's'
export type Defeat = 'Busted' | 'Wasted'

export function createGame(
  world: World,
  render: ReturnType<typeof import('./render').renderer>,
  state: Save,
  open: (id: string) => void,
  toast: (msg: string, outcome?: Defeat) => void,
  sound: SoundCue = () => {},
) {
  const { camera } = render,
    { things, walls, people } = world
  const snowmen = things.filter((thing) => thing.kind === 'man')
  const keys = new Set<string>(),
    pressed = (binding: string) => keys.has(state.settings.keys[binding]),
    rand = Math.random
  const weapons = new Weapons(state)
  const spin = new SkiSpin()
  let ridingSwitch = false
  let grind: RailSlide | undefined
  let parkTrick: ParkTrick | undefined
  let releasedRail = false
  const patrols = new Patrol(state, people, walls, blocked, (point) => underRoof(world, point))
  // A dismount transfers the whole suspension and drivetrain to the world model.
  const coasting = new WeakMap<Ride, Snowmobile>()
  let motor = new Snowmobile()
  let speed = 0,
    vx = 0,
    vz = 0,
    vy = 0,
    air = 0,
    fallen = 0,
    roll = 0,
    shake = 0,
    recoil = 0,
    hit = 0,
    fatalHit = 0,
    flash = 0,
    reach = 0,
    fire = false,
    stride = 0,
    scrape = 0,
    turn = 0,
    viewSpeed = 0,
    heading = state.heading ?? state.yaw,
    remainder = 0,
    zoomMix = 0,
    scoped = false,
    previousX = state.x,
    previousZ = state.z,
    previousY = ground(state.x, state.z),
    eye = 1.73,
    transit = 0,
    prompt = '',
    trackedFacility: TrackedFacility | null = null,
    bank = 0
  const models = createSceneModels(state, world, camera, weapons)
  const particles: Array<{
    mesh: Mesh
    velocity: Vector3
    lifetime: number
    damage: number
    enemy: boolean
    id: number
  }> = []
  const shapes = [snow, gold, red, dark, 0x88f9ff].map((color) => {
    let geometry = new Geo()
    geometry.ball(0, 0, 0, 0.15, color, 0.83, 1, 1, 5)
    const template = geometry.mesh()
    template.setEnabled(false)
    return template
  })
  const hasUpgrade = (upgrade: number) => state.up.includes(upgrade),
    has = (id: string) => state.found.includes(id)
  const sackCapacity = () => (hasUpgrade(Upgrade.BottomlessSack) ? 12 : 6)
  const capacity = () => sackCapacity() + (state.mode === 'Sled' ? (state.comet ? 5 : 9) : 0)
  const cargoLimit = () => (hasUpgrade(Upgrade.CargoRack) ? 6 : 3)
  const car = () => state.cars[state.ride]
  const bodyHeight = () => ground(state.x, state.z) + (car() ? motor.travel : air)
  const storeMax = () => (hasUpgrade(Upgrade.VaultAnnex) ? 200 : 40)
  function save(slot: SaveSlot = 'auto') {
    try {
      writeProgress(state, slot)
      return true
    } catch {
      toast('Storage unavailable · Check browser permissions')
      return false
    }
  }
  function stop() {
    keys.clear()
    weapons.aiming = fire = weapons.pendingShot = false
    scoped = false
    zoomMix = 0
  }
  function still() {
    grind = undefined
    parkTrick = undefined
    releasedRail = false
    spin.reset()
    ridingSwitch = false
    motor = new Snowmobile()
    speed = vx = vz = vy = air = roll = bank = fallen = scrape = turn = stride = viewSpeed = 0
    stop()
  }
  function spawn(position: Point) {
    still()
    state.x = position.x
    state.z = position.z
    state.yaw = 0
    state.pitch = 0.18
    state.ride = -1
    state.mode = 'Boots'
    weapons.reset(state.weapon)
    transit = 0
  }
  function leave() {
    const vehicle = car()
    if (!vehicle) return true
    // Prefer either side of the actual path, including while reversing or sliding.
    const travelHeading = motor.speed ? Math.atan2(motor.vx, motor.vz) : vehicle.yaw
    for (let direction = 0; direction < dismount.directions; direction++) {
      const side = direction % 2 === 0 ? 1 : -1
      const angle = travelHeading + Math.floor(direction / 2) * ((2 * PI) / dismount.directions)
      const x = state.x + side * dismount.distance * cos(angle)
      const z = state.z - side * dismount.distance * sin(angle)
      if (blocked(x, z, dismount.clearance, ground(x, z))) continue
      if (
        state.cars.some((parked) => dist(parked, { x, z }) < movement.parkedRadius + dismount.clearance)
      )
        continue

      const { yaw, pitch } = state
      const height = bodyHeight()
      const released = motor
      if (!released.settled) coasting.set(vehicle, released)
      spawn({ x, z })
      state.yaw = yaw
      state.pitch = pitch
      if (released.airborne) {
        air = max(0, height - ground(x, z))
        vy = released.vertical
      }
      return true
    }
    toast('Move to an open spot first')
    return false
  }
  function recall() {
    if (carryingTree(state.job)) {
      toast('Load the tree on a snowmobile first')
      return
    }
    if (state.heat) {
      toast('Lose the patrol before returning to the lodge')
      return
    }
    if (state.job?.id === Mission.ParkSession && state.mode === 'Skis') {
      startDescent(Mission.ParkSession)
      toast('New lap · ' + objective())
      return
    }
    if (
      state.job &&
      (race(state.job.id) || state.job.id === Mission.SleighRide || state.job.id === Mission.IceBreaker)
    ) {
      fail('Left the course')
    }
    spawn(homePos())
    state.yaw = PI
    state.pitch = 0.02
    toast('Back at the lodge · Walk in for HQ')
  }
  function homePos() {
    return { x: 0, z: -313 }
  }
  function adjust(x: number, z: number, delta: number) {
    const districtIndex = district(x, z)
    state.cheer[districtIndex] = clamp(state.cheer[districtIndex] + delta, 0, 100)
  }
  function panic(x = state.x, z = state.z) {
    for (let agent of people) if (agent.kind !== 'Patrol' && dist(agent, { x, z }) < 22) agent.panic = 5
  }
  const crouching = () => state.mode === 'Boots' && pressed('Crouch') && !air
  const targetHeight = () => bodyHeight() + (crouching() ? view.crouched : eye)
  function witnessed() {
    return patrols.witnessed(targetHeight(), crouching())
  }
  const recentThefts = () =>
    state.recentThefts.filter((time) => state.elapsed - time <= theft.windowSeconds)
  function recordTheft(thing: Thing) {
    const recent = recentThefts()
    recent.push(state.elapsed)
    if (recent.length > theft.alarmCount) recent.shift()
    state.recentThefts = recent
    if (thing.id === 'gift3' && state.job?.id === Mission.ChristmasEve)
      patrols.incident('Freight hijacked', alarmTier.freight)
    else if (recent.length >= theft.alarmCount) patrols.incident('Parcel alarm')
    else if (witnessed()) patrols.incident('Present theft witnessed')
  }
  function recordSnowmanImpact(snowman: Thing) {
    patrols.incident('Snowman vandalism')
    const rebuildAt = state.elapsed + snowmanCooldownSeconds
    state.snowmanRespawns[snowman.id] = rebuildAt
    // Each snowman rebuilds independently. Only the first hit starts the shared cooldown.
    if (state.elapsed < state.snowmanCheerReadyAt) return
    state.snowmanCheerReadyAt = rebuildAt
    adjust(snowman.x, snowman.z, -cheerLoss.snowman)
  }
  function vandalism(id: string) {
    if (state.job?.id === Mission.ChristmasEve && id === 'star')
      patrols.incident('Star stolen', alarmTier.star)
    else if (state.job?.id === Mission.ChristmasEve && id === 'bulb3')
      patrols.incident('Blackout alarm', alarmTier.blackout)
    else if (witnessed()) patrols.incident('Vandalism witnessed')
  }
  function found(thing: Thing) {
    if (!has(thing.id)) state.found.push(thing.id)
    if (thing.kind === 'gift') {
      state.giftRespawns[thing.id] = state.elapsed + giftRespawnSeconds
      recordTheft(thing)
    }
    thing.mesh?.setEnabled(false)
  }
  function respawnItems(timers: Record<string, number>) {
    for (const id in timers) {
      if (state.elapsed < timers[id] || state.job?.done.includes(id)) continue
      delete timers[id]
      const index = state.found.indexOf(id)
      if (index !== -1) state.found.splice(index, 1)
    }
  }
  const goals = () => activeGoals(state, world)
  const objective = () => objectiveText(state)
  function fail(reason: string) {
    if (!state.job) return
    if (state.job.id === Mission.Whiteout) state.weather = Weather.LightSnow
    state.job = null
    toast(reason + ' · Retry in Operations')
    save()
  }
  function startDescent(id: number) {
    const course = skiCourses[id]
    spawn(course?.start ?? summitStart)
    state.mode = 'Skis'
    weapons.reset(holstered)
    if (id === Mission.ParkSession) state.yaw = parkHeading
    if (course) state.yaw = toward(course.start, course.gates[0])
    heading = state.heading = state.yaw
  }
  function start(id: number) {
    if (locked(state, id)) return false
    if (state.job?.id === Mission.Whiteout) state.weather = Weather.LightSnow
    if (state.mode === 'Lift') spawn(homePos())
    const mission = ops[id]
    const timeToBeat = raceTarget(state, id)
    state.job = {
      id,
      step: 0,
      time: timeToBeat ?? mission.timeLimit ?? 0,
      timeToBeat,
      done: [],
      pristine: true,
    }
    if (race(id) || id === Mission.ChristmasEve || id === Mission.ParkSession) startDescent(id)
    if (id === Mission.Whiteout) state.weather = Weather.Blizzard
    if (id === Mission.Snowball) {
      if (car()) leave()
      weapons.reset(holstered)
      const launcher = Weapon.SnowballLauncher
      state.lastWeapon = launcher
      state.ammo[launcher] = guns[launcher].clip
      state.reserve[launcher] = guns[launcher].clip * reserveMagazines
    }
    if (id === Mission.SleighRide || id === Mission.IceBreaker) {
      spawn(id === Mission.SleighRide ? { x: 27, z: -24 } : { x: -107, z: 126 })
      const missionVehicle = state.cars[missionRideIndex]
      coasting.delete(missionVehicle)
      Object.assign(missionVehicle, { x: state.x, z: state.z, hp: 100, yaw: 0 })
      enter(missionRideIndex)
    }
    let names = goals().map((thing) => thing.id)
    if (id === Mission.NorthPoleLogistics || id === Mission.ChristmasEve) names.push('gift3')
    if (id === Mission.ChristmasEve) names.push('bulb3', 'star')
    if (id === Mission.Evergreen) names.push('star')
    state.found = state.found.filter((item) => !names.includes(item))
    for (const id of names) {
      delete state.giftRespawns[id]
      delete state.snowmanRespawns[id]
    }
    for (let agent of people)
      if (
        (id === Mission.Snowball && agent.kind === 'Patrol') ||
        (id === Mission.ExpressDelivery && agent.kind === 'Courier')
      ) {
        agent.down = 0
        agent.hp = 2
      }
    if (id === Mission.Snowball && state.z < -100) spawn({ x: 5, z: -20 })
    if (!race(id)) {
      const instruction = id === Mission.Snowball ? 'Press 1 to draw the snowball launcher' : objective()
      toast(mission.name + ' · ' + instruction)
    }
    save()
    return true
  }
  function progress(id: string) {
    let job = state.job
    if (!job || awaitingEscape(job)) return
    if (job.id === Mission.NorthPoleLogistics && job.step < 3) {
      if (id !== ['switch1', 'switch2', 'switch0'][job.step]) {
        job.step = 0
        job.done = []
        patrols.incident('Depot alarm', alarmTier.depot)
        toast('Depot alarm · Try blue → gold → red')
        panic()
        return
      }
    }
    reach = 0.34
    advanceJob(job, [id])
  }
  function advanceJob(job: Job, completed: string[]) {
    job.done.push(...completed)
    job.step += completed.length
    const mission = ops[job.id]
    if (job.step < mission.steps) {
      if (race(job.id)) return // The next gate is already visible.
      if (job.id === Mission.ParkSession) {
        toast(objective())
        save()
      } else if (job.id === Mission.HomeForTheHolidays) toast(objective())
      else toast((goals()[0]?.label || 'Next target') + ' · ' + job.step + ' / ' + mission.steps)
    } else if (mission.requiresEscape && state.heat) {
      job.finish = { x: state.x, z: state.z }
      toast('Objectives complete · Lose the patrol to get paid')
      save()
    } else completeJob(job)
  }
  function completeJob(job: Job) {
    const mission = ops[job.id]
    const { base } = missionPay(state, job.id)
    const earned = base + Number(job.pristine) + (job.vaultPayout ?? 0)
    state.credits += earned
    state.history.push(job.id)
    let result = mission.name + ' complete!'
    if (mission.timeLimit) {
      const elapsed = (job.timeToBeat ?? mission.timeLimit) - job.time
      const previousBest = state.best[job.id] ?? Infinity
      // Keep records on the physics clock so repeated replays can't accumulate rounding errors.
      const finishTime = race(job.id) ? round(elapsed * physicsHz) / physicsHz : elapsed
      state.best[job.id] = min(finishTime, previousBest)
      if (race(job.id)) {
        const label = finishTime < previousBest ? 'New best' : 'Finish'
        result = `${mission.name} · ${label} ${raceTime(finishTime)}`
      }
    }
    if (job.id === Mission.LostAndFound) completeLostAndFound()
    else {
      const finish = job.finish ?? state
      adjust(finish.x, finish.z, -14)
      state.cheer = state.cheer.map((cheer) =>
        max(0, cheer - (job.id === Mission.ChristmasEve ? 23 : 3)),
      )
    }
    if (job.id === Mission.Whiteout) state.weather = Weather.LightSnow
    state.job = null
    const bonus = race(job.id) ? ' · Clean run' :
      job.id === Mission.ParkSession ? ' · Clean session' : ' · Clean getaway'
    const payout = earned === 1 ? '+1 bolt' : '+' + earned + ' bolts'
    toast(result + '  ' + payout + (job.pristine ? bonus : ''))
    save()
  }
  function completeLostAndFound() {
    state.cheer = state.cheer.map((cheer) => min(100, cheer + 20))
    patrols.clear()
    state.found = state.found.filter((item) => !/^(bulb|star|man)/.test(item))
    state.snowmanRespawns = {}
  }
  function bankGifts(count: number, source: 'vault' | 'garage') {
    // Overflow still pays out so a full vault never blocks a delivery.
    state.stored = min(storeMax(), state.stored + count)
    if (source === 'vault' && state.job && goals().some((goal) => goal.id === 'stash')) {
      state.job.vaultPayout = count
      progress('stash')
    } else {
      state.credits += count
      toast(count === 1 ? 'Banked 1 gift · +1 bolt' : 'Banked ' + count + ' gifts · +' + count + ' bolts')
    }
    save()
  }

  function nearbyRide() {
    if (car()) return car()
    let nearest: Ride | undefined
    let closest = cargoReach
    for (const vehicle of state.cars) {
      const distance = dist(state, vehicle)
      if (distance < closest) {
        nearest = vehicle
        closest = distance
      }
    }
    return nearest
  }

  function atLodgeGarage(point: Point = state) {
    return dist(point, lodgeGarage) <= garageRadius
  }

  function canBankCargo(vehicle: Ride) {
    if (!vehicle.load || (state.job?.id === Mission.SleighRide && !awaitingEscape(state.job))) return false
    return atLodgeGarage() && atLodgeGarage(vehicle)
  }

  function bankCargo(vehicle: Ride) {
    if (!canBankCargo(vehicle)) return
    const count = vehicle.load
    vehicle.load = 0
    bankGifts(count, 'garage')
  }

  function deposit() {
    if (dist(state, pt('stash')) < 8) {
      if (!state.bag) return toast('No gifts to bank')
      if (
        (state.job?.id === Mission.YuletideRedistribution && state.job.step < 3) ||
        (state.job?.id === Mission.ChristmasEve && state.job.step < 7)
      ) {
        toast('Finish the other objectives before banking gifts')
        return
      }
      const count = state.bag
      state.bag = 0
      bankGifts(count, 'vault')
      return
    }
    const vehicle = nearbyRide()
    if (vehicle && canBankCargo(vehicle)) return bankCargo(vehicle)
    if (
      state.job?.id === Mission.YuletideRedistribution ||
      (state.job?.id === Mission.ChristmasEve && state.job.step >= 5)
    ) {
      toast('Keep marked parcels in your sack for the vault')
      return
    }
    if (!vehicle) {
      toast('Stand by a snowmobile or the gift vault')
      return
    }
    if (state.bag && vehicle.load < cargoLimit()) {
      let loaded = min(state.bag, cargoLimit() - vehicle.load)
      vehicle.load += loaded
      state.bag -= loaded
    } else {
      let unloaded = min(max(0, capacity() - state.bag), vehicle.load)
      state.bag += unloaded
      vehicle.load -= unloaded
    }
    toast('Snowmobile cargo  ' + vehicle.load + ' / ' + cargoLimit() + ' · Sack  ' + state.bag)
  }
  function returnUnusedSnowmobiles() {
    state.cars.forEach((vehicle, index) => {
      if (state.job?.treeRide === index) return
      if (index === state.ride || index === state.lastRide || coasting.has(vehicle)) return
      if (vehicle.returnAt === null || vehicle.returnAt > state.elapsed) return
      const home = snowmobileHomes[index]
      if (dist(state, vehicle) < parking.playerClearance || dist(state, home) < parking.playerClearance)
        return
      if (state.cars.some((other) => other !== vehicle && dist(other, home) < parking.bayClearance))
        return
      Object.assign(vehicle, home, { yaw: 0, returnAt: null })
    })
  }

  function deliver(vehicleIndex: number) {
    if (carryingTree(state.job) || state.job?.treeRide === vehicleIndex) {
      toast('The tree must travel by snowmobile')
      return false
    }
    const vehicle = state.cars[vehicleIndex]
    const hill = atLodgeGarage()
    let { x, z } = snowmobileHomes[hill ? 0 : 1]
    if (
      state.cars.some(
        (parked, slot) => vehicleIndex !== slot && dist(parked, { x, z }) < parking.bayClearance,
      )
    ) {
      x += 5
      if (
        state.cars.some(
          (parked, slot) => vehicleIndex !== slot && dist(parked, { x, z }) < parking.bayClearance,
        )
      ) {
        toast('Move a parked snowmobile to clear the bay')
        return false
      }
    }
    coasting.delete(vehicle)
    Object.assign(vehicle, { x, z, yaw: hill ? 0 : PI, hp: 100 })
    enter(vehicleIndex)
    return true
  }
  function enter(vehicleIndex: number) {
    let vehicle = state.cars[vehicleIndex]
    if (vehicle.hp <= 0) {
      vehicle.hp = 100
      toast('Snowmobile repair complete')
      return
    }
    still()
    const rolling = coasting.get(vehicle)
    if (rolling) {
      coasting.delete(vehicle)
      motor = rolling
      vx = motor.vx
      vz = motor.vz
      speed = motor.speed
    }
    if (state.lastRide !== vehicleIndex) {
      const previous = state.cars[state.lastRide]
      if (previous) previous.returnAt = state.elapsed + snowmobileReturnSeconds
    }
    state.lastRide = vehicleIndex
    vehicle.returnAt = null
    state.ride = vehicleIndex
    state.x = vehicle.x
    state.z = vehicle.z
    state.yaw = vehicle.yaw
    state.mode = 'Drive'
    weapons.reset(holstered)
  }
  function use(thing: Thing, source: 'interact' | 'shot' | 'snowmobile' = 'interact') {
    const target = goals().some((goal) => goal.id === thing.id)
    if (has(thing.id)) return
    if (
      (thing.id === 'gift3' &&
        ((state.job?.id === Mission.NorthPoleLogistics && state.job.step < 3) ||
          state.job?.id === Mission.ChristmasEve)) ||
      (thing.id === 'bulb3' && state.job?.id === Mission.ChristmasEve && state.job.step < 5)
    ) {
      toast('Finish the previous stage first')
      return
    }
    if (target && state.job?.id === Mission.SleighRide) {
      toast('Drive through this parcel to load it')
      return
    }
    if (
      thing.kind === 'gift' ||
      thing.kind === 'man' ||
      thing.kind === 'bulb' ||
      thing.kind === 'sock'
    ) {
      if (thing.kind === 'gift') {
        if (state.bag >= capacity() && !target) {
          toast('Sack full · G by a snowmobile to store')
          return
        }
        state.bag++
        equip(holstered)
        adjust(thing.x, thing.z, -cheerLoss.present)
        toast('Present collected · ' + state.bag + ' in sack')
      } else if (thing.kind === 'sock') {
        state.credits += collectibleReward
        toast(thing.name + ' · +' + collectibleReward + ' bolts')
      } else if (thing.kind === 'man' && source === 'snowmobile') recordSnowmanImpact(thing)
      else {
        vandalism(thing.id)
        adjust(thing.x, thing.z, thing.kind === 'bulb' ? -cheerLoss.relay : -cheerLoss.snowman)
      }
      if (thing.kind !== 'sock') panic(thing.x, thing.z)
      found(thing)
      if (target) progress(thing.id)
    } else if (thing.kind === 'gun') {
      let slot = +thing.id.slice(3)
      if (!state.owned.includes(slot)) state.owned.push(slot)
      found(thing)
      toast(guns[slot].name + ' recovered · Press ' + (slot + 1) + ' to draw')
    } else if (thing.kind === 'switch') {
      if (target) progress(thing.id)
      else toast('Depot freight sorter · North Pole Logistics')
    } else if (thing.id === 'stash') deposit()
    else if (thing.id === 'locker') {
      const added = weapons.resupply()
      weapons.aiming = fire = false
      toast(added ? 'Armory · +' + added + ' rounds · Free' : 'Armory · Ammo already full')
      save()
    } else if (thing.kind === 'facility')
      open(
        thing.id === 'hq'
          ? 'Operations'
          : thing.id === 'garage' || thing.id === 'auto'
            ? 'Garage'
            : 'Workshop',
      )
    else if (thing.kind === 'lift') {
      if (thing.id === 'lift' && level(state) >= manhuntTier) {
        toast('Lose your tail first')
        return
      }
      still()
      transit = thing.id === 'lift' ? 1 : -1
      state.mode = 'Lift'
      state.ride = -1
      weapons.reset(holstered)
      state.yaw = 0
      state.pitch = 0.22
      state.z = transit === 1 ? chairlift.baseZ : chairlift.topZ
    }
    if (source === 'interact') reach = 0.35
  }
  function drinkOrder() {
    const { max, drinkCost } = playerHealth
    const unavailable = state.heat
      ? 'Lose the patrol first'
      : state.hp >= max
        ? 'Health already full'
        : state.credits < drinkCost
          ? 'Need ' + drinkCost + ' bolt for cocoa'
          : ''
    return {
      label: 'Sleighbucks · ' + (unavailable || 'Hot cocoa · Full heal · ' + drinkCost + ' bolt'),
      act() {
        if (unavailable) return toast('Sleighbucks · ' + unavailable)
        state.credits -= drinkCost
        state.hp = max
        toast('Hot cocoa · Full health · −' + drinkCost + ' bolt')
        save()
      },
    }
  }
  function canReachParcel(point: Point, floor: number) {
    const playerEye = targetHeight() - ground(state.x, state.z)
    return clearSight(state, point, floor + theft.parcelHeight, walls, playerEye)
  }
  function withinReachOfCourier(goal: Point) {
    const floor = ground(goal.x, goal.z)
    return (
      dist(state, goal) <= theft.courierReach &&
      abs(bodyHeight() - floor) <= theft.courierReach &&
      canReachParcel(goal, floor)
    )
  }
  function treeInteraction(job: Job) {
    const pickup = job.step === treeStage.inside ? livingRoomTree : job.looseTree
    if (
      pickup &&
      dist(state, pickup) < treeRules.reach &&
      canReachParcel(pickup, ground(pickup.x, pickup.z))
    ) {
      return {
        label: job.looseTree ? 'Recover tree' : 'Steal Christmas tree',
        act: () => {
          if (state.mode !== 'Boots' || air) return toast('Stand on foot to lift the tree')
          weapons.reset(holstered)
          fire = false
          if (job.looseTree) {
            delete job.looseTree
            toast('Tree recovered · Strap it back on')
          } else progress('fir')
        },
      }
    }
    if (!carryingTree(job) || job.step !== treeStage.loading) return
    const vehicle = nearbyRide()
    if (!vehicle || !canReachParcel(vehicle, ground(vehicle.x, vehicle.z))) return
    return {
      label: vehicle.hp ? 'Strap tree to snowmobile' : 'Repair snowmobile',
      act: () => {
        const index = state.cars.indexOf(vehicle)
        if (!vehicle.hp) return enter(index)
        if ((coasting.get(vehicle)?.speed ?? 0) > treeRules.parkSpeed)
          return toast('Wait for the snowmobile to stop')
        job.treeRide = index
        delete job.backupAt
        progress('rack')
        toast('Tree secured · Drive to the lodge garage')
        save()
      },
    }
  }
  function near() {
    const job = state.job
    if (job?.id === Mission.HomeForTheHolidays && !car() && !awaitingEscape(job)) {
      const action = treeInteraction(job)
      if (action || carryingTree(job)) return action
      if (job.treeRide !== undefined && dist(state, state.cars[job.treeRide]) < cargoReach) {
        const index = job.treeRide
        const ride = state.cars[index]
        if (!canReachParcel(ride, ground(ride.x, ride.z))) return
        return { label: 'Ride loaded snowmobile', act: () => enter(index) }
      }
    }
    const goal = goals().find((candidate) =>
      job?.id === Mission.ExpressDelivery
        ? withinReachOfCourier(candidate)
        : dist(state, candidate) < 4.5,
    )
    if (goal && ['star', 'market'].includes(goal.id) && !car())
      return {
        label: goal.label,
        act: () => {
          if (goal.id === 'star') {
            state.found.push('star')
            vandalism(goal.id)
            panic()
          }
          progress(goal.id)
        },
      }
    if (car()) return { label: 'Exit Snowmobile', act: leave }
    if (goal && job?.id === Mission.ExpressDelivery) {
      return {
        label: 'Snatch delivery · Alerts patrol',
        act: () => {
          patrols.incident('Courier robbery')
          state.bag++
          panic()
          progress(goal.id)
        },
      }
    }
    let thing = things
      .filter(
        (candidate) =>
          !has(candidate.id) &&
          candidate.kind !== 'door' &&
          (!candidate.mesh || candidate.mesh.isEnabled()) &&
          dist(state, candidate) < (candidate.kind === 'facility' ? facilityRange : 3) &&
          (candidate.kind !== 'gift' || canReachParcel(candidate, candidate.y)),
      )
      .sort((first, second) => dist(state, first) - dist(state, second))[0]
    if (thing?.kind === 'gift' && recentThefts().length >= theft.alarmCount - 1)
      return { label: thing.name + ' · Parcel alarm', act: () => use(thing) }
    if (thing?.id === 'sleighbucks') return drinkOrder()
    if (thing?.id === 'locker')
      return {
        label: weapons.missingRounds ? 'Armory · Refill ammo free' : 'Armory · Ammo full',
        act: () => use(thing),
      }
    if (thing) return { label: thing.name, act: () => use(thing) }
    let vehicleIndex = state.cars.findIndex((vehicle) => dist(state, vehicle) < 3.85)
    if (vehicleIndex >= 0)
      return {
        label: (state.cars[vehicleIndex].hp <= 0 ? 'Repair ' : 'Drive ') + 'Snowmobile',
        act: () => enter(vehicleIndex),
      }
    let agent = people.find(
      (agent) =>
        agent.mesh.isEnabled() &&
        !(state.heat && agent.kind === 'Patrol') &&
        !(job?.id === Mission.ExpressDelivery && agent.kind === 'Courier') &&
        dist(state, agent) < 2.4,
    )
    if (agent)
      return {
        label: 'Talk to ' + agent.kind.toLowerCase(),
        act: () => {
          const area = district(agent.x, agent.z)
          toast(
            agent.kind +
              ' · ' +
              (state.heat > 1
                ? 'That’s the one! Call the cocoa cops!'
                : state.cheer[area] <= 75 || agent.phase % 2 === 0
                  ? localLine(area, state.cheer[area])
                  : agent.kind === 'Courier'
                    ? 'One more shift and I’m switching to email.'
                    : [
                        'The lake is faster than the road.',
                        'Someone left a case in the ice cave.',
                        'I was promised a silent night.',
                      ][agent.phase % 3]),
          )
        },
      }
  }
  const { blocked: blockedAtHeight, intersects } = createCollisionMap(walls, hasUpgrade)
  function blocked(x: number, z: number, radius: number, height = ground(state.x, state.z) + air) {
    return blockedAtHeight(x, z, radius, height)
  }
  // Older checkpoints can occupy a new post, hut, fence or crate. Move only those
  // occupants to the nearest clear patch, keeping riders with their machines.
  function clearNewScenery(point: Point, radius: number) {
    if (!world.districtWalls.some((wall) =>
      abs(point.x - wall.x) < wall.halfWidth + radius &&
      abs(point.z - wall.z) < wall.halfDepth + radius)) return
    for (let distance = 0.5; distance <= 10; distance += 0.5) {
      for (let i = 0; i < 16; i++) {
        const angle = i * PI / 8
        const x = point.x + distance * sin(angle), z = point.z + distance * cos(angle)
        if (blocked(x, z, radius, ground(x, z)) || state.cars.some((ride) =>
          ride !== point && dist(ride, { x, z }) < movement.parkedRadius + radius)) continue
        point.x = x
        point.z = z
        return
      }
    }
  }
  for (const ride of state.cars) {
    const { x, z } = ride
    clearNewScenery(ride, movement.rideRadius)
    if (ride === car() && (ride.x !== x || ride.z !== z)) {
      state.x = ride.x
      state.z = ride.z
    }
  }
  if (!car()) clearNewScenery(state, movement.bodyRadius)
  if (state.job?.looseTree) clearNewScenery(state.job.looseTree, movement.bodyRadius)
  const jax = companion(state, blocked)
  function toggleJax() {
    state.jaxFollowing = !state.jaxFollowing
    jax.place()
    toast(state.jaxFollowing ? 'Jax is following you' : 'Jax is resting at the lair')
    save()
  }
  function hurt(damage: number) {
    state.hp = max(0, state.hp - damage)
    flash = 0.35
    shake = 0.29
    if (!state.hp) defeat('Wasted')
  }
  function defeat(outcome: Defeat) {
    const lost = state.bag
    state.bag = 0
    if (outcome === 'Wasted') state.hp = playerHealth.max
    patrols.clear()
    spawn(homePos())
    fail(outcome)
    const loss = lost ? 'Lost ' + lost + (lost === 1 ? ' gift' : ' gifts') + ' · ' : ''
    toast(loss + 'Returned to the lodge', outcome)
    save()
  }
  function mode(name: string) {
    if (car() || transit || fallen > 0) return
    if (air && (state.mode === 'Skis' || name === 'Skis')) return
    if (state.mode === 'Sled' && state.bag > sackCapacity()) {
      toast('Move sled cargo to a snowmobile first')
      return
    }
    if (!ski(state)) heading = state.heading = state.yaw
    state.mode = state.mode === name ? 'Boots' : name
    ridingSwitch = false
    turn = scrape = 0
    roll = 0
    toast(
      state.mode +
        ' · ' +
        (ski(state) ? 'A / D carve   S brake   Middle click to face forward' : 'On foot'),
    )
  }
  function trackFacility(id: TrackedFacility) {
    trackedFacility = trackedFacility === id ? null : id
    toast(positions[id][2] + (trackedFacility ? ' marked' : ' marker removed'))
  }
  function equip(slot: number) {
    weapons.select(slot)
    if (state.weapon < 0) fire = false
  }
  function input(code: string) {
    if (code === 'Escape') {
      open('Pause')
      return
    }
    const key = Object.keys(state.settings.keys).find((binding) => state.settings.keys[binding] === code)
    if (key === 'Map' || key === 'Operations' || key === 'Inventory' || key === 'Pause') {
      open(key)
      return
    }
    keys.add(code)
    if (key === 'Jax') toggleJax()
    if (carryingTree(state.job)) {
      if (key === 'Interact') near()?.act()
      if (key === 'Recall') recall()
      return
    }
    if (transit) {
      if (key === 'Interact') {
        spawn({ x: -14, z: state.z })
      }
      return
    }
    if (!key && /^Digit[1-9]$/.test(code)) equip(+code.slice(5) - 1)
    if (key === 'Skis') mode('Skis')
    if (key === 'Sled') mode('Sled')
    if (key === 'Recall') recall()
    if (key === 'Holster') equip(state.weapon < 0 ? state.lastWeapon : holstered)
    if (key === 'Jump' && grind) {
      releaseRail()
      vy += movement.skiJumpVelocity
      takeOff('rail')
    } else if (key === 'Jump' && !car() && air === 0 && fallen <= 0) {
      // Jump relative to the running surface, retaining downhill velocity.
      vy =
        tangentSpeed(state.x, state.z, vx, vz) +
        (ski(state) ? movement.skiJumpVelocity : movement.jumpVelocity)
      takeOff()
    }
    if (key === 'Reload') weapons.refill()
    if (key === 'Interact') near()?.act()
    if (key === 'Deposit') deposit()
  }
  function rideLift(dt: number) {
    const { riderSpeed, centerX, laneOffset, topZ, baseZ, exitOffset } = chairlift
    state.z -= transit * dt * riderSpeed
    state.x = centerX + laneOffset
    if (state.z <= topZ || state.z >= baseZ) {
      spawn({ x: state.x + exitOffset, z: transit === 1 ? topZ + exitOffset : baseZ - exitOffset })
      toast('Lift arrival')
    }
  }
  function takeOff(source: 'snow' | 'ramp' | 'rail' = 'snow') {
    if (source !== 'rail') {
      air = movement.airborneGap
      if (state.job?.id === Mission.ParkSession && state.mode === 'Skis' && inPark(state))
        parkTrick = new ParkTrick(source === 'ramp')
    }
    if (state.mode === 'Skis')
      spin.launch(turn, +pressed('Right') - +pressed('Left'), speed, state.twinTips)
    sound('jump')
  }
  function releaseRail() {
    grind = undefined
    // After leaving the rail, wait for snow contact before another grind.
    releasedRail = true
  }
  function slideDownhill(forwardInput: number, strafeInput: number, dt: number) {
    const sledding = state.mode === 'Sled'
    if (!air && ridingSwitch && (!state.twinTips || vx * sin(heading) + vz * cos(heading) >= 0))
      ridingSwitch = false
    const slide = glide(
      {
        x: state.x,
        z: state.z,
        heading,
        vx,
        vz,
        side: turn,
        turn: strafeInput,
        push: forwardInput,
        sled: sledding,
        racing: sledding ? state.comet : hasUpgrade(Upgrade.RacingEdges),
        // Groomed race courses keep the same glide for every timed attempt.
        storm: state.weather === Weather.Blizzard && !(state.job && race(state.job.id)),
        airborne: air > 0,
        spin: sledding ? undefined : spin,
        ridingSwitch,
      },
      dt,
    )
    vx = slide.vx
    vz = slide.vz
    turn = slide.edge
    heading = state.heading = slide.heading
    state.yaw += slide.steering
    scrape = slide.scrape
    if (
      !air &&
      speed > spray.ski.minSpeed &&
      rand() < dt * (spray.ski.rate + scrape * spray.ski.scrapeRate)
    ) {
      const side = turn > 0 ? -1 : 1
      burst(
        new Vector3(
          state.x + side * spray.ski.side * cos(heading) + sin(heading) * spray.ski.forward,
          ground(state.x, state.z) + spray.ski.height,
          state.z - side * spray.ski.side * sin(heading) + cos(heading) * spray.ski.forward,
        ),
        1,
        particleType.snow,
      )
    }
  }
  function walk(forwardInput: number, strafeInput: number, dt: number) {
    const ice = surface(state.x, state.z) === 'Ice'
    const walkSpeed =
        (pressed('Crouch')
          ? movement.crouchSpeed
          : pressed('Sprint')
            ? movement.sprintSpeed
            : movement.walkSpeed) / max(1, hypot(strafeInput, forwardInput)),
      response = clamp(
        dt *
          (ice
            ? movement.iceResponse
            : air > movement.airThreshold
              ? movement.airResponse
              : movement.groundResponse),
      )
    const pace = carryingTree(state.job) ? walkSpeed * treeRules.carrySpeed : walkSpeed
    vx += ((sin(state.yaw) * forwardInput + cos(state.yaw) * strafeInput) * pace - vx) * response
    vz += ((cos(state.yaw) * forwardInput - sin(state.yaw) * strafeInput) * pace - vz) * response
  }
  function moveHorizontally(
    position: Save | Ride | PatrolSled,
    velocity: Velocity,
    radius: number,
    height: number,
    dt: number,
  ) {
    const dx = velocity.vx * dt
    const dz = velocity.vz * dt
    let impact = 0
    // Check the leading end of the chassis as well as its centre. Reversing
    // changes the probe end so the track can back away from a wall.
    const forwardX = position === state ? 0 : sin(position.yaw)
    const forwardZ = position === state ? 0 : cos(position.yaw)
    const probe = Math.sign(dx * forwardX + dz * forwardZ) * (impactRules.halfLength - radius)
    const blockedMove = (x: number, z: number) => {
      const overlaps = (other: Point) => {
        if (other === position) return false
        const distance = hypot(other.x - x, other.z - z)
        return distance < movement.parkedRadius + radius && distance < dist(position, other)
      }
      return (
        blocked(x, z, radius, height) ||
        // Let a checkpoint restored inside the footprint move clear of it.
        (hitsRail(x, z, radius, height) && !hitsRail(position.x, position.z, radius, height)) ||
        (probe !== 0 && blocked(x + forwardX * probe, z + forwardZ * probe, radius, height)) ||
        state.cars.some(overlaps) ||
        patrols.sleds.some(overlaps) ||
        (position instanceof PatrolSled && overlaps(state))
      )
    }
    if (!blockedMove(position.x + dx, position.z)) position.x += dx
    else {
      impact = abs(velocity.vx)
      velocity.vx = 0
    }
    if (!blockedMove(position.x, position.z + dz)) position.z += dz
    else {
      impact = max(impact, abs(velocity.vz))
      velocity.vz = 0
    }
    return impact
  }

  function vehicleVolume(ride: Point) {
    return clamp(1 - dist(ride, state) / vehicleAudio.audibleRange)
  }

  // Reuse the engine loops for the loudest nearby machine once the rider is on foot.
  function coastingEngine() {
    let loudest: { rev: number; load: number; gain: number } | null = null
    function consider(ride: Point, motion: Snowmobile) {
      const gain = vehicleVolume(ride) ** 2 * clamp(motion.speed / vehicleAudio.coastFadeSpeed)
      if (gain > (loudest?.gain ?? 0)) loudest = { rev: motion.rev, load: abs(motion.throttle), gain }
    }
    for (const ride of state.cars) {
      const motion = coasting.get(ride)
      if (!motion || !ride.hp) continue
      consider(ride, motion)
    }
    for (const sled of patrols.sleds) consider(sled, sled.motion)
    return loudest
  }

  function snowmobileEffects(
    ride: Ride | PatrolSled,
    motion: Snowmobile,
    landing: number,
    speed: number,
    dt: number,
  ) {
    const volume = vehicleVolume(ride)
    if (!volume) return
    if (landing > landingRules.motorThreshold) {
      sound('land', volume * clamp(landing / landingRules.motorVolumeSpeed, 0.28, 1))
      if (ride === car()) shake = min(landingRules.maxMotorShake, landing * landingRules.motorShake)
      const height = ground(ride.x, ride.z) + 0.13
      burst(new Vector3(ride.x + sin(ride.yaw), height, ride.z + cos(ride.yaw)), 6)
    }
    if (
      !motion.airborne &&
      speed > spray.motor.minSpeed &&
      rand() < dt * (spray.motor.rate + motion.slip * spray.motor.scrapeRate)
    ) {
      const side = motion.steering > 0 ? -1 : 1
      const sprayX =
        ride.x + spray.motor.forward * sin(ride.yaw) + side * spray.motor.side * cos(ride.yaw)
      const sprayZ =
        ride.z + spray.motor.forward * cos(ride.yaw) - side * spray.motor.side * sin(ride.yaw)
      burst(new Vector3(sprayX, ground(sprayX, sprayZ) + spray.motor.height, sprayZ), 2)
    }
  }

  function updateJump(fromZ: number, priorGround: number, nextGround: number, dt: number) {
    let impact = 0
    if (grind) {
      const { along } = railPosition(state.x, state.z)
      air = railSurface(along).y - nextGround
      if (along >= rail.end) releaseRail()
      return 0
    }
    if (air > 0) {
      const previousY = priorGround + air
      air += priorGround - nextGround + vy * dt - 0.5 * movement.jumpGravity * dt * dt
      vy -= movement.jumpGravity * dt
      if (
        !releasedRail &&
        state.mode === 'Skis' &&
        landsOnRail(state.x, state.z, nextGround + air, previousY, vx, vz, dt)
      ) {
        const deck = railSurface(railPosition(state.x, state.z).along)
        grind = new RailSlide(heading, deck.yaw)
        spin.reset()
        turn = 0
        air = deck.y - nextGround
        vy = deck.grade * alongRail(vx, vz, deck.yaw)
        sound('impact')
        return 0
      }
      if (air <= 0) {
        releasedRail = false
        const closing = tangentSpeed(state.x, state.z, vx, vz) - vy
        const sideways = abs(vx * cos(heading) - vz * sin(heading))
        const landing = state.mode === 'Skis' ? spin.land(heading, vx, vz, state.twinTips) : null
        ridingSwitch = landing?.ridingSwitch ?? false
        if (
          landing?.caughtEdge ||
          closing > landingRules.hardSpeed ||
          (ski(state) && sideways > landingRules.sidewaysSpeed && closing > landingRules.sidewaysClosing)
        )
          impact = landingRules.wipeoutImpact
        air = vy = 0
        shake = min(landingRules.maxShake, closing * landingRules.shake)
        sound('land', clamp(closing / landingRules.volumeSpeed, 0.3, 1))
        if (ski(state))
          burst(new Vector3(state.x + sin(heading), nextGround + 0.16, state.z + cos(heading)), 6)
      }
    } else if (state.mode === 'Skis' && leavesKicker(state.x, state.z, vx, vz, dt)) {
      // Match the first rail pitch and pop just enough to clear its nose.
      vy = railSurface(rail.start).grade * alongRail(vx, vz) + takeoff.railPop
      takeOff()
    } else if (ski(state) && vz > takeoff.minSpeed && crossesLip(state.x, fromZ, state.z)) {
      // Read the uphill face before the lip, not the steep drop on its back.
      vy = clamp(
        (nextGround - priorGround) / dt + takeoff.boost,
        takeoff.minVertical,
        takeoff.maxVertical,
      )
      takeOff('ramp')
    }

    return impact
  }

  function updateFootsteps(dt: number) {
    if (!air && state.mode === 'Boots' && speed > footsteps.minSpeed) {
      stride += speed * dt
      if (stride > (pressed('Sprint') ? footsteps.sprintStride : footsteps.walkStride)) {
        sound('step', pressed('Crouch') ? footsteps.quiet : footsteps.normal)
        stride = 0
      }
    } else stride = 0
  }
  function moveSnowmobile(ride: Ride, motion: Snowmobile, dt: number) {
    const driven = ride === car()
    const job = state.job
    const hauling = job?.treeRide !== undefined && state.cars[job.treeRide] === ride
    if (driven) {
      ride.x = state.x
      ride.z = state.z
    }
    const yawStep = motion.drive(
      {
        x: ride.x,
        z: ride.z,
        yaw: ride.yaw,
        cargo: ride.load + (hauling ? treeRules.cargoWeightInGifts : 0),
        throttle: driven ? +pressed('Forward') - +pressed('Back') : 0,
        steer: driven ? +pressed('Right') - +pressed('Left') : 0,
        brake: driven && pressed('Jump'),
        storm: state.weather === Weather.Blizzard,
      },
      dt,
    )
    ride.yaw += yawStep
    const priorGround = ground(ride.x, ride.z)
    const height = priorGround + (motion.airborne ? motion.travel : 0)
    const approachSpeed = motion.speed
    const wallImpact = moveHorizontally(ride, motion, movement.rideRadius, height, dt)
    const nextGround = ground(ride.x, ride.z)
    const landing = motion.suspend(ride.x, ride.z, ride.yaw, priorGround, nextGround, dt)
    if (driven) {
      state.x = ride.x
      state.z = ride.z
      state.yaw += yawStep
      scrape = motion.slip
      air = motion.airborne ? max(movement.airborneGap, motion.travel) : 0
    }
    snowmobileEffects(ride, motion, landing, approachSpeed, dt)

    const landingImpact = landing > landingRules.hardSpeed ? landing * landingRules.motorImpact : 0
    const impact = max(wallImpact, landingImpact)
    if (impact > movement.crashThreshold) {
      if (hauling) {
        // Undo just the loading step. The player can recover the tree with any machine.
        delete job.treeRide
        job.looseTree = { x: ride.x, z: ride.z }
        job.step = treeStage.loading
        job.done.pop()
        patrols.incident('Tree lost in crash', clamp(level(state) + 1, treeRules.backupTier, maxHeat))
        toast('Straps snapped · Get off and recover the tree')
      }
      sound('crash', vehicleVolume(ride))
      ride.hp = max(0, ride.hp - round(impact * movement.hullDamage))
      motion.vx *= movement.crashRetention
      motion.vz *= movement.crashRetention
      if (driven) {
        shake = movement.crashShake
        if (!ride.hp) {
          leave()
          toast('Wrecked · E to repair')
        }
        hurt(round(impact * movement.playerDamage))
        if (!car()) return
      }
    } else if (wallImpact > vehicleAudio.bumpSpeed) {
      sound('crash', vehicleVolume(ride) * (wallImpact / movement.crashThreshold))
    }
    snowmobileContacts(ride, motion)
    if (driven) {
      vx = motion.vx
      vz = motion.vz
      speed = motion.speed
    }
  }

  function coastSnowmobiles(dt: number) {
    for (const ride of state.cars) {
      const motion = coasting.get(ride)
      if (!motion) continue
      moveSnowmobile(ride, motion, dt)
      if (motion.settled) coasting.delete(ride)
    }
  }

  function moveOnFoot(dt: number) {
    const forwardInput = +pressed('Forward') - +pressed('Back')
    const strafeInput = +pressed('Right') - +pressed('Left')
    if (fallen > 0) {
      vx = vz = 0
      fallen = max(0, fallen - dt)
    } else if (grind) {
      if (parkTrick) parkTrick.railSeconds += dt
      const slide = grind.step(state.x, state.z, heading, vx, vz, strafeInput, forwardInput < 0, dt)
      vx = slide.vx
      vz = slide.vz
      vy = slide.vy
      turn = slide.lean
      heading = state.heading = heading + slide.steering
      state.yaw += slide.steering
      if (slide.slip) releaseRail()
    } else if (ski(state)) slideDownhill(forwardInput, strafeInput, dt)
    else walk(forwardInput, strafeInput, dt)

    const fromZ = state.z
    const priorGround = ground(state.x, state.z)
    const velocity = { vx, vz }
    const wallImpact = moveHorizontally(state, velocity, movement.bodyRadius, priorGround + air, dt)
    vx = velocity.vx
    vz = velocity.vz
    const spinAngle = spin.angle
    const landingImpact = updateJump(fromZ, priorGround, ground(state.x, state.z), dt)
    speed = hypot(vx, vz)
    updateFootsteps(dt)
    const impact = max(wallImpact, landingImpact)
    if (impact > movement.crashThreshold) {
      shake = movement.crashShake
      sound('crash')
      if (ski(state)) {
        fallen = movement.wipeoutSeconds
        parkTrick = undefined
        if (state.job && (state.job.id === Mission.ParkSession || race(state.job.id))) state.job.pristine = false
        grind = undefined
        spin.reset()
        ridingSwitch = false
        vx = vz = speed = turn = scrape = 0
        toast('Wipeout!')
      }
      hurt(round(impact * movement.playerDamage))
    } else if (parkTrick && !air) {
      const job = state.job
      if (job?.id === Mission.ParkSession) {
        const earned = parkTrick.land(job, spinAngle)
        if (earned.length) advanceJob(job, earned)
      }
      parkTrick = undefined
    }
  }

  function move(dt: number) {
    coastSnowmobiles(dt)
    if (transit) return rideLift(dt)
    const ride = car()
    if (ride) moveSnowmobile(ride, motor, dt)
    else moveOnFoot(dt)
    const lean = ski(state)
      ? turn * clamp(speed / movement.skiBankSpeed)
      : ride
        ? motor.lean * movement.motorLeanScale
        : 0
    bank += (lean - bank) * (1 - Math.exp(-movement.bankResponse * dt))
  }
  function particle(
    position: Vector3,
    velocity: Vector3,
    lifetime: number,
    id: number,
    damage = 0,
    enemy = false,
  ) {
    let mesh = shapes[id].clone('fx')
    mesh.setEnabled(true)
    mesh.position.copyFrom(position)
    if (!damage) mesh.scaling.setAll(0.46)
    particles.push({ mesh, velocity, lifetime, id, damage, enemy })
  }
  function burst(position: Vector3, count = 8, colorIndex = particleType.snow) {
    for (let index = 0; index < count; index++)
      particle(
        position,
        new Vector3(rand() * 7 - 3.5, rand() * 5, rand() * 7 - 3.5),
        0.24 + rand() * 0.18,
        colorIndex,
      )
  }
  function harm(agent: Agent, damage: number, source: number) {
    if (agent.down > 0 || !agent.mesh.isEnabled()) return
    agent.hp -= damage
    const killed = agent.hp <= 0
    patrols.assault(killed, source === vehicleImpact, agent.kind === 'Patrol')
    if (
      agent.kind === 'Patrol' &&
      state.job?.id === Mission.Snowball &&
      source === Weapon.SnowballLauncher &&
      !state.job.done.includes(agent.id)
    )
      progress(agent.id)
    panic(agent.x, agent.z)
    hit = 0.24
    if (!killed) return
    fatalHit = 0.46
    agent.down = 25
    agent.mesh.setEnabled(false)
    patrols.removeObserver(agent)
    if (agent.kind === 'Patrol') state.credits++
    burst(agent.mesh.position.add(new Vector3(0, 1, 0)), 14)
  }
  function snowmobileContacts(ride: Ride, motion: Snowmobile) {
    // At 120 Hz the chassis travels less than half a metre per step.
    // Count a contact once, until the chassis and pedestrian separate.
    const { touching } = motion
    const forwardX = sin(ride.yaw)
    const forwardZ = cos(ride.yaw)
    const y = ground(ride.x, ride.z) + motion.travel
    let speed = motion.speed
    function overlaps(dx: number, dz: number, baseY: number) {
      const along = dx * forwardX + dz * forwardZ
      const side = dx * forwardZ - dz * forwardX
      return (
        abs(along) <= impactRules.halfLength &&
        abs(side) <= impactRules.halfWidth &&
        y <= baseY + impactRules.above &&
        y >= baseY - impactRules.below
      )
    }
    if (speed >= impactRules.snowmanSpeed) {
      for (const snowman of snowmen) {
        const dx = snowman.x - ride.x
        const dz = snowman.z - ride.z
        if (!overlaps(dx, dz, snowman.y) || dx * motion.vx + dz * motion.vz < 0 || has(snowman.id))
          continue
        use(snowman, 'snowmobile')
        burst(new Vector3(snowman.x, snowman.y + 1, snowman.z), 14)
        sound('impact', vehicleVolume(ride))
      }
    }
    for (const agent of people) {
      const dx = agent.x - ride.x,
        dz = agent.z - ride.z
      if (!agent.mesh.isEnabled() || !overlaps(dx, dz, agent.mesh.position.y)) {
        touching.delete(agent)
        continue
      }
      if (speed < impactRules.injurySpeed || touching.has(agent) || dx * motion.vx + dz * motion.vz < 0)
        continue
      touching.add(agent)
      const lethal = speed >= impactRules.lethalSpeed
      harm(agent, lethal ? 2 : 1, vehicleImpact)
      motion.vx *= impactRules.retainedSpeed
      motion.vz *= impactRules.retainedSpeed
      speed = motion.speed
      if (ride === car()) shake = 0.14
      sound('impact', vehicleVolume(ride) * clamp(speed / 14, 0.34, 1))
      burst(new Vector3(agent.x, y + 0.65, agent.z), 8)
    }
  }
  const personAt = (point: Vector3) =>
    people.find(
      (agent) =>
        agent.mesh.isEnabled() &&
        agent.down <= 0 &&
        dist(agent, point) < 0.56 &&
        abs(point.y - agent.mesh.position.y - 1) < 1,
    )
  function strike(point: Vector3, damage: number, radius: number, projectile = state.weapon) {
    if (radius === 0) {
      // A single ray damages precisely the body it intersected.
      const agent = personAt(point)
      if (agent) harm(agent, damage, projectile)
    } else {
      for (const agent of people) {
        if (!agent.mesh.isEnabled()) continue
        const dy = max(0, abs(point.y - agent.mesh.position.y - 1) - 0.72)
        if (hypot(agent.x - point.x, dy, agent.z - point.z) < radius + 0.45)
          harm(agent, damage, projectile)
      }
    }
    for (let thing of things)
      if (
        !has(thing.id) &&
        ['bulb', 'man'].includes(thing.kind) &&
        dist(thing, point) < radius + 1 &&
        abs(point.y - thing.y - 1.5) < radius + 1.65
      )
        use(thing, 'shot')
    sound('impact', clamp(1 - dist(point, state) / 55, 0.12, 1))
    burst(point, 9, particleType.spark)
  }
  const collide = (point: Vector3) =>
    !!personAt(point) ||
    things.some(
      (thing) =>
        ['bulb', 'man'].includes(thing.kind) &&
        !has(thing.id) &&
        dist(thing, point) < 0.79 &&
        abs(point.y - thing.y - 1.5) < 1.65,
    )
  function fireWeapon(slot: number) {
    const gun = guns[slot]
    const buffered = weapons.pendingShot
    weapons.pendingShot = false
    if (!state.ammo[slot]) {
      weapons.refill()
      // A buffered click survives auto-reload but not a switch or holster.
      weapons.pendingShot = buffered && weapons.reload > 0
      if (!state.reserve[slot]) {
        toast('Out of ammo · Mark the Armory in Inventory')
        fire = false
      }
      return
    }
    state.ammo[slot]--
    if (!state.ammo[slot] && !state.reserve[slot]) {
      toast('Out of ammo · Switch weapons or refill at the lodge')
      fire = false
    }
    sound('fire')
    weapons.fired()
    patrols.gunshot()
    recoil = 0.16
    shake = 0.09
    const origin = new Vector3(state.x, ground(state.x, state.z) + air + eye, state.z)
    const direction = new Vector3(
      sin(state.yaw) * cos(state.pitch),
      -sin(state.pitch),
      cos(state.yaw) * cos(state.pitch),
    )
    if (gun.velocity) {
      const type =
        slot === Weapon.SnowballLauncher
          ? particleType.snow
          : slot === Weapon.CoalCannon
            ? particleType.coal
            : particleType.ornament
      particle(
        origin.add(direction.scale(ballistics.muzzleOffset)),
        direction.scale(gun.velocity),
        ballistics.lifetime,
        type,
        gun.damage,
      )
      return
    }
    const shotgun = slot === Weapon.ChimneyShotgun
    const range = shotgun
      ? ballistics.shotgunRange
      : slot === Weapon.NorthStar
        ? ballistics.northStarRange
        : ballistics.rifleRange
    const step = direction.scale(ballistics.rayStep)
    for (let sample = 0; sample < range / ballistics.rayStep; sample++) {
      origin.addInPlace(step)
      if (intersects(origin)) {
        sound('impact', clamp(1 - dist(origin, state) / 55, 0.12, 1))
        burst(origin, 5)
        break
      }
      if (collide(origin)) {
        strike(origin, gun.damage, shotgun ? ballistics.shotgunRadius : 0)
        break
      }
    }
  }
  function combat(dt: number) {
    weapons.step(dt)
    if (
      (fire || weapons.pendingShot) &&
      state.weapon >= 0 &&
      !weapons.swapping &&
      weapons.cooling <= 0 &&
      !weapons.reload &&
      !fallen
    )
      fireWeapon(state.weapon)
    for (let index = particles.length - 1; index >= 0; index--) {
      let projectile = particles[index],
        position = projectile.mesh.position
      projectile.lifetime -= dt
      projectile.velocity.y -= dt * (projectile.damage ? ballistics.gravity : ballistics.debrisGravity)
      let substeps = Math.ceil((projectile.velocity.length() * dt) / ballistics.maxStep) || 1
      for (let substep = 0; substep < substeps; substep++) {
        position.addInPlace(projectile.velocity.scale(dt / substeps))
        if (!projectile.damage) continue
        if (
          projectile.enemy &&
          state.heat &&
          dist(state, position) < 0.92 &&
          abs(position.y - camera.position.y) < 1.5
        ) {
          hurt(projectile.damage)
          projectile.lifetime = 0
          burst(position, 4)
          break
        }
        if (intersects(position) || (!projectile.enemy && collide(position))) {
          if (!projectile.enemy)
            strike(
              position,
              projectile.damage,
              projectile.id === particleType.snow
                ? ballistics.snowballRadius
                : projectile.id === particleType.coal
                  ? ballistics.coalRadius
                  : ballistics.explosionRadius,
              projectile.id,
            )
          projectile.lifetime = 0
          break
        }
      }
      if (projectile.lifetime <= 0) {
        projectile.mesh.dispose()
        particles.splice(index, 1)
      }
    }
  }

  function updatePatrolFire(officer: Agent, attack: boolean, tier: number, targetY: number, dt: number) {
    if (!attack) {
      const stagger = (officer.phase % patrolShot.groups) * patrolShot.stagger
      officer.fire = max(officer.fire, patrolShot.readyDelay + stagger)
      return
    }
    officer.fire -= dt
    if (officer.fire > 0) return
    officer.fire = patrolShot.interval - tier * patrolShot.intervalPerTier + rand() * patrolShot.jitter
    const origin = new Vector3(
      officer.x,
      ground(officer.x, officer.z) + patrolShot.launchHeight,
      officer.z,
    )
    const range = dist(state, officer)
    const lead = min(patrolShot.maxLead, range / patrolShot.speed) * (tier - 1) * patrolShot.leadPerTier
    const velocity = new Vector3(
      state.x + vx * lead - origin.x,
      targetY - patrolShot.aimBelowEye - origin.y,
      state.z + vz * lead - origin.z,
    )
      .normalize()
      .scale(patrolShot.speed)
    velocity.y += range * patrolShot.dropCompensation
    particle(
      origin,
      velocity,
      patrolShot.lifetime,
      particleType.patrol,
      patrolShot.baseDamage + tier,
      true,
    )
  }

  const movementContext = { state, patrols, blocked, random: rand }
  function drivePatrolSled(sled: PatrolSled, motion: Snowmobile, height: number, dt: number) {
    return moveHorizontally(sled, motion, movement.rideRadius, height, dt)
  }

  function updateAgents(dt: number) {
    const tier = level(state)
    const crouch = crouching()
    const targetY = targetHeight()

    // Respawns and visibility must settle before officers scan for the player.
    updatePopulation(people, state, tier, avg(state), dt)
    warnCouriers(people, movementContext, targetY, crouch)
    if (patrols.update(dt, targetY, crouch, speed, !transit && !air)) {
      defeat('Busted')
      return
    }
    for (const sled of patrols.sleds) {
      const order = sled.rider && patrols.order(sled.rider, vx, vz)
      const landing = sled.step(
        order?.target,
        state.weather === Weather.Blizzard,
        dt,
        drivePatrolSled,
        blocked,
      )
      snowmobileEffects(sled, sled.motion, landing, sled.motion.speed, dt)
    }
    for (const agent of people) {
      if (!agent.mesh.isEnabled() || patrols.mountOf(agent)) continue
      const order = agent.kind === 'Patrol' ? patrols.order(agent, vx, vz) : undefined
      if (order) updatePatrolFire(agent, order.attack, tier, targetY, dt)
      moveAgent(agent, order, movementContext, dt)
    }
  }
  function eyeHeight() {
    if (transit) return view.lift
    if (car()) return view.driving
    if (state.mode === 'Sled') return view.sled
    return pressed('Crouch') ? view.crouched : view.standing
  }

  function updateCamera(dt: number) {
    const settings = state.settings
    const quiet = settings.reduced
    const gait = abs(sin(state.elapsed * view.bobRate)) * clamp(speed * view.bobPerSpeed)
    const height = eyeHeight()
    eye += (height - eye) * (1 - Math.exp(-view.heightResponse * dt))
    viewSpeed += (speed - viewSpeed) * (1 - Math.exp(-view.speedResponse * dt))
    const bob = !quiet && settings.bob && state.mode === 'Boots' && !air ? gait * view.bobAmplitude : 0
    const bankAngle = fallen
      ? view.fallenBank
      : bank * (ski(state) ? view.skiBank : car() ? view.driveBank : 0)
    roll =
      quiet || !settings.roll ? 0 : roll + (bankAngle - roll) * (1 - Math.exp(-view.rollResponse * dt))
    if (abs(roll) < view.rollEpsilon) roll = 0
    // Show the fraction of motion between physics ticks, without delaying
    // mouse look or blending a recall across the mountain.
    const blend =
      (ski(state) || car()) && hypot(previousX - state.x, previousZ - state.z) < view.interpolationLimit
        ? clamp(1 - remainder * physicsHz)
        : 0
    const feet = bodyHeight()
    camera.position.set(
      state.x + (previousX - state.x) * blend,
      feet + (previousY - feet) * blend + eye + bob,
      state.z + (previousZ - state.z) * blend,
    )
    camera.rotation.set(
      clamp(
        state.pitch +
          (!quiet && settings.shake ? (rand() - 0.5) * shake * view.shake - recoil * view.recoil : 0),
        -view.maxPitch,
        view.maxPitch,
      ),
      state.yaw,
      roll,
    )
    const zoom = weapons.aiming && state.weapon >= 0 && !weapons.swapping && !weapons.reload
    zoomMix += ((zoom ? 1 : 0) - zoomMix) * (quiet ? 1 : 1 - Math.exp(-view.zoomResponse * dt))
    const speedBoost = !quiet && settings.speedFov
      ? min(view.maxSpeedDegrees, viewSpeed * view.degreesPerSpeed)
      : 0
    const baseFov = ((settings.fov + speedBoost) * PI) / 180
    const northStar = state.weapon === Weapon.NorthStar
    const targetFov = northStar
      ? 2 * Math.atan(Math.tan(baseFov / 2) / scopeMagnification)
      : baseFov - (view.zoomDegrees * PI) / 180
    camera.fov = baseFov + (targetFov - baseFov) * zoomMix
    scoped = northStar && zoom

    return bob
  }
  function visuals(dt: number) {
    const bob = updateCamera(dt)
    models.updateViewModel({
      bob, heading, roll, zoomMix, scoped, reach, recoil, motor,
      sliding: ski(state),
      railPose: grind ? railSurface(railPosition(state.x, state.z).along) : undefined,
    })
    models.updateWorldModels(goals()[0], coasting, patrols.sleds)
  }

  function updateTreeHeist(job: Job) {
    if (job.step === treeStage.carryingOut && state.z < doorstep.z) {
      patrols.incident('Home invasion', treeRules.alarmTier)
      panic()
      job.backupAt = state.elapsed + treeRules.loadingSeconds
      progress('doorstep')
      toast('Alarm tripped · Secure the tree before backup arrives')
    } else if (job.backupAt !== undefined && state.elapsed >= job.backupAt) {
      delete job.backupAt
      patrols.incident('Backup arrived', treeRules.backupTier)
      toast('Backup arrived · Get the tree moving')
    } else if (
      job.step === treeStage.driving &&
      state.ride === job.treeRide &&
      dist(state, lodgeGarage) < treeRules.dropRadius &&
      !air &&
      speed < treeRules.parkSpeed
    ) {
      delete job.treeRide
      progress('treeDelivery')
    }
  }

  function updateObjectives(dt: number) {
    const job = state.job
    if (trackedFacility && !car() && dist(state, pt(trackedFacility)) < facilityRange)
      trackedFacility = null
    if (state.waypoint && dist(state, state.waypoint) < arrival.waypoint) state.waypoint = null
    if (!job) return
    if (awaitingEscape(job)) {
      if (!state.heat) completeJob(job)
      return
    }
    if (job.id === Mission.HomeForTheHolidays) return updateTreeHeist(job)
    if (job.time) {
      job.time -= dt
      // Expire before checking the last gate. An exact tie can't beat the record.
      if (job.timeToBeat !== undefined && job.time <= tickTolerance)
        return fail('Time to beat was ' + raceTime(job.timeToBeat))
      if (job.time <= 0) return fail('Out of time')
    }
    const course = skiCourses[job.id]
    if (course) {
      const gate = course.gates[job.step]
      if (state.z < gate.z) return
      // Interpolate the downhill crossing so skimming an arch never scores early.
      const fraction = state.z > previousZ ? (gate.z - previousZ) / (state.z - previousZ) : 0
      const crossingX = previousX + (state.x - previousX) * fraction
      if (!ski(state) || (job.id === Mission.SlalomSpecial && state.mode !== 'Skis'))
        return fail(job.id === Mission.SlalomSpecial ? 'Skis required' : 'Skis or sled required')
      if (previousZ >= gate.z || abs(crossingX - gate.x) > course.halfWidth) {
        const miss = 'Missed gate ' + (job.step + 1)
        if (!course.penalty || job.done.includes('miss')) return fail(miss)
        job.time -= course.penalty
        if (job.time <= tickTolerance) return fail(miss + ' · Out of time')
        job.pristine = false
        toast(miss + ' · +' + course.penalty + 's')
        advanceJob(job, ['miss'])
      } else advanceJob(job, ['gate'])
      return
    }
    for (const goal of goals()) {
      if (!goal.auto) continue
      const gate = goal.id === 'gate'
      if (dist(state, goal) >= (gate ? arrival.gate : arrival.vehicle)) continue
      if (gate ? !ski(state) : !car()) continue

      if (goal.id.startsWith('gift')) {
        if (job.id === Mission.ChristmasEve) state.bag++
        else {
          const vehicle = car()
          if (vehicle.load >= cargoLimit()) {
            toast('Snowmobile full · G to transfer')
            continue
          }
          vehicle.load++
        }
        found(things.find((candidate) => candidate.id === goal.id)!)
        panic()
      }
      if (goal.id === 'auto') {
        if (car().load < arrival.parcels) {
          toast('Deliver all three parcels in one snowmobile')
          continue
        }
        car().load -= arrival.parcels
      }
      progress(goal.id)
      break
    }
  }
  function step(dt: number) {
    const before = state.elapsed
    const crossedInterval = (seconds: number) =>
      Math.floor(before / seconds) !== Math.floor(state.elapsed / seconds)
    state.elapsed += dt
    state.hour = (state.hour + dt * timing.gameHoursPerSecond) % 24
    if (crossedInterval(timing.weatherSeconds) && state.job?.id !== Mission.Whiteout &&
        !(state.job && race(state.job.id))) {
      state.weather = Math.floor(rand() * weatherNames.length)
      toast(weatherNames[state.weather] + ' over Frostfall')
    }
    shake = max(0, shake - dt)
    hit = max(0, hit - dt)
    fatalHit = max(0, fatalHit - dt)
    flash = max(0, flash - dt)
    reach = max(0, reach - dt)
    recoil = max(0, recoil - dt)
    if (keys.has('ArrowLeft')) state.yaw -= dt * 2
    if (keys.has('ArrowRight')) state.yaw += dt * 2
    if (keys.has('ArrowUp')) state.pitch = clamp(state.pitch - dt, -1.38, 1.38)
    if (keys.has('ArrowDown')) state.pitch = clamp(state.pitch + dt, -1.38, 1.38)
    move(dt)
    jax.step(dt, vx, vz)
    updateAgents(dt)
    combat(dt)
    updateObjectives(dt)
    if (crossedInterval(parking.checkSeconds)) returnUnusedSnowmobiles()
    if (crossedInterval(timing.autosaveSeconds)) save()
  }
  if (state.mode === 'Lift') spawn(homePos())
  return {
    state,
    world,
    patrols,
    jax,
    toggleJax,
    keys,
    input,
    deliver,
    atLodgeGarage,
    canBankCargo,
    bankCargo,
    stop,
    goals,
    objective,
    save,
    start,
    fail,
    equip,
    trackFacility,
    recall,
    hasUpgrade,
    capacity,
    cargoLimit,
    storeMax,
    car,
    frame(dt: number) {
      remainder += min(maxFrameSeconds, dt)
      while (remainder >= tickSeconds - tickTolerance) {
        previousX = state.x
        previousZ = state.z
        previousY = bodyHeight()
        step(tickSeconds)
        remainder -= tickSeconds
      }
      respawnItems(state.giftRespawns)
      respawnItems(state.snowmanRespawns)
      jax.draw()
      visuals(dt)
      prompt = transit ? 'Hop off' : near()?.label || ''
      render.draw(state)
      // Resolve the last pickup, mission rewards and scenery before pausing.
      if (!state.christmasStolen && allDistrictsDark(state)) {
        state.christmasStolen = true
        save()
        open('Victory')
      }
    },
    get status() {
      const vehicle = nearbyRide()
      return {
        bankableCargo: vehicle && canBankCargo(vehicle) ? vehicle.load : 0,
        speed,
        flash,
        hit,
        fatalHit,
        reload: weapons.reload,
        scoped,
        preview: weapons.preview,
        lockedSlot: weapons.locked,
        switching: weapons.swapping,
        wanted: patrols.status,
        prompt,
        trackedFacility,
        air,
        fallen,
        scrape,
        heading: car()?.yaw ?? heading,
        grinding: !!grind,
        ridingSwitch,
        get coastingEngine() {
          return coastingEngine()
        },
        engine: car()
          ? {
              rev: motor.rev,
              load: abs(motor.throttle),
              travel: motor.travel,
              vertical: motor.vertical,
            }
          : null,
        fov: camera.fov,
        eye: camera.position.y,
      }
    },
    mouse(x: number, y: number) {
      const scale = scoped ? 1 / scopeMagnification : weapons.aiming ? mouseLook.aimScale : 1
      const radians = (pixels: number) => pixels * mouseLook.radiansPerPixel * state.settings.sensitivity * scale
      state.yaw += radians(x)
      state.pitch = clamp(state.pitch + radians(y), -mouseLook.maxPitch, mouseLook.maxPitch)
    },
    button(button: number, down: boolean) {
      if (button === 1 && down && car()) {
        state.yaw = car().yaw
        state.pitch = 0.18
        return
      }
      if (car() || transit || carryingTree(state.job)) return
      if (state.weapon < 0 && (button === 0 || button === 2)) {
        if (down) toast('Holstered · Use 1–8 or the wheel to draw a weapon')
        return
      }
      if (button === 0) {
        fire = down
        // Preserve a tap even if mouseup arrives before the next frame,
        // including during a deliberate weapon change.
        if (
          down &&
          (weapons.swapping || weapons.cooling <= ballistics.bufferSeconds) &&
          !weapons.reload &&
          fallen <= 0
        )
          weapons.pendingShot = true
      }
      if (button === 1 && down && ski(state)) {
        state.yaw = heading
        state.pitch = 0.22
      }
      if (button === 2) weapons.aimButton(down)
    },
    wheel(delta: number, time = performance.now(), momentum?: boolean) {
      weapons.wheel(delta, time, momentum)
    },
  }
}
export type Game = ReturnType<typeof createGame>
