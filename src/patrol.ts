import { type Save, type Point, clamp, cos, sin, dist, toward, ground, min, max, abs } from './valley'
import type { Agent, Wall } from './world'
import { PatrolSled, patrolSledLimit } from './patrolSled'

// Indexed by the number of canes in the save. Distances in metres, speed in m/s.
// A single row defines the response and escalation threshold at each level.
const levels = [
  { name: 'Clear', sight: 0, response: 0, speed: 0, units: 0, threshold: 0 },
  { name: 'Alert', sight: 40, response: 45, speed: 3.6, units: 1, threshold: 1 },
  { name: 'Pursuit', sight: 43, response: 65, speed: 5.8, units: 1, threshold: 5 },
  { name: 'Manhunt', sight: 48, response: 86, speed: 7.7, units: 2, threshold: 8 },
  { name: 'Backup', sight: 54, response: 126, speed: 9.5, units: 4, threshold: 12 },
  { name: 'Emergency', sight: 61, response: 165, speed: 11.4, units: 6, threshold: Infinity },
]
export const tiers = levels.map((level) => level.name)
export const maxHeat = levels.length - 1
export const manhuntTier = 3
const alertTier = 1,
  armedTier = 2,
  backupTier = 4
const severityPoints = { officer: 5, witnessed: 3, reported: 2 }
const vision = {
  parallelRayEpsilon: 1e-9,
  eyeHeight: 1.48,
  sampleMeters: 2,
  scanSeconds: 1 / 15,
  weather: [1, 1, 0.86, 0.73, 0.58],
  crouch: 0.59,
  vehicle: 1.18,
  trackingMinimum: 0.9,
  minRange: 8,
  peripheralRange: 6,
  civilianRange: 26,
  acquireCosine: 0.26,
  trackCosine: -0.12,
}
const arrest = { reach: 1.95, handHeight: 0.92, maxSpeed: 2.8, duration: 1.8 }
const searchRules = {
  secondsPerCane: 15,
  hidingRate: 1.5,
  clearNoticeSeconds: 2.1,
  initialRadius: 4,
  maxRadius: 22,
  expansionRate: 1.6,
  approachMargin: 5,
  sectorAngle: 2.4,
  rotationRate: 0.58,
  innerFraction: 0.38,
  ringSpacing: 0.28,
  rings: 3,
  maxSpeed: 5.5,
}
const backup = {
  firstDelay: 1.75,
  normalDelay: 3.2,
  urgentDelay: 1.6,
  nearbyRadius: 62,
  offscreenCosine: -0.15,
  minSceneDistance: 94,
  minPlayerDistance: 95,
  unseenDistance: 165,
  attempts: 14,
  angleStep: 2.4,
  obstacleClearance: 1,
  spawnRadius: 42,
  approachStep: 1.5,
  minimumApproach: 9,
  playerClearance: 34,
  unitClearance: 9,
  fireDelay: 1.4,
}
const pursuit = {
  officerRadius: 0.3,
  headOnTolerance: 0.16,
  stopDistance: 1.25,
  fireRange: 30,
  directRouteInterval: 3,
  flankDistance: 11,
  maxFlank: 6,
  flankRatio: 0.22,
  leadSeconds: 0.69,
  emergencyLeadSeconds: 1.05,
}
const searchRadius = (age: number) =>
  min(searchRules.maxRadius, searchRules.initialRadius + age * searchRules.expansionRate)

const escapeDuration = (tier: number) => tier * searchRules.secondsPerCane

function begin(x: number, z: number, reason: string) {
  return { x, z, time: 0, reason, severity: 0 }
}
type Blocked = (x: number, z: number, radius: number, height: number) => boolean

// Clip the segment against both faces of each wall. Testing only the closest
// point to the centre misses long walls and door frames.
export function clearSight(
  origin: Point,
  target: Point,
  targetY: number,
  walls: Wall[],
  startHeight = vision.eyeHeight,
) {
  const dx = target.x - origin.x,
    dz = target.z - origin.z
  const startY = ground(origin.x, origin.z) + startHeight
  const dy = targetY - startY
  const steps = Math.ceil(dist(origin, target) / vision.sampleMeters)
  for (let sample = 1; sample < steps; sample++) {
    const fraction = sample / steps
    if (ground(origin.x + dx * fraction, origin.z + dz * fraction) > startY + dy * fraction) return false
  }
  // Keep axis-parallel rays finite in the slab intersection below.
  const divisorX = dx || vision.parallelRayEpsilon,
    divisorZ = dz || vision.parallelRayEpsilon
  for (const wall of walls) {
    const offsetX = wall.x - origin.x,
      offsetZ = wall.z - origin.z
    if (
      wall.topY <= min(startY, targetY) ||
      abs(offsetX) > abs(dx) + wall.halfWidth ||
      abs(offsetZ) > abs(dz) + wall.halfDepth
    )
      continue
    const centerX = offsetX / divisorX,
      centerZ = offsetZ / divisorZ
    const radiusX = wall.halfWidth / abs(divisorX),
      radiusZ = wall.halfDepth / abs(divisorZ)
    const enter = max(0, centerX - radiusX, centerZ - radiusZ),
      exit = min(1, centerX + radiusX, centerZ + radiusZ)
    if (enter <= exit && startY + dy * (dy < 0 ? exit : enter) < wall.topY) return false
  }
  return true
}

export class Patrol {
  readonly sleds: PatrolSled[] = []
  private readonly observers = new Set<Agent>()

  private arrestProgress = 0
  private arresting?: Agent
  private scanIn = 0
  private dispatchIn = 0
  private clearNotice = 0
  private escapeRate = 1
  private readonly officers: Agent[]
  private readonly detours = new WeakMap<Agent, number>()

  constructor(
    private readonly state: Save,
    private readonly people: Agent[],
    private readonly walls: Wall[],
    private readonly blocked: Blocked,
    private readonly indoors: (point: Point) => boolean = () => false,
  ) {
    this.officers = people.filter((person) => person.kind === 'Patrol')
  }

  get watching(): ReadonlySet<Agent> {
    return this.observers
  }

  removeObserver(officer: Agent) {
    this.observers.delete(officer)
    this.assignedSled(officer)?.abandon(this.blocked)
  }

  private assignedSled(officer: Agent) {
    return this.sleds.find((sled) => sled.assigned === officer)
  }

  mountOf(officer: Agent) {
    if (!this.sleds.length || officer.kind !== 'Patrol') return
    return this.sleds.find((sled) => sled.rider === officer)
  }

  witnessed(targetY: number, crouch: boolean) {
    const tier = max(alertTier, this.state.heat)
    return this.people.some((agent) => {
      if (agent.down > 0 || !agent.mesh.isEnabled()) return false
      return agent.kind === 'Patrol'
        ? this.sees(agent, tier, targetY, crouch)
        : this.inView(agent, vision.civilianRange, targetY, crouch)
    })
  }

  incident(reason: string, minimumTier = alertTier) {
    this.report(reason, 0, minimumTier)
  }

  gunshot() {
    if (!this.state.heat) this.report('Shots fired', 0)
  }
  assault(killed: boolean, vehicle: boolean, officer: boolean) {
    let reason: string
    if (vehicle) reason = killed ? 'Vehicular manslaughter' : 'Snowmobile impact'
    else if (officer) reason = killed ? 'Officer killed' : 'Officer assaulted'
    else reason = killed ? 'Civilian killed' : 'Assault'
    const points = officer
      ? severityPoints.officer
      : this.observers.size
        ? severityPoints.witnessed
        : severityPoints.reported
    this.report(reason, killed ? points : 0)
  }

  private report(reason: string, points: number, minimumTier = alertTier) {
    const state = this.state
    if (!state.heat) this.dispatchIn = backup.firstDelay
    let tier = max(alertTier, Math.ceil(state.heat))
    let severity = (state.search?.severity ?? 0) + points
    if (tier < maxHeat && severity >= levels[tier].threshold) {
      tier++
      severity = 0
    }
    if (tier < minimumTier) {
      tier = minimumTier
      severity = 0
    }
    if (tier === maxHeat && state.heat < maxHeat) this.dispatchIn = 0
    state.heat = tier
    state.search = {
      ...begin(state.x, state.z, reason),
      severity: tier === maxHeat ? 0 : severity,
    }
    if (state.job && tier >= manhuntTier) state.job.pristine = false
    this.clearNotice = 0
    this.escapeRate = 1
    this.scanIn = 0
  }

  clear() {
    this.clearSleds()
    this.state.heat = 0
    this.state.search = null
    this.observers.clear()
    this.arresting = undefined
    this.arrestProgress = 0
    this.escapeRate = 1
    this.scanIn = this.dispatchIn = 0
    this.clearNotice = 0
  }

  private clearSleds() {
    for (const sled of this.sleds) sled.abandon(this.blocked)
    this.sleds.length = 0
  }

  get status() {
    const { heat, search } = this.state
    const tier = Math.ceil(heat)
    const spotted = !!tier && this.observers.size > 0
    const duration = escapeDuration(tier)
    const elapsed = search?.time ?? 0
    return {
      tier,
      spotted,
      arrest: spotted ? this.arrestProgress : 0,
      reason: search?.reason ?? '',
      cleared: this.clearNotice > 0,
      radius: searchRadius(elapsed),
      remaining: max(0, Math.ceil((duration - elapsed) / this.escapeRate)),
      progress: duration ? clamp(elapsed / duration) : 0,
      hiding: this.escapeRate > 1,
    }
  }

  private sees(officer: Agent, tier: number, targetY: number, crouch: boolean) {
    return this.inView(officer, levels[tier].sight, targetY, crouch)
  }

  inView(observer: Agent, sight: number, targetY: number, crouch: boolean) {
    const player = this.state
    const distance = dist(player, observer)
    const visibility =
      vision.weather[player.weather] *
      (crouch ? vision.crouch : player.mode === 'Drive' ? vision.vehicle : 1)
    const tracking = this.observers.has(observer)
    const range = sight * (tracking ? max(vision.trackingMinimum, visibility) : visibility)
    if (distance > max(vision.minRange, range)) return false
    const facing = cos(toward(observer, player) - observer.mesh.rotation.y)
    if (
      distance > vision.peripheralRange &&
      facing < (tracking ? vision.trackCosine : vision.acquireCosine)
    )
      return false
    const height = vision.eyeHeight + (this.mountOf(observer)?.eyeOffset ?? 0)
    return clearSight(observer, player, targetY, this.walls, height)
  }

  // Prefer clear approaches over spawning a rider directly behind a tree or wall.
  private approachLength(from: Point, scene: Point, limit = backup.spawnRadius) {
    const heading = toward(from, scene)
    for (let distance = backup.approachStep; distance < limit; distance += backup.approachStep) {
      const x = from.x + sin(heading) * distance
      const z = from.z + cos(heading) * distance
      if (this.blocked(x, z, backup.obstacleClearance, ground(x, z))) return distance
    }
    return limit
  }

  // Move a distant unit near the reported incident, never to the player's hiding place.
  private dispatch(tier: number, scene: Point) {
    const player = this.state
    const nearby = this.officers.filter(
      (unit) =>
        unit.mesh.isEnabled() && dist(unit, scene) < min(backup.nearbyRadius, levels[tier].response),
    )
    const mounted = tier === maxHeat && this.sleds.length < patrolSledLimit
    if (!mounted && nearby.length >= levels[tier].units) return
    const offscreen = (point: Point) => cos(toward(player, point) - player.yaw) < backup.offscreenCosine
    const officer = this.officers.find(
      (unit) =>
        unit.mesh.isEnabled() &&
        !this.assignedSled(unit) &&
        dist(unit, scene) > backup.minSceneDistance &&
        dist(player, unit) > backup.minPlayerDistance &&
        (offscreen(unit) ||
          dist(player, unit) > backup.unseenDistance ||
          (mounted && !clearSight(player, unit, ground(unit.x, unit.z) + vision.eyeHeight, this.walls))),
    )
    if (!officer) {
      // In a crowded district all available officers may already be nearby.
      if (mounted) {
        const reserve = this.officers.find(
          (unit) =>
            unit.mesh.isEnabled() &&
            dist(unit, scene) < levels[tier].response &&
            !this.assignedSled(unit) &&
            offscreen(unit) &&
            dist(unit, player) > backup.playerClearance &&
            !this.indoors(unit) &&
            !this.blocked(unit.x, unit.z, backup.obstacleClearance, ground(unit.x, unit.z)),
        )
        if (reserve) this.sleds.push(new PatrolSled(reserve, scene))
      }
      return
    }
    let spawn: Point | undefined
    let bestApproach = backup.minimumApproach
    for (let attempt = 0; attempt < backup.attempts; attempt++) {
      const angle = officer.phase * backup.angleStep + attempt * backup.angleStep
      const x = scene.x + sin(angle) * backup.spawnRadius,
        z = scene.z + cos(angle) * backup.spawnRadius
      const candidate = { x, z }
      if (
        !offscreen(candidate) ||
        (mounted &&
          (this.indoors(candidate) ||
            player.cars.some((ride) => dist(ride, candidate) < backup.unitClearance))) ||
        dist(player, candidate) < backup.playerClearance ||
        this.blocked(x, z, backup.obstacleClearance, ground(x, z)) ||
        this.officers.some((unit) => dist(unit, candidate) < backup.unitClearance)
      )
        continue
      const approach = mounted ? this.approachLength(candidate, scene) : backup.spawnRadius
      if (approach < bestApproach) continue
      spawn = candidate
      bestApproach = approach
      if (approach === backup.spawnRadius) break
    }
    if (!spawn) return
    officer.x = spawn.x
    officer.z = spawn.z
    officer.fire = backup.fireDelay
    officer.mesh.rotation.y = toward(officer, scene)
    if (mounted) this.sleds.push(new PatrolSled(officer, scene))
  }

  private scan(dt: number, tier: number, targetY: number, crouch: boolean) {
    this.scanIn -= dt
    if (this.scanIn > 0) return
    this.scanIn = vision.scanSeconds
    for (const officer of this.officers) {
      if (officer.down <= 0 && officer.mesh.isEnabled() && this.sees(officer, tier, targetY, crouch))
        this.observers.add(officer)
      else this.observers.delete(officer)
    }
  }

  // Require uninterrupted contact by the same officer. Check cover on every
  // physics tick since even a short break between visibility scans counts.
  private attemptArrest(dt: number, speed: number, grounded: boolean) {
    const player = this.state
    const canReach = (officer: Agent) =>
      this.observers.has(officer) &&
      !this.mountOf(officer) &&
      dist(player, officer) <= arrest.reach &&
      clearSight(
        officer,
        player,
        ground(player.x, player.z) + arrest.handHeight,
        this.walls,
        arrest.handHeight,
      )
    const eligible = grounded && speed <= arrest.maxSpeed
    if (!eligible || !this.arresting || !canReach(this.arresting)) {
      this.arrestProgress = 0
      this.arresting = eligible ? this.officers.find(canReach) : undefined
    }
    if (this.arresting) this.arrestProgress += dt / arrest.duration
    return this.arrestProgress >= 1
  }

  update(dt: number, targetY: number, crouch: boolean, speed: number, grounded: boolean) {
    const state = this.state
    if (this.sleds.length && state.heat < maxHeat) this.clearSleds()
    this.clearNotice = max(0, this.clearNotice - dt)
    if (!state.heat) {
      if (state.search || this.observers.size) this.clear()
      return
    }
    const tier = Math.ceil(state.heat)
    const scene = (state.search ??= begin(state.x, state.z, 'Report received'))
    this.scan(dt, tier, targetY, crouch)
    if (this.attemptArrest(dt, speed, grounded)) return true

    const seen = this.observers.size > 0
    this.escapeRate = !seen && crouch ? searchRules.hidingRate : 1
    if (seen) {
      scene.x = state.x
      scene.z = state.z
      scene.time = 0
    } else {
      scene.time += dt * this.escapeRate
      // Keep both pursuit strength and accumulated severity until a complete escape.
      if (scene.time >= escapeDuration(tier)) {
        this.clear()
        this.clearNotice = searchRules.clearNoticeSeconds
        return
      }
    }
    if (this.sleds.length) this.updateSleds(scene, seen, speed, dt)
    if ((this.dispatchIn -= dt) <= 0) {
      this.dispatchIn = tier >= backupTier ? backup.urgentDelay : backup.normalDelay
      this.dispatch(tier, scene)
    }
  }

  // Check for a return before retiring distant vehicles. A fast player can
  // pass the retirement distance while an officer is still running back.
  private updateSleds(scene: Point, seen: boolean, speed: number, dt: number) {
    const outpaced = seen && speed > levels[maxHeat].speed
    for (let index = this.sleds.length - 1; index >= 0; index--) {
      const sled = this.sleds[index]
      const officer = sled.assigned
      if (officer && !officer.mesh.isEnabled()) sled.abandon(this.blocked)
      else if (officer && !sled.rider) {
        sled.updateReturn(
          scene,
          seen,
          outpaced,
          dt,
          () =>
            !this.indoors(scene) &&
            this.approachLength(sled, scene, backup.minimumApproach) >= backup.minimumApproach &&
            clearSight(
              officer,
              sled,
              ground(sled.x, sled.z) + arrest.handHeight,
              this.walls,
              arrest.handHeight,
            ),
        )
      }
      if (sled.shouldRetire(this.state)) this.sleds.splice(index, 1)
    }
  }

  walk(officer: Agent, angle: number, step: number) {
    const height = ground(officer.x, officer.z)
    const move = (heading: number) => {
      const x = officer.x + sin(heading) * step,
        z = officer.z + cos(heading) * step
      if (this.blocked(x, z, pursuit.officerRadius, height)) return false
      officer.x = x
      officer.z = z
      return true
    }
    if (move(angle)) {
      this.detours.delete(officer)
      return
    }
    // Keep sliding along the same wall face to avoid oscillation.
    const prior = this.detours.get(officer)
    if (prior !== undefined && move(prior)) return
    const quarterTurn = Math.PI / 2
    const axis = Math.round(angle / quarterTurn) * quarterTurn
    const turn =
      abs(angle - axis) < pursuit.headOnTolerance
        ? officer.phase % 2
          ? 1
          : -1
        : Math.sign(angle - axis)
    for (const heading of [axis, axis + turn * quarterTurn, axis - turn * quarterTurn]) {
      if (move(heading)) {
        this.detours.set(officer, heading)
        return
      }
    }
  }

  private pursuitTarget(
    scene: Point,
    phase: number,
    tier: number,
    distance: number,
    vx: number,
    vz: number,
  ) {
    let { x, z } = scene
    // Keep a direct pursuer in each group until emergency level.
    const direct = phase % pursuit.directRouteInterval === 0 && tier !== maxHeat
    if (tier < backupTier || distance <= pursuit.flankDistance || direct) return { x, z }

    const lead = tier === maxHeat ? pursuit.emergencyLeadSeconds : pursuit.leadSeconds
    const flank = (phase % 2 ? 1 : -1) * min(pursuit.maxFlank, distance * pursuit.flankRatio)
    const direction = Math.atan2(vx, vz)
    x += vx * lead + cos(direction) * flank
    z += vz * lead - sin(direction) * flank
    return { x, z }
  }

  private searchTarget(scene: Point, phase: number, age: number, searchExtent: number) {
    const rotation = phase % 2 ? searchRules.rotationRate : -searchRules.rotationRate
    const angle = phase * searchRules.sectorAngle + age * rotation
    const ring = phase % searchRules.rings
    const radius = searchExtent * (searchRules.innerFraction + searchRules.ringSpacing * ring)
    return { x: scene.x + sin(angle) * radius, z: scene.z + cos(angle) * radius }
  }

  order(officer: Agent, vx: number, vz: number) {
    const { search: scene, heat } = this.state
    const tier = Math.ceil(heat)
    if (!scene || !tier) return
    const sled = this.assignedSled(officer)
    if (sled?.returning)
      return { target: sled, speed: levels[tier].speed, reaching: false, attack: false }
    const distance = dist(officer, scene)
    if (distance > levels[tier].response) return

    const watching = this.observers.has(officer)
    let speed = levels[tier].speed
    let target: Point
    if (this.observers.size) {
      target = this.pursuitTarget(scene, officer.phase, tier, distance, vx, vz)
      if (watching && distance < pursuit.stopDistance) speed = 0
    } else {
      const extent = searchRadius(scene.time)
      if (tier > alertTier && distance < extent + searchRules.approachMargin) {
        target = this.searchTarget(scene, officer.phase, scene.time, extent)
        speed = min(speed, searchRules.maxSpeed)
      } else target = { x: scene.x, z: scene.z }
    }
    return {
      target,
      speed,
      reaching: this.arresting === officer,
      attack: watching && tier >= armedTier && distance < pursuit.fireRange && !this.arresting,
    }
  }
}
