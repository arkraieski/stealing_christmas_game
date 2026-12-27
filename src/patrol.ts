import { type Save, type Point, clamp, cos, sin, dist, toward, ground, min, max, abs } from './valley'
import type { Agent, Body } from './world'

export const tiers = ['Clear', 'Alert', 'Pursuit', 'Manhunt', 'Backup', 'Emergency']
const range = [0, 40, 43, 48, 54, 61]
const response = [0, 45, 65, 86, 126, 165]
const pace = [0, 3.6, 5.8, 7.7, 9.5, 11.4]
// The first fatality starts an armed pursuit. Each subsequent tier requires
// more serious incidents. Scores only carry within the current wanted tier.
const severityNeeded = [0, 1, 5, 8, 12]
const searchRadius = (age: number) => min(22, 4 + age * 1.6)
function begin(x: number, z: number, peak: number, reason: string) {
  return { x, z, peak, time: 0, reason, severity: 0 }
}
type Blocked = (x: number, z: number, r: number, height: number) => boolean

// Clip the sight segment against both faces of each box. Testing only the
// point closest to the box centre misses long walls and door frames.
export function clearSight(a: Point, b: Point, targetY: number, walls: Body[], startHeight = 1.48) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    start = ground(a.x, a.z) + startHeight
  const dy = targetY - start
  const steps = Math.ceil(dist(a, b) / 2)
  for (let i = 1; i < steps; i++) {
    const q = i / steps
    if (ground(a.x + dx * q, a.z + dz * q) > start + dy * q) return false
  }
  for (const w of walls) {
    if (w.h <= min(start, targetY) || abs(w.x - a.x) > abs(dx) + w.w || abs(w.z - a.z) > abs(dz) + w.d)
      continue
    const x = (w.x - a.x) / (dx || 1e-9),
      z = (w.z - a.z) / (dz || 1e-9)
    const rx = w.w / abs(dx || 1e-9),
      rz = w.d / abs(dz || 1e-9)
    const enter = max(0, x - rx, z - rz),
      exit = min(1, x + rx, z + rz)
    if (enter <= exit && start + dy * (dy < 0 ? exit : enter) < w.h) return false
  }
  return true
}

export class Patrol {
  readonly watching = new Set<Agent>()
  private arrestTime = 0
  private arresting?: Agent
  private nextScan = 0
  private backup = 0
  private cleared = 0
  private rate = 1
  private officers: Agent[]
  constructor(
    private s: Save,
    people: Agent[],
    private walls: Body[],
    private blocked: Blocked,
  ) {
    this.officers = people.filter((a) => a.kind === 'Patrol')
  }
  gunshot() {
    // Alert a nearby patrol once. Sustained fire alone can't build levels.
    if (!this.s.heat) this.report('Shots fired', 0)
  }
  assault(killed: boolean, vehicle: boolean, officer: boolean) {
    const reason = vehicle
      ? killed
        ? 'Vehicular manslaughter'
        : 'Snowmobile impact'
      : officer
        ? killed
          ? 'Officer killed'
          : 'Officer assaulted'
        : killed
          ? 'Civilian killed'
          : 'Assault'
    // An officer casualty weighs more than one civilian casualty.
    // A witnessed incident carries more weight than a distant report.
    this.report(reason, killed ? (officer ? 5 : this.watching.size ? 3 : 2) : 0)
  }
  private report(reason: string, points: number) {
    const s = this.s
    if (!s.heat) this.backup = 1.75
    let tier = max(1, Math.ceil(s.heat))
    let severity = (s.search?.severity ?? 0) + points
    if (tier < 5 && severity >= severityNeeded[tier]) {
      tier++
      severity = 0
    }
    s.heat = tier
    s.search = { ...begin(s.x, s.z, tier, reason), severity: tier === 5 ? 0 : severity }
    if (s.job && tier >= 3) s.job.pristine = false
    this.cleared = 0
    this.nextScan = 0
  }
  clear() {
    this.s.heat = 0
    this.s.search = null
    this.watching.clear()
    this.arresting = undefined
    this.arrestTime = 0
    this.nextScan = this.backup = 0
    this.cleared = 0
  }
  get status() {
    const { heat, search } = this.s,
      tier = Math.ceil(heat)
    const spotted = !!tier && this.watching.size > 0
    const arrest = spotted ? this.arrestTime : 0
    const peak = search?.peak ?? heat
    const duration = 3 + peak * 3.5
    const elapsed = search?.time ?? 0
    return {
      tier,
      spotted,
      arrest,
      reason: search?.reason ?? '',
      cleared: this.cleared > 0,
      radius: searchRadius(elapsed),
      remaining: max(0, Math.ceil((duration - elapsed) / this.rate)),
      progress: clamp(elapsed / duration),
      hiding: this.rate > 1,
    }
  }
  private sees(a: Agent, tier: number, y: number, crouch: boolean) {
    const s = this.s,
      d = dist(s, a)
    const visibility =
      [1, 1, 0.86, 0.73, 0.58][s.weather] * (crouch ? 0.59 : s.mode === 'Drive' ? 1.18 : 1)
    if (d > max(8, range[tier] * (this.watching.has(a) ? max(0.9, visibility) : visibility)))
      return false
    const facing = cos(toward(a, s) - a.m.rotation.y)
    if (d > 6 && facing < (this.watching.has(a) ? -0.12 : 0.26)) return false
    return clearSight(a, s, y, this.walls)
  }
  // A distant unit arrives outside the view, near the reported incident.
  // Don't silently place a unit at the player's new hiding place.
  private dispatch(tier: number, scene: Point) {
    const s = this.s
    if (
      this.officers.filter((a) => a.m.isEnabled() && dist(a, scene) < 62).length >=
      [0, 0, 1, 2, 4, 6][tier]
    )
      return
    const offscreen = (p: Point) => cos(toward(s, p) - s.yaw) < -0.15
    const a = this.officers.find(
      (a) =>
        a.m.isEnabled() && dist(a, scene) > 94 && dist(s, a) > 95 && (offscreen(a) || dist(s, a) > 165),
    )
    if (!a) return
    for (let i = 0; i < 14; i++) {
      const angle = a.phase * 2.4 + i * 2.4
      const x = scene.x + sin(angle) * 42,
        z = scene.z + cos(angle) * 42
      const p = { x, z }
      if (
        !offscreen(p) ||
        dist(s, p) < 34 ||
        this.blocked(x, z, 1, ground(x, z)) ||
        this.officers.some((b) => dist(b, p) < 9)
      )
        continue
      a.x = x
      a.z = z
      a.fire = 1.4
      a.m.rotation.y = toward(a, scene)
      return
    }
  }
  update(dt: number, y: number, crouch: boolean, speed: number, grounded: boolean) {
    const s = this.s
    this.cleared = max(0, this.cleared - dt)
    if (!s.heat) {
      if (s.search || this.watching.size) this.clear()
      return
    }
    const tier = Math.ceil(s.heat)
    const scene = (s.search ??= begin(s.x, s.z, tier, 'Report received'))
    this.nextScan -= dt
    if (this.nextScan <= 0) {
      this.nextScan = 1 / 15
      for (const a of this.officers) {
        if (a.down <= 0 && a.m.isEnabled() && this.sees(a, tier, y, crouch)) this.watching.add(a)
        else this.watching.delete(a)
      }
    }
    // Only one officer can make an arrest. Require uninterrupted contact
    // and recheck cover at physics rate, even between visibility scans.
    const canReach = (a: Agent) =>
      this.watching.has(a) &&
      dist(s, a) <= 1.95 &&
      clearSight(a, s, ground(s.x, s.z) + 0.92, this.walls, 0.92)
    if (!grounded || speed > 2.8 || !this.arresting || !canReach(this.arresting)) {
      this.arrestTime = 0
      this.arresting = grounded && speed <= 2.8 ? this.officers.find(canReach) : undefined
    }
    if (this.arresting) {
      this.arrestTime += dt / 1.8
      if (this.arrestTime >= 1) return true
    }
    const seen = this.watching.size > 0
    if (seen) {
      scene.x = s.x
      scene.z = s.z
    }
    this.rate = !seen && crouch ? 1.65 : 1
    if (seen) {
      scene.time = 0
      scene.peak = tier
    } else {
      scene.time += dt * this.rate
      s.heat = max(0, Math.ceil(scene.peak - max(0, scene.time - 3) / 3.5))
      if (s.heat < tier) scene.severity = 0
      if (!s.heat) {
        this.clear()
        this.cleared = 2.1
        return
      }
    }
    if (s.heat >= 2 && (this.backup -= dt) <= 0) {
      this.backup = tier >= 4 ? 1.6 : 3.2
      this.dispatch(tier, scene)
    }
  }
  private detours = new WeakMap<Agent, number>()
  walk(a: Agent, ang: number, step: number) {
    const y = ground(a.x, a.z)
    const move = (heading: number) => {
      const x = a.x + sin(heading) * step,
        z = a.z + cos(heading) * step
      if (this.blocked(x, z, 0.3, y)) return false
      a.x = x
      a.z = z
      return true
    }
    if (move(ang)) {
      this.detours.delete(a)
      return
    }
    // Keep sliding along the same face even when the goal is on the
    // opposite side of a long wall. Otherwise the unit can oscillate.
    const prior = this.detours.get(a)
    if (prior !== undefined && move(prior)) return
    const quarter = Math.PI / 2,
      axis = Math.round(ang / quarter) * quarter
    const sign = abs(ang - axis) < 0.16 ? (a.phase % 2 ? 1 : -1) : Math.sign(ang - axis)
    for (const heading of [axis, axis + sign * quarter, axis - sign * quarter]) {
      if (move(heading)) {
        this.detours.set(a, heading)
        return
      }
    }
  }
  order(a: Agent, vx: number, vz: number) {
    const s = this.s,
      scene = s.search,
      tier = Math.ceil(s.heat)
    if (!scene || !tier || dist(a, scene) > response[tier]) return
    const i = a.phase,
      watch = this.watching.has(a),
      d = dist(a, scene)
    let x = scene.x,
      z = scene.z,
      v = pace[tier]
    if (this.watching.size) {
      if (tier >= 4 && d > 11 && (i % 3 !== 0 || tier === 5)) {
        const lead = tier === 5 ? 1.05 : 0.69
        const flank = (i % 2 ? 1 : -1) * min(6, d * 0.22)
        const direction = Math.atan2(vx, vz)
        x += vx * lead + cos(direction) * flank
        z += vz * lead - sin(direction) * flank
      }
      if (watch && d < 1.25) v = 0
    } else if (tier > 1 && d < searchRadius(scene.time) + 5) {
      // Fan out into separate sectors as the report gets older.
      const angle = i * 2.4 + scene.time * (i % 2 ? 0.58 : -0.58)
      const radius = searchRadius(scene.time) * (0.38 + 0.28 * (i % 3))
      x += sin(angle) * radius
      z += cos(angle) * radius
      v = min(v, 5.5)
    }
    return {
      target: { x, z },
      speed: v,
      reaching: this.arresting === a,
      attack: watch && tier >= 2 && d < 30 && !this.arresting,
    }
  }
}
