import { abs, atan2, clamp, cos, ground, hypot, kicker, parkPoint, parkPosition, PI, sin, wrap } from './valley'

export const rail = { start: 2.4, knuckle: 10, end: 25, halfWidth: 0.38 }

// Keep the straight catch, then finish facing downhill in line with the first lip.
// Along is arc length from the kicker. Positive across points into the bend.
const radius = (rail.end - rail.knuckle) / -kicker.yaw
const center = parkPoint(rail.knuckle, radius)
const exit = { x: center.x - radius, z: center.z }

function railYaw(along: number) {
  return kicker.yaw * clamp((rail.end - along) / (rail.end - rail.knuckle))
}

export function railPoint(along: number, across = 0) {
  if (along <= rail.knuckle) return parkPoint(along, across)
  if (along >= rail.end) return { x: exit.x + across, z: exit.z + along - rail.end }
  const angle = railYaw(along)
  return { x: center.x - (radius - across) * cos(angle), z: center.z + (radius - across) * sin(angle) }
}

export function railPosition(x: number, z: number) {
  const entry = parkPosition(x, z)
  if (entry.along <= rail.knuckle) return entry
  if (z >= exit.z) return { along: rail.end + z - exit.z, across: x - exit.x }
  const dx = center.x - x, dz = z - center.z
  return { along: rail.end + radius * atan2(dz, dx), across: radius - hypot(dx, dz) }
}

// The second span pitches down with the steeper part of the run.
function anchor(along: number, clearance: number) {
  const point = railPoint(along)
  return { along, y: ground(point.x, point.z) + clearance }
}
const start = anchor(rail.start, 1.05)
const knuckle = anchor(rail.knuckle, 1.2)
const end = anchor(rail.end, 0.9)
export function railSurface(along: number) {
  const [from, to] = along < knuckle.along ? [start, knuckle] : [knuckle, end]
  const grade = (to.y - from.y) / (to.along - from.along)
  return { y: from.y + (along - from.along) * grade, grade, yaw: railYaw(along) }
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

export const alongRail = (vx: number, vz: number, yaw = kicker.yaw) => vx * sin(yaw) + vz * cos(yaw)

export function hitsRail(x: number, z: number, radius: number, height: number) {
  if (abs(z - kicker.z) > rail.end + radius) return false
  const { along, across } = railPosition(x, z)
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
  const { along, across } = railPosition(x, z)
  if (along < rail.start || along > rail.end || abs(across) > rail.halfWidth + contact.skiReach)
    return false
  const forward = alongRail(vx, vz, railYaw(along))
  if (forward < contact.minimumSpeed || forward < contact.minAlignment * hypot(vx, vz)) return false
  const before = previousY - railSurface(along - forward * dt).y
  const after = y - railSurface(along).y
  return before >= 0 && after <= 0 && before - after <= contact.maxClosingSpeed * dt
}

export class RailSlide {
  private balance = 0
  private readonly stance: number

  constructor(heading: number, yaw: number) {
    // A sideways approach locks into a slide. Straight and switch approaches
    // keep the skis parallel to the rail. Preserve the camera's free-look offset.
    const quarterTurn = PI / 2
    this.stance = Math.round(wrap(heading - yaw) / quarterTurn) * quarterTurn
  }

  step(
    x: number, z: number, heading: number, vx: number, vz: number,
    steer: number, brake: boolean, dt: number,
  ) {
    const { along, across } = railPosition(x, z)
    const { grade, yaw } = railSurface(along)
    const downhill = -contact.gravity * grade / (1 + grade * grade)
    const forward = alongRail(vx, vz, yaw)
    const acceleration = downhill - contact.friction * forward - (brake ? contact.braking : 0)
    const speed = forward + acceleration * dt
    this.balance += steer * contact.edgeSpeed * dt
    const side = (this.balance - across) * contact.centerResponse
    // Follow the arc with a chord over this step, keeping balance independent
    // of the bend. Carry the same turn through to the skis and free-look.
    const bend = railYaw(along + speed * dt) - yaw
    const direction = yaw + bend / 2
    const steering = bend + wrap(yaw + this.stance - heading) * (1 - Math.exp(-contact.yawResponse * dt))
    const slip = abs(this.balance) >= rail.halfWidth + contact.skiReach || speed < contact.minimumSpeed
    return {
      vx: sin(direction) * speed + cos(direction) * side,
      vz: cos(direction) * speed - sin(direction) * side,
      vy: grade * speed,
      lean: clamp(this.balance, -1, 1),
      steering,
      slip,
    }
  }
}
