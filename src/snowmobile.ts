import { clamp, cos, sin, abs, hypot, min, max, ground, type Point } from './valley'
import { gradient, snowConditions } from './ski'
import type { Agent } from './world'

type Rider = Point & {
  yaw: number
  cargo: number
  throttle: number
  steer: number
  brake: boolean
  storm: boolean
}

// Distances in metres, time in seconds, angles in radians. Response rates
// are exponential smoothing coefficients per second, independent of frame rate.
const gravity = 9.81
const machine = {
  massKg: 316,
  restSpeed: 0.05,
  restVerticalSpeed: 0.1,
  cargoKg: 18,
  minPowerSpeed: 1,
  powerWatts: 52_000,
  maxForceN: 3150,
  drag: 0.74,
  idleDrag: 0.56,
  idleThreshold: 0.03,
  forward: { limit: 34, taper: 6, torque: 1, rev: 0.61 },
  reverse: { limit: 8, taper: 2, torque: 0.58, rev: 0.42 },
  directionDeadband: 0.25,
  reverseEngageSpeed: 0.7,
  reverseHoldSeconds: 0.26,
  revPerSpeed: 0.013,
  maxSpeedRev: 0.39,
}
const response = {
  throttle: 7,
  release: 13,
  steering: 8,
  revUp: 6,
  revDown: 3.6,
  yaw: 7,
  airborneYaw: 0.95,
  acceleration: 9,
  airborneAcceleration: 5,
  lean: 6,
}
const traction = {
  packed: { steering: 1, friction: 1.04, resistance: 0.83, drag: 0.023, lateralDamping: 9 },
  powder: { steering: 0.77, friction: 0.81, resistance: 1.72, drag: 0.058, lateralDamping: 5 },
  ice: { steering: 0.34, friction: 0.32, resistance: 0.22, drag: 0.023, lateralDamping: 1.6 },
}
type SurfaceTraction = (typeof traction)[keyof typeof traction]
type TrackContact = {
  speed: number
  grip: number
  drive: number
  braking: boolean
  surface: SurfaceTraction
}
const handling = {
  minTurnSpeed: 1,
  steeringPerSpeed: 0.36,
  maxYawRate: 1.65,
  maxTurnAcceleration: 13.8,
  brakeGrip: 1.22,
  lateralGrip: 1.15,
  powerGripLoss: 0.23,
  brakingGripScale: 0.68,
  minGrip: 0.01,
  lateralDeadband: 0.018,
  fullSlipSpeed: 5,
  turningSlip: 0.009,
  brakingSlip: 0.45,
  leanPerAcceleration: 0.012,
  maxLean: 0.16,
}
const suspension = {
  wheelbase: 1.94,
  centerWeight: 2,
  maxExtension: 0.14,
  maxCompression: 0.235,
  stiffness: 206,
  damping: 19,
  maxReaction: 115,
  maxGroundSpeed: 25,
  bottomOutSpeed: 18,
  minLoad: 0.08,
  maxLoad: 1.28,
  loadResponse: 22,
  airbornePitchSpeed: 23,
  minAirPitch: -0.32,
  maxAirPitch: 0.4,
  maxGroundPitch: 0.52,
  pitchPerAcceleration: 0.008,
  airbornePitchResponse: 2.4,
  pitchResponse: 9,
}
function smooth(current: number, target: number, rate: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-rate * dt))
}
function dissipate(velocity: number, amount: number) {
  return Math.sign(velocity) * max(0, abs(velocity) - amount)
}

// X/Z velocity stays in world space as the steering skis, chassis and camera turn.
export class Snowmobile {
  readonly touching = new Set<Agent>()
  vx = 0
  vz = 0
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
  private previousGroundOffset?: number
  private normalLoad = 1
  private brakeTime = 0
  private driveAcceleration = 0

  get speed() {
    return hypot(this.vx, this.vz)
  }

  get settled() {
    return (
      !this.airborne && this.speed < machine.restSpeed && abs(this.vertical) < machine.restVerticalSpeed
    )
  }

  private updateControls(rider: Rider, forward: number, dt: number) {
    const reversing = rider.throttle < 0
    const stopping = rider.brake || rider.throttle * forward < -machine.directionDeadband
    const nearStop = abs(forward) < machine.reverseEngageSpeed
    this.brakeTime = reversing && !rider.brake && nearStop ? this.brakeTime + dt : 0
    const holdReverse =
      reversing && forward >= -machine.directionDeadband && this.brakeTime < machine.reverseHoldSeconds
    const braking = stopping || holdReverse
    const input = braking ? 0 : rider.throttle
    this.throttle = smooth(this.throttle, input, input === 0 ? response.release : response.throttle, dt)
    this.steering = smooth(this.steering, rider.steer, response.steering, dt)

    // Requested direction controls revs. Actual throttle can lag behind it
    // while the clutch disengages or the rider changes direction.
    const revScale = this.airborne ? 1 : reversing ? machine.reverse.rev : machine.forward.rev
    const targetRev = clamp(
      abs(this.throttle) * revScale + min(machine.maxSpeedRev, abs(forward) * machine.revPerSpeed),
    )
    this.rev = smooth(this.rev, targetRev, this.rev < targetRev ? response.revUp : response.revDown, dt)
    return braking
  }

  private engineForce(speed: number) {
    const gear = this.throttle < 0 ? machine.reverse : machine.forward
    const powerLimit = machine.powerWatts / max(machine.minPowerSpeed, abs(speed))
    const governor = clamp((gear.limit - abs(speed)) / gear.taper)
    return min(machine.maxForceN, powerLimit) * this.throttle * governor * gear.torque
  }

  private updateYaw(forward: number, speed: number, mass: number, surface: SurfaceTraction, dt: number) {
    const steeringRate =
      this.steering *
      clamp(forward * handling.steeringPerSpeed, -1, 1) *
      min(handling.maxYawRate, handling.maxTurnAcceleration / max(speed, handling.minTurnSpeed)) *
      surface.steering
    this.yawRate = smooth(
      this.yawRate,
      this.airborne ? 0 : steeringRate,
      this.airborne ? response.airborneYaw : (response.yaw * machine.massKg) / mass,
      dt,
    )
    return this.yawRate * dt
  }

  private dampSlide(
    sideways: number,
    { speed, grip, drive, braking, surface }: TrackContact,
    dt: number,
  ) {
    // Acceleration and braking consume grip that would otherwise resist sliding.
    const gripLoss = (handling.powerGripLoss * abs(drive)) / max(grip, handling.minGrip)
    const lateralGrip =
      grip * (handling.lateralGrip - gripLoss) * (braking ? handling.brakingGripScale : 1)
    sideways = dissipate(sideways, min(lateralGrip, abs(sideways) * surface.lateralDamping) * dt)
    if (abs(sideways) < handling.lateralDeadband) sideways = 0
    this.slip = clamp(
      abs(sideways) / handling.fullSlipSpeed +
        abs(this.steering) * speed * handling.turningSlip +
        (braking ? handling.brakingSlip : 0),
    )
    return sideways
  }

  drive(rider: Rider, dt: number) {
    const mass = machine.massKg + machine.cargoKg * rider.cargo
    const surface = traction[snowConditions(rider.x, rider.z, rider.storm)]
    let { vx, vz } = this
    const forward = sin(rider.yaw) * vx + cos(rider.yaw) * vz
    const speed = hypot(vx, vz)
    const braking = this.updateControls(rider, forward, dt)

    const yawStep = this.updateYaw(forward, speed, mass, surface, dt)

    if (this.airborne) {
      this.slip = 0
      this.driveAcceleration = smooth(this.driveAcceleration, 0, response.airborneAcceleration, dt)
    } else {
      // Project gravity onto the ground, then resolve into track and ski axes.
      const forwardX = sin(rider.yaw + yawStep),
        forwardZ = cos(rider.yaw + yawStep)
      const slope = gradient(rider.x, rider.z)
      const slopeScale = 1 / (1 + slope.x * slope.x + slope.z * slope.z)
      const slopeGravity = gravity * slopeScale
      const along =
        forwardX * vx + forwardZ * vz - slopeGravity * (forwardX * slope.x + forwardZ * slope.z) * dt
      let sideways =
        forwardZ * vx - forwardX * vz - slopeGravity * (forwardZ * slope.x - forwardX * slope.z) * dt
      const contact = clamp(this.normalLoad, suspension.minLoad, suspension.maxLoad)
      const grip = surface.friction * gravity * contact * Math.sqrt(slopeScale)
      const drive = braking ? 0 : clamp(this.engineForce(along) / mass, -grip, grip)
      const idleDrag = abs(this.throttle) < machine.idleThreshold ? machine.idleDrag : 0
      const resistance = surface.resistance + idleDrag + speed * surface.drag
      const nextAlong = dissipate(
        along + drive * dt,
        (resistance + (braking ? grip * handling.brakeGrip : 0)) * dt,
      )

      sideways = this.dampSlide(sideways, { speed, grip, drive, braking, surface }, dt)
      this.driveAcceleration = smooth(
        this.driveAcceleration,
        (nextAlong - along) / dt,
        response.acceleration,
        dt,
      )
      vx = nextAlong * forwardX + sideways * forwardZ
      vz = nextAlong * forwardZ - sideways * forwardX
    }
    const drag = 1 / (1 + (machine.drag * speed * dt) / mass)
    const targetLean = clamp(
      this.yawRate * forward * handling.leanPerAcceleration,
      -handling.maxLean,
      handling.maxLean,
    )
    this.lean = smooth(this.lean, targetLean, response.lean, dt)
    this.vx = vx * drag
    this.vz = vz * drag
    return yawStep
  }

  // The spring can push up but cannot pull the machine down over a crest.
  suspend(x: number, z: number, yaw: number, oldGround: number, newGround: number, dt: number) {
    const offsetX = sin(yaw) * (suspension.wheelbase / 2),
      offsetZ = cos(yaw) * (suspension.wheelbase / 2)
    const front = ground(x + offsetX, z + offsetZ),
      rear = ground(x - offsetX, z - offsetZ)
    // Each end contributes one sample. Give the centre extra weight on crests.
    const supportHeight =
      (front + rear + suspension.centerWeight * newGround) / (2 + suspension.centerWeight)
    const priorHeight = this.travel + oldGround
    const height = priorHeight + this.vertical * dt - 0.5 * gravity * dt * dt
    this.vertical -= gravity * dt
    const supportVelocity =
      (supportHeight - oldGround - (this.previousGroundOffset ?? supportHeight - newGround)) / dt
    this.previousGroundOffset = supportHeight - newGround
    const gap = height - supportHeight
    const closing =
      clamp(supportVelocity, -suspension.maxGroundSpeed, suspension.maxGroundSpeed) - this.vertical
    const contact = gap < suspension.maxExtension
    const landing = this.airborne && contact ? max(0, closing) : 0
    this.airborne = !contact
    const spring = gravity - suspension.stiffness * gap + suspension.damping * closing
    const reaction = contact ? clamp(spring, 0, suspension.maxReaction) : 0
    this.normalLoad = smooth(this.normalLoad, reaction / gravity, suspension.loadResponse, dt)
    this.vertical += reaction * dt
    this.travel = height - newGround
    if (this.travel < -suspension.maxCompression) {
      this.travel = -suspension.maxCompression
      this.vertical = max(
        this.vertical,
        clamp(supportVelocity, -suspension.bottomOutSpeed, suspension.bottomOutSpeed),
      )
    }
    this.updatePitch(front, rear, dt)
    return landing
  }

  private updatePitch(front: number, rear: number, dt: number) {
    const grade = Math.atan2(rear - front, suspension.wheelbase)
    const targetPitch = this.airborne
      ? clamp(
          -Math.atan2(this.vertical, suspension.airbornePitchSpeed),
          suspension.minAirPitch,
          suspension.maxAirPitch,
        )
      : clamp(grade, -suspension.maxGroundPitch, suspension.maxGroundPitch)
    this.pitch = smooth(
      this.pitch,
      targetPitch - this.driveAcceleration * suspension.pitchPerAcceleration,
      this.airborne ? suspension.airbornePitchResponse : suspension.pitchResponse,
      dt,
    )
  }
}
