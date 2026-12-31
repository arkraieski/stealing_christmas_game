import { abs, clamp, cos, ground, hypot, kicker, parkPoint, parkPosition, PI, railAxis, wrap } from './valley'

// The second span pitches down with the steeper part of the run.
function anchor(along: number, clearance: number) {
  const point = parkPoint(along)
  return { along, y: ground(point.x, point.z) + clearance }
}
const start = anchor(2.4, 1.05)
const knuckle = anchor(12, 1.2)
const end = anchor(26, 0.9)
export const rail = { start: start.along, knuckle: knuckle.along, end: end.along, halfWidth: 0.38 }
export function railSurface(along: number) {
  const [from, to] = along < knuckle.along ? [start, knuckle] : [knuckle, end]
  const grade = (to.y - from.y) / (to.along - from.along)
  return { y: from.y + (along - from.along) * grade, grade }
}

const contact = {
  minimumSpeed: 4,
  minAlignment: cos(PI / 5),
  skiReach: 0.72,
  maxClosingSpeed: 12,
  friction: 0.042,
  braking: 13,
  gravity: 14.2,
  centerResponse: 9,
  edgeSpeed: 3.5,
  yawResponse: 7,
  deckTolerance: 0.12,
}

export const alongRail = (vx: number, vz: number) => vx * railAxis.x + vz * railAxis.z

export function hitsRail(x: number, z: number, radius: number, height: number) {
  if (abs(z - kicker.z) > rail.end + radius) return false
  const { along, across } = parkPosition(x, z)
  return (
    along >= rail.start - radius &&
    along <= rail.end + radius &&
    abs(across) < rail.halfWidth + radius &&
    height < railSurface(along).y - contact.deckTolerance
  )
}

export function leavesKicker(x: number, z: number, vx: number, vz: number, dt: number) {
  const forward = alongRail(vx, vz)
  if (forward < contact.minimumSpeed) return false
  const { along, across } = parkPosition(x, z)
  return along >= 0 && along < forward * dt && abs(across) <= kicker.halfWidth
}

// Test both ends of the physics step against the sloping deck. Being under
// the rail or still rising past it must never pull a skier onto the top.
export function landsOnRail(
  x: number, z: number, y: number, previousY: number,
  vx: number, vz: number, dt: number,
) {
  const { along, across } = parkPosition(x, z)
  if (along < rail.start || along > rail.end || abs(across) > rail.halfWidth + contact.skiReach)
    return false
  const forward = alongRail(vx, vz)
  if (forward < contact.minimumSpeed || forward < contact.minAlignment * hypot(vx, vz)) return false
  const before = previousY - railSurface(along - forward * dt).y
  const after = y - railSurface(along).y
  return before >= 0 && after <= 0 && before - after <= contact.maxClosingSpeed * dt
}

export class RailSlide {
  private balance = 0
  private readonly stance: number

  constructor(heading: number) {
    // A sideways approach locks into a slide. Straight and switch approaches
    // keep the skis parallel to the rail. Preserve the camera's free-look offset.
    const quarterTurn = PI / 2
    this.stance = kicker.yaw + Math.round((heading - kicker.yaw) / quarterTurn) * quarterTurn
  }

  step(
    x: number, z: number, heading: number, vx: number, vz: number,
    steer: number, brake: boolean, dt: number,
  ) {
    const { along, across } = parkPosition(x, z)
    const { grade } = railSurface(along)
    const downhill = -contact.gravity * grade / (1 + grade * grade)
    const forward = alongRail(vx, vz)
    const acceleration = downhill - contact.friction * forward - (brake ? contact.braking : 0)
    const speed = forward + acceleration * dt
    this.balance += steer * contact.edgeSpeed * dt
    const side = (this.balance - across) * contact.centerResponse
    const steering = wrap(this.stance - heading) * (1 - Math.exp(-contact.yawResponse * dt))
    const slip = abs(this.balance) >= rail.halfWidth + contact.skiReach || speed < contact.minimumSpeed
    return {
      vx: railAxis.x * speed + railAxis.z * side,
      vz: railAxis.z * speed - railAxis.x * side,
      vy: grade * speed,
      lean: clamp(this.balance, -1, 1),
      steering,
      slip,
    }
  }
}
