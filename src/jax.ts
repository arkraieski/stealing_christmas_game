import { Geo, gold, dark, red, snow } from './render'
import {
  type Save,
  type Point,
  ground,
  lodge,
  dist,
  toward,
  wrap,
  sin,
  cos,
  min,
  max,
  abs,
  clamp,
} from './valley'

// Distances in metres, speeds in m/s, turns in radians.
const follow = {
  radius: 0.22,
  vehicleClearance: 1.52,
  recallDistance: 23,
  stuckSeconds: 1.3,
  spawnAngles: [-0.265, 0.265, -1.1, 1.1, 2.6, -2.6],
  spawnDistance: 3.16,
  detours: [0, 0.65, -0.65, 1.3, -1.3],
  minPlayerSpeed: 0.35,
  skiSpeed: 8,
  lateralOffset: -1.15,
  runningLead: 3.42,
  skiLead: -2.4,
  fallbackLead: -1.84,
  arrivalRadius: 0.18,
  movingTurnRate: 13,
  restingTurnRate: 5,
  minTopSpeed: 6.6,
  catchupSpeed: 4,
  approachRate: 6,
}
const gait = {
  paceResponse: 14,
  stridePerMeter: 6,
  maxStrideRate: 21,
  trotSpeed: 2,
  bedHeight: 0.28,
  floorHeight: 0.1,
  skiHeight: 0.046,
  bounce: 0.024,
  pitchSample: 0.27,
  maxPitch: 0.6,
  headPitch: -0.19,
  nod: 0.044,
  nodRate: 3,
  tilt: 0.09,
  tiltRate: 1.9,
  wagRate: 10,
  wag: 0.63,
  legSwing: 0.64,
}
const bed = { x: -4.45, z: -323.4 }
const fur = 0xd27832,
  cream = 0xfff1d9,
  saddle = 0x533537
type Blocked = (x: number, z: number, radius: number, y: number) => boolean

function model() {
  // A little tricolour corgi. Pivot each leg at the shoulder or hip.
  const bodyGeometry = new Geo()
  bodyGeometry.ball(0, 0.32, 0, 0.204, fur, 0.42, 0.91, 1.86, 10)
  bodyGeometry.ball(0, 0.391, -0.036, 0.19, saddle, 0.27, 0.62, 1.65)
  bodyGeometry.ball(0, 0.32, 0.19, 0.174, cream, 0.48, 1.07, 0.97)
  bodyGeometry.cone(0, 0.4, 0.206, 0.185, 0.1, 0x069883, 0.182, 12, 0.63)
  bodyGeometry.box(-0.07, 0.384, 0.37, 0.074, 0.174, 0.038, 0x069883, 0.58, -0.22)
  bodyGeometry.ball(0.028, 0.404, 0.394, 0.043, gold, 0.88, 1, 0.38)
  const body = bodyGeometry.mesh('Jax')
  const headGeometry = new Geo()
  for (const side of [-1, 1]) {
    const x = side * 0.159
    headGeometry.cone(x, 0.078, -0.045, 0.105, 0.228, fur, 0.017, 6, 0.43, 0.65)
    headGeometry.tri(
      [x - 0.066, 0.097, 0.023],
      [x + 0.066, 0.097, 0.023],
      [x, 0.26, -0.019],
      0xf19588,
      0.62,
    )
  }
  headGeometry.ball(0, 0, 0, 0.224, fur, 0.52, 0.86, 0.92, 10)
  headGeometry.ball(0, 0.04, 0.145, 0.047, cream, 0.75, 3.04, 1.45)
  headGeometry.ball(0, -0.073, 0.143, 0.128, cream, 0.74, 0.77, 1.05)
  for (const side of [-1, 1]) {
    headGeometry.ball(side * 0.104, -0.06, 0.109, 0.098, cream, 0.66, 0.82, 0.77)
    headGeometry.ball(side * 0.101, 0.027, 0.168, 0.036, dark, 0.1, 1.22, 0.62)
    headGeometry.ball(side * 0.101 + 0.007, 0.041, 0.189, 0.011, snow, 0.97)
    headGeometry.ball(side * 0.115, 0.084, 0.135, 0.024, cream, 0.71, 0.64, 0.85)
  }
  headGeometry.ball(0, -0.044, 0.267, 0.047, 0x211c28, 0.23, 0.76, 0.65)
  headGeometry.ball(0, -0.128, 0.211, 0.058, saddle, 0.12, 0.68, 0.49)
  headGeometry.ball(0.008, -0.155, 0.237, 0.033, 0xff8391, 0.86, 1.35, 0.51)
  const head = headGeometry.mesh('Jax face')
  head.parent = body
  head.position.set(0, 0.58, 0.26)
  const tailGeometry = new Geo()
  tailGeometry.line([0, 0, 0], [0, 0.119, -0.19], 0.047, fur, 0.45)
  tailGeometry.ball(0, 0.149, -0.201, 0.058, cream, 0.56, 1.25, 1.2)
  const tail = tailGeometry.mesh('Jax tail')
  tail.parent = body
  tail.position.set(0, 0.366, -0.285)
  const legs = []
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const legGeometry = new Geo()
      legGeometry.cone(0, -0.215, 0, 0.057, 0.226, fur, 0.077, 8, 0.47)
      legGeometry.ball(0, -0.216, 0.023, 0.068, cream, 0.65, 0.8, 1.26)
      const paw = legGeometry.mesh('Jax paw')
      paw.position.set(side * 0.118, 0.27, end * 0.195)
      paw.parent = body
      legs.push({ paw, diagonal: side * end })
    }
  const runners = new Geo()
  for (const side of [-1, 1]) {
    runners.box(side * 0.12, 0, 0, 0.094, 0.038, 0.88, red, 0.62)
    runners.line([side * 0.12, 0, 0.42], [side * 0.12, 0.073, 0.539], 0.031, red, 0.72)
    runners.box(side * 0.12, 0.019, 0.343, 0.096, 0.012, 0.05, snow)
  }
  const skis = runners.mesh('Jax skis')
  skis.parent = body
  const nest = new Geo()
  nest.cone(0, 0, 0, 0.7, 0.13, 0x127169, 0.69, 18, 0.48, 0.82)
  nest.cone(0, 0.119, 0, 0.614, 0.063, cream, 0.596, 18, 0.38, 0.82)
  nest.box(0, 0.096, 0.566, 0.23, 0.083, 0.031, red, 0.71)
  const cushion = nest.mesh('Jax bed')
  cushion.position.set(bed.x, ground(bed.x, bed.z) + gait.floorHeight, bed.z)
  return { body, head, tail, legs, skis }
}

export function companion(state: Save, blocked: Blocked) {
  const { body, head, tail, legs, skis } = model()
  const pos = { ...bed }
  let yaw = 0,
    stride = 0,
    pace = 0,
    stuck = 0
  const canStand = (point: Point) =>
    !blocked(point.x, point.z, follow.radius, ground(point.x, point.z)) &&
    state.cars.every((vehicle) => dist(vehicle, point) > follow.vehicleClearance)
  const offset = (angle: number, side: number, lead: number) => ({
    x: state.x + cos(angle) * side + sin(angle) * lead,
    z: state.z - sin(angle) * side + cos(angle) * lead,
  })
  let destination: Point = bed
  function place() {
    if (state.jaxFollowing) {
      const candidates = follow.spawnAngles.map((turn) =>
        offset(state.yaw + turn, 0, follow.spawnDistance),
      )
      destination = candidates.find(canStand) ?? { x: state.x, z: state.z }
    } else destination = bed
    Object.assign(pos, destination)
    yaw = toward(pos, state)
    pace = stuck = 0
  }
  place()
  function updateDestination(speed: number, vx: number, vz: number) {
    if (!state.jaxFollowing) return
    if (dist(pos, state) > follow.recallDistance || stuck > follow.stuckSeconds) place()
    if (speed <= follow.minPlayerSpeed) return
    const angle = Math.atan2(vx, vz)
    const lead = speed > follow.skiSpeed ? follow.skiLead : follow.runningLead
    const side = offset(angle, follow.lateralOffset, lead)
    destination = canStand(side) ? side : offset(angle, 0, follow.fallbackLead)
  }
  function advanceToward(desired: number, travel: number) {
    if (!travel) return 0
    for (const turn of follow.detours) {
      const next = { x: pos.x + sin(desired + turn) * travel, z: pos.z + cos(desired + turn) * travel }
      if (!canStand(next)) continue
      Object.assign(pos, next)

      return travel
    }
    return 0
  }
  function step(dt: number, vx: number, vz: number) {
    const speed = Math.hypot(vx, vz)
    updateDestination(speed, vx, vz)
    const distance = dist(pos, destination)
    const moving = distance > follow.arrivalRadius
    const desired = moving ? toward(pos, destination) : toward(pos, state)
    const turnRate = moving ? follow.movingTurnRate : follow.restingTurnRate
    yaw += wrap(desired - yaw) * (1 - Math.exp(-dt * turnRate))
    const topSpeed = max(follow.minTopSpeed, speed + follow.catchupSpeed)
    const travel = moving ? min(topSpeed * dt, distance * (1 - Math.exp(-dt * follow.approachRate))) : 0
    const advance = advanceToward(desired, travel)
    stuck = moving && advance === 0 ? stuck + dt : 0
    pace += (advance / dt - pace) * (1 - Math.exp(-dt * gait.paceResponse))
    stride += min(advance * gait.stridePerMeter, dt * gait.maxStrideRate)
  }
  function draw() {
    const now = state.elapsed,
      atBed = !state.jaxFollowing
    const skiing = !atBed && pace > follow.skiSpeed
    const trot = skiing ? 0 : clamp(pace / gait.trotSpeed)
    const floor = ground(pos.x, pos.z)
    const onFloor = abs(pos.x) < lodge.halfWidth && pos.z < lodge.floorEdgeZ && pos.z > lodge.backZ
    const support = atBed ? gait.bedHeight : onFloor ? gait.floorHeight : 0
    const bounce = skiing ? gait.skiHeight : gait.bounce * abs(sin(stride)) * trot
    const tip = ground(pos.x + gait.pitchSample * sin(yaw), pos.z + gait.pitchSample * cos(yaw))
    body.position.set(pos.x, floor + support + bounce, pos.z)
    body.rotation.set(
      clamp(Math.atan2(floor - tip, gait.pitchSample), -gait.maxPitch, gait.maxPitch),
      yaw,
      0,
    )
    head.rotation.x = gait.headPitch + gait.nod * sin(now * gait.nodRate)
    head.rotation.z = gait.tilt * sin(now * gait.tiltRate) * (1 - trot)
    tail.rotation.y = sin(now * gait.wagRate) * gait.wag
    for (const { paw, diagonal } of legs) paw.rotation.x = diagonal * trot * gait.legSwing * sin(stride)
    skis.setEnabled(skiing)
  }
  return { pos, step, draw, place }
}
