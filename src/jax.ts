import { Geo, gold, dark, red, snow } from './render'
import {
  type Save,
  type Point,
  ground,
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

const bed = { x: -4.45, z: -323.4 }
const fur = 0xd27832,
  cream = 0xfff1d9,
  saddle = 0x533537
type Blocked = (x: number, z: number, r: number, y: number) => boolean

function model() {
  // A little tricolour corgi. Pivot each leg at the shoulder or hip.
  const g = new Geo()
  g.ball(0, 0.32, 0, 0.204, fur, 0.42, 0.91, 1.86, 10)
  g.ball(0, 0.391, -0.036, 0.19, saddle, 0.27, 0.62, 1.65)
  g.ball(0, 0.32, 0.19, 0.174, cream, 0.48, 1.07, 0.97)
  g.cone(0, 0.4, 0.206, 0.185, 0.1, 0x069883, 0.182, 12, 0.63)
  g.box(-0.07, 0.384, 0.37, 0.074, 0.174, 0.038, 0x069883, 0.58, -0.22)
  g.ball(0.028, 0.404, 0.394, 0.043, gold, 0.88, 1, 0.38)
  const body = g.mesh('Jax')
  const h = new Geo()
  for (const side of [-1, 1]) {
    const x = side * 0.159
    h.cone(x, 0.078, -0.045, 0.105, 0.228, fur, 0.017, 6, 0.43, 0.65)
    h.tri([x - 0.066, 0.097, 0.023], [x + 0.066, 0.097, 0.023], [x, 0.26, -0.019], 0xf19588, 0.62)
  }
  h.ball(0, 0, 0, 0.224, fur, 0.52, 0.86, 0.92, 10)
  h.ball(0, 0.04, 0.145, 0.047, cream, 0.75, 3.04, 1.45)
  h.ball(0, -0.073, 0.143, 0.128, cream, 0.74, 0.77, 1.05)
  for (const side of [-1, 1]) {
    h.ball(side * 0.104, -0.06, 0.109, 0.098, cream, 0.66, 0.82, 0.77)
    h.ball(side * 0.101, 0.027, 0.168, 0.036, dark, 0.1, 1.22, 0.62)
    h.ball(side * 0.101 + 0.007, 0.041, 0.189, 0.011, snow, 0.97)
    h.ball(side * 0.115, 0.084, 0.135, 0.024, cream, 0.71, 0.64, 0.85)
  }
  h.ball(0, -0.044, 0.267, 0.047, 0x211c28, 0.23, 0.76, 0.65)
  h.ball(0, -0.128, 0.211, 0.058, saddle, 0.12, 0.68, 0.49)
  h.ball(0.008, -0.155, 0.237, 0.033, 0xff8391, 0.86, 1.35, 0.51)
  const head = h.mesh('Jax face')
  head.parent = body
  head.position.set(0, 0.58, 0.26)
  const t = new Geo()
  t.line([0, 0, 0], [0, 0.119, -0.19], 0.047, fur, 0.45)
  t.ball(0, 0.149, -0.201, 0.058, cream, 0.56, 1.25, 1.2)
  const tail = t.mesh('Jax tail')
  tail.parent = body
  tail.position.set(0, 0.366, -0.285)
  const legs = []
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const l = new Geo()
      l.cone(0, -0.215, 0, 0.057, 0.226, fur, 0.077, 8, 0.47)
      l.ball(0, -0.216, 0.023, 0.068, cream, 0.65, 0.8, 1.26)
      const paw = l.mesh('Jax paw')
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
  cushion.position.set(bed.x, ground(bed.x, bed.z) + 0.1, bed.z)
  return { body, head, tail, legs, skis }
}

export function companion(s: Save, blocked: Blocked) {
  const { body, head, tail, legs, skis } = model()
  const pos = { ...bed }
  let yaw = 0,
    stride = 0,
    pace = 0,
    stuck = 0
  const canStand = (p: Point) =>
    !blocked(p.x, p.z, 0.22, ground(p.x, p.z)) && s.cars.every((c) => dist(c, p) > 1.52)
  const offset = (angle: number, side: number, lead: number) => ({
    x: s.x + cos(angle) * side + sin(angle) * lead,
    z: s.z - sin(angle) * side + cos(angle) * lead,
  })
  let destination: Point = bed
  function place() {
    if (s.jaxFollowing) {
      const candidates = [-0.265, 0.265, -1.1, 1.1, 2.6, -2.6].map((turn) =>
        offset(s.yaw + turn, 0, 3.16),
      )
      destination = candidates.find(canStand) ?? { x: s.x, z: s.z }
    } else destination = bed
    Object.assign(pos, destination)
    yaw = toward(pos, s)
    pace = stuck = 0
  }
  place()
  function step(dt: number, vx: number, vz: number) {
    const speed = Math.hypot(vx, vz)
    if (s.jaxFollowing && (dist(pos, s) > 23 || stuck > 1.3)) place()
    if (s.jaxFollowing && speed > 0.35) {
      const angle = Math.atan2(vx, vz)
      const side = offset(angle, -1.15, speed > 8 ? -2.4 : 3.42)
      destination = canStand(side) ? side : offset(angle, 0, -1.84)
    }
    const d = dist(pos, destination)
    const moving = d > 0.18
    const desired = moving ? toward(pos, destination) : toward(pos, s)
    yaw += wrap(desired - yaw) * (1 - Math.exp(-dt * (moving ? 13 : 5)))
    const top = max(6.6, speed + 4)
    const travel = moving ? min(top * dt, d * (1 - Math.exp(-dt * 6))) : 0
    let advance = 0
    if (travel) {
      for (const turn of [0, 0.65, -0.65, 1.3, -1.3]) {
        const next = { x: pos.x + sin(desired + turn) * travel, z: pos.z + cos(desired + turn) * travel }
        if (!canStand(next)) continue
        Object.assign(pos, next)
        advance = travel
        break
      }
    }
    stuck = moving && advance === 0 ? stuck + dt : 0
    pace += (advance / dt - pace) * (1 - Math.exp(-dt * 14))
    stride += min(advance * 6, dt * 21)
  }
  function draw() {
    const now = s.elapsed,
      atBed = !s.jaxFollowing
    const skiing = !atBed && pace > 8
    const trot = skiing ? 0 : clamp(pace / 2)
    const floor = ground(pos.x, pos.z)
    const onFloor = abs(pos.x) < 10 && pos.z < -317.8 && pos.z > -332
    const y =
      floor + (atBed ? 0.28 : onFloor ? 0.1 : 0) + (skiing ? 0.046 : 0.024 * abs(sin(stride)) * trot)
    const tip = ground(pos.x + 0.27 * sin(yaw), pos.z + 0.27 * cos(yaw))
    body.position.set(pos.x, y, pos.z)
    body.rotation.set(clamp(Math.atan2(floor - tip, 0.27), -0.6, 0.6), yaw, 0)
    head.rotation.x = -0.19 + 0.044 * sin(now * 3)
    head.rotation.z = 0.09 * sin(now * 1.9) * (1 - trot)
    tail.rotation.y = sin(now * 10) * 0.63
    for (const { paw, diagonal } of legs) paw.rotation.x = diagonal * trot * 0.64 * sin(stride)
    skis.setEnabled(skiing)
  }
  return { pos, step, draw, place }
}
