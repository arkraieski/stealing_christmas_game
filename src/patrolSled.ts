import { Snowmobile } from './snowmobile'
import { abs, clamp, cos, dist, ground, min, sin, toward, wrap, type Point } from './valley'
import type { Agent } from './world'

export const patrolSledLimit = 2
export const patrolSeatHeight = 0.52
const pursuit = {
  cruiseSpeed: 28,
  cornerSpeed: 7,
  steeringAngle: 0.68,
  brakingAcceleration: 7,
  stopDistance: 4,
  dismountDistance: 10,
  dismountSpeed: 6,
  dismountOffset: 1.25,
  returnDistance: 22,
  cancelReturnDistance: 14,
  maxWalkBack: 32,
  walkBackSeconds: 4,
  boardingDistance: 1.35,
  blockedSeconds: 0.8,
  stalledSpeed: 1,
  retirementDistance: 45,
  throttleRange: 6,
  officerRadius: 0.3,
}

type Blocked = (x: number, z: number, radius: number, height: number) => boolean
type Move = (sled: PatrolSled, motion: Snowmobile, height: number, dt: number) => number

// A temporary pursuit vehicle. Its officer remains the same agent for sight,
// damage, respawning and the radar. It never occupies a player garage slot.
export class PatrolSled {
  readonly motion = new Snowmobile()
  x: number
  z: number
  yaw: number
  private assignee?: Agent
  private seated = false
  private walkBackTime = 0
  private stalledSeconds = 0

  constructor(officer: Agent, target: Point) {
    this.x = officer.x
    this.z = officer.z
    this.yaw = toward(officer, target)
    this.assignee = officer
    this.mount()
  }

  get assigned() {
    return this.assignee
  }

  get rider() {
    return this.seated ? this.assignee : undefined
  }

  private mount() {
    const officer = this.assigned
    if (!officer) return
    this.seated = true
    this.walkBackTime = 0
    this.stalledSeconds = 0
    // The seated model replaces the walking pose while riding.
    officer.mesh.isVisible = false
    for (const arm of officer.arms ?? []) arm.isVisible = false
    this.syncRider()
  }

  private syncRider() {
    const officer = this.rider
    if (!officer) return
    officer.x = this.x
    officer.z = this.z
    officer.mesh.rotation.y = this.yaw
    officer.mesh.position.set(this.x, ground(this.x, this.z) + this.eyeOffset, this.z)
  }

  get eyeOffset() {
    return patrolSeatHeight + this.motion.travel
  }

  shouldRetire(player: Point) {
    return !this.rider && !this.returning && dist(this, player) > pursuit.retirementDistance
  }

  get returning() {
    return this.walkBackTime > 0
  }

  abandon(blocked: Blocked) {
    this.dismount(blocked)
    this.assignee = undefined
    this.walkBackTime = 0
  }

  // Use the patrol's last report. Keep a gap between starting and cancelling
  // the return so the officer won't turn back and forth near the threshold.
  updateReturn(
    scene: Point,
    spotted: boolean,
    outpaced: boolean,
    dt: number,
    routeClear: () => boolean,
  ) {
    const officer = this.assigned
    if (!officer || this.rider) return
    const gap = dist(officer, scene)
    const walkBack = dist(officer, this)
    if (
      (!outpaced && gap < pursuit.cancelReturnDistance) ||
      dist(this, scene) < pursuit.cancelReturnDistance ||
      walkBack > pursuit.maxWalkBack
    ) {
      this.walkBackTime = 0
      return
    }
    if (!this.returning && (!spotted || (!outpaced && gap < pursuit.returnDistance))) return
    if (this.motion.airborne || this.motion.speed > pursuit.stalledSpeed || !routeClear()) {
      this.walkBackTime = 0
      return
    }
    this.walkBackTime += dt
    if (walkBack <= pursuit.boardingDistance) this.mount()
    else if (this.walkBackTime >= pursuit.walkBackSeconds) {
      // Don't strand an officer trying to retrieve an unreachable vehicle.
      this.assignee = undefined
      this.walkBackTime = 0
    }
  }

  dismount(blocked: Blocked) {
    const officer = this.rider
    if (!officer) return
    this.seated = false
    officer.mesh.isVisible = true
    for (const arm of officer.arms ?? []) arm.isVisible = true
    if (officer.down > 0) return
    for (const side of [1, -1]) {
      const x = this.x + side * cos(this.yaw) * pursuit.dismountOffset
      const z = this.z - side * sin(this.yaw) * pursuit.dismountOffset
      if (blocked(x, z, pursuit.officerRadius, ground(x, z))) continue
      officer.x = x
      officer.z = z
      break
    }
    officer.mesh.position.set(officer.x, ground(officer.x, officer.z), officer.z)
  }

  step(target: Point | undefined, storm: boolean, dt: number, move: Move, blocked: Blocked) {
    const motor = this.motion
    if (!this.rider && motor.settled) return 0
    const distance = target ? dist(this, target) : 0
    const turn = target ? wrap(toward(this, target) - this.yaw) : 0
    const steer = clamp(turn / pursuit.steeringAngle, -1, 1)
    // Leave room for the rider to get off. Tight turns need a slower approach.
    const stoppingSpeed = Math.sqrt(
      2 * pursuit.brakingAcceleration * Math.max(0, distance - pursuit.stopDistance),
    )
    const turnSpeed = pursuit.cruiseSpeed - abs(steer) * (pursuit.cruiseSpeed - pursuit.cornerSpeed)
    const desiredSpeed = min(stoppingSpeed, turnSpeed)
    const priorGround = ground(this.x, this.z)
    this.yaw += motor.drive(
      {
        x: this.x,
        z: this.z,
        yaw: this.yaw,
        cargo: 0,
        storm,
        steer,
        throttle: clamp((desiredSpeed - motor.speed) / pursuit.throttleRange),
        brake: !target || motor.speed > desiredSpeed,
      },
      dt,
    )
    const impact = move(this, motor, priorGround + (motor.airborne ? motor.travel : 0), dt)
    const landing = motor.suspend(this.x, this.z, this.yaw, priorGround, ground(this.x, this.z), dt)
    this.syncRider()
    this.stalledSeconds = motor.speed < pursuit.stalledSpeed ? this.stalledSeconds + dt : 0
    if (
      !motor.airborne &&
      (impact ||
        this.stalledSeconds >= pursuit.blockedSeconds ||
        (distance < pursuit.dismountDistance && motor.speed <= pursuit.dismountSpeed))
    )
      this.dismount(blocked)
    return landing
  }
}
