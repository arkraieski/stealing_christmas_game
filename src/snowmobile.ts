import { clamp, cos, sin, abs, hypot, min, max, ground, surface, type Point } from './valley'
import { gradient } from './ski'

type Rider = Point & {
  yaw: number
  vx: number
  vz: number
  cargo: number
  throttle: number
  steer: number
  brake: boolean
  storm: boolean
}
const gravity = 9.81
const smooth = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
const dissipate = (v: number, amount: number) => Math.sign(v) * max(0, abs(v) - amount)

// Fictional trail machine. Metres, seconds, kilograms and newtons.
// The rider and machine share a sprung body. X/Z velocity stays in world space
// even as the steering skis, chassis and rider's view change direction.
export class Snowmobile {
  throttle = 0
  rev = 0
  steering = 0
  yawRate = 0
  slip = 0
  pitch = 0
  lean = 0
  vertical = 0
  travel = 0
  airborne = false
  private lastFootprint?: number
  private normal = 1
  private brakeTime = 0
  private driveAcceleration = 0

  drive(p: Rider, dt: number) {
    const mass = 316 + 18 * p.cargo
    const snow = surface(p.x, p.z)
    const ice = snow === 'Ice',
      powder = snow === 'Powder' || (p.storm && !ice)
    const forward = sin(p.yaw) * p.vx + cos(p.yaw) * p.vz
    const speed = hypot(p.vx, p.vz)
    const reversing = p.throttle < 0
    const stopping = p.brake || p.throttle * forward < -0.25
    this.brakeTime = reversing && !p.brake && abs(forward) < 0.7 ? this.brakeTime + dt : 0
    const holdReverse = reversing && forward >= -0.25 && this.brakeTime < 0.26
    const brake = stopping || holdReverse
    const input = brake ? 0 : p.throttle
    this.throttle = smooth(this.throttle, input, input === 0 ? 13 : 7, dt)
    this.steering = smooth(this.steering, p.steer, 8, dt)

    // The clutch disengages at idle. Under power the CVT holds revs up
    // as road speed builds. A lifted track revs freely without driving.
    const gas = abs(this.throttle)
    const targetRev = clamp(
      gas * (this.airborne ? 1 : reversing ? 0.42 : 0.61) + min(0.39, abs(forward) * 0.013),
    )
    this.rev = smooth(this.rev, targetRev, this.rev < targetRev ? 6 : 3.6, dt)
    let vx = p.vx,
      vz = p.vz
    const contact = this.airborne ? 0 : clamp(this.normal, 0.08, 1.28)
    const bite = ice ? 0.34 : powder ? 0.77 : 1
    const steeringRate =
      this.steering * clamp(forward * 0.36, -1, 1) * min(1.65, 13.8 / max(speed, 1)) * bite
    this.yawRate = smooth(
      this.yawRate,
      this.airborne ? 0 : steeringRate,
      this.airborne ? 0.95 : (7 * 316) / mass,
      dt,
    )
    const yawStep = this.yawRate * dt
    const sx = sin(p.yaw + yawStep),
      sz = cos(p.yaw + yawStep)

    if (!this.airborne) {
      const slope = gradient(p.x, p.z)
      const slopeScale = 1 / (1 + slope.x * slope.x + slope.z * slope.z)
      // Resolve downhill gravity into the forward and lateral axes.
      const g = gravity * slopeScale
      let along = sx * vx + sz * vz - g * (sx * slope.x + sz * slope.z) * dt
      let side = sz * vx - sx * vz - g * (sz * slope.x - sx * slope.z) * dt
      const start = along
      const grip = (ice ? 0.32 : powder ? 0.81 : 1.04) * gravity * contact * Math.sqrt(slopeScale)
      const powerLimit = 52000 / max(1, abs(along))
      const governor = clamp(((this.throttle < 0 ? 8 : 34) - abs(along)) / (this.throttle < 0 ? 2 : 6))
      const force = min(3150, powerLimit) * this.throttle * governor * (this.throttle < 0 ? 0.58 : 1)
      const drive = brake ? 0 : clamp(force / mass, -grip, grip)
      const friction = powder ? 1.72 : ice ? 0.22 : 0.83
      const resistance = friction + (gas < 0.03 ? 0.56 : 0) + speed * (powder ? 0.058 : 0.023)
      along = dissipate(along + drive * dt, (resistance + (brake ? grip * 1.22 : 0)) * dt)
      // Turning consumes ski grip. The rear can break loose with power
      // or braking, and takes time to settle when the bars straighten.
      const lateralGrip = grip * (1.15 - (0.23 * abs(drive)) / max(grip, 0.01)) * (brake ? 0.68 : 1)
      side = dissipate(side, min(lateralGrip, abs(side) * (ice ? 1.6 : powder ? 5 : 9)) * dt)
      if (abs(side) < 0.018) side = 0
      this.slip = clamp(abs(side) / 5 + abs(this.steering) * speed * 0.009 + (brake ? 0.45 : 0))
      this.driveAcceleration = smooth(this.driveAcceleration, (along - start) / dt, 9, dt)
      vx = along * sx + side * sz
      vz = along * sz - side * sx
    } else {
      this.slip = 0
      this.driveAcceleration = smooth(this.driveAcceleration, 0, 5, dt)
    }
    // Aerodynamic drag still acts when the track is clear of the snow.
    const drag = 1 / (1 + (0.74 * speed * dt) / mass)
    this.lean = smooth(this.lean, clamp(this.yawRate * forward * 0.012, -0.16, 0.16), 6, dt)
    return { vx: vx * drag, vz: vz * drag, yawStep }
  }

  // Integrate absolute vertical momentum against a unilateral spring. The
  // suspension can push up but cannot pull the machine down over a crest.
  suspend(x: number, z: number, yaw: number, oldGround: number, newGround: number, dt: number) {
    const sx = sin(yaw) * 0.97,
      sz = cos(yaw) * 0.97
    const front = ground(x + sx, z + sz),
      rear = ground(x - sx, z - sz)
    const road = (front + rear + 2 * newGround) * 0.25
    const prior = this.travel + oldGround
    const height = prior + this.vertical * dt - 0.5 * gravity * dt * dt
    this.vertical -= gravity * dt
    const supportVelocity = (road - oldGround - (this.lastFootprint ?? road - newGround)) / dt
    this.lastFootprint = road - newGround
    const gap = height - road
    const closing = clamp(supportVelocity, -25, 25) - this.vertical
    const contact = gap < 0.14
    const landing = this.airborne && contact ? max(0, closing) : 0
    this.airborne = !contact
    const spring = gravity - 206 * gap + 19 * closing
    const reaction = contact ? clamp(spring, 0, 115) : 0
    this.normal = smooth(this.normal, reaction / gravity, 22, dt)
    this.vertical += reaction * dt
    this.travel = height - newGround
    if (this.travel < -0.235) {
      this.travel = -0.235
      this.vertical = max(this.vertical, clamp(supportVelocity, -18, 18))
    }
    const grade = Math.atan2(rear - front, 1.94)
    const target = this.airborne
      ? clamp(-Math.atan2(this.vertical, 23), -0.32, 0.4)
      : clamp(grade, -0.52, 0.52)
    this.pitch = smooth(this.pitch, target - this.driveAcceleration * 0.008, this.airborne ? 2.4 : 9, dt)
    return landing
  }
}
