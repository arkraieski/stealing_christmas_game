import { type Save, guns, clamp } from './valley'

// The selected slot is authoritative for saves and input. Keep drawing the
// old model until it passes below the screen, even on a rapid direction change.
export class Weapons {
  shown: number
  dip = 0
  preview = 0
  locked = -1
  reload = 0
  queuedReload = false
  pendingShot = false
  private lastScroll = -Infinity
  private wheelTravel = 0
  private swipe = 0
  private readyAt = guns.map(() => 0)
  constructor(private s: Save) {
    this.shown = s.weapon
  }
  get swapping() {
    return this.shown !== this.s.weapon || this.dip > 0
  }
  get cooling() {
    return (this.readyAt[this.s.weapon] ?? 0) - this.s.elapsed
  }
  fired() {
    const i = this.s.weapon
    this.readyAt[i] = this.s.elapsed + guns[i].cool
  }
  reset(slot: number) {
    this.s.weapon = this.shown = slot
    this.dip = this.reload = this.preview = 0
    this.queuedReload = this.pendingShot = false
    this.locked = -1
    this.swipe = this.wheelTravel = 0
  }
  select(slot: number) {
    const s = this.s
    if (slot < -1 || slot >= guns.length || s.mode === 'Drive' || s.mode === 'Lift') return
    this.preview = 1.48
    this.locked = -1
    if (slot >= 0 && !s.owned.includes(slot)) {
      this.locked = slot
      return
    }
    if (s.weapon === slot) return
    if (slot >= 0) {
      s.lastWeapon = slot
      if (this.shown < 0) {
        // Empty hands have no outgoing weapon to lower.
        this.shown = slot
        this.dip = 1
      }
    }
    this.queuedReload = this.pendingShot = false
    this.reload = 0
    s.weapon = slot
  }
  wheel(delta: number, time: number) {
    const s = this.s,
      dir = Math.sign(delta)
    if (!delta || s.mode === 'Drive' || s.mode === 'Lift') return
    // A trackpad swipe often emits dozens of decaying deltas. Once a
    // fine scroll crosses the threshold, ignore inertia until it rests
    // or reverses. Keep full wheel detents independent.
    const gap = time - this.lastScroll
    this.lastScroll = time
    if (gap > 110 || this.swipe * dir < 0 || this.wheelTravel * dir < 0)
      this.swipe = this.wheelTravel = 0
    if (this.swipe) return
    if (this.wheelTravel || Math.abs(delta) < 80) {
      this.wheelTravel += delta
      if (Math.abs(this.wheelTravel) < 30) return
      this.swipe = dir
      this.wheelTravel = 0
    }
    let n = s.weapon < 0 && dir < 0 ? 0 : s.weapon
    for (let i = 0; i < guns.length; i++) {
      n = (n + dir + guns.length) % guns.length
      if (s.owned.includes(n)) {
        this.select(n)
        return
      }
    }
  }
  get missingRounds() {
    return this.s.owned.reduce(
      (total, i) => total + guns[i].clip * 6 - this.s.ammo[i] - this.s.reserve[i],
      0,
    )
  }
  resupply() {
    const added = this.missingRounds
    for (const i of this.s.owned) {
      this.s.ammo[i] = guns[i].clip
      this.s.reserve[i] = guns[i].clip * 5
    }
    this.reload = 0
    this.queuedReload = this.pendingShot = false
    return added
  }
  refill() {
    const s = this.s,
      i = s.weapon
    if (i < 0 || !s.reserve[i] || s.ammo[i] >= guns[i].clip || this.reload > 0) return
    this.pendingShot = false
    if (this.swapping) this.queuedReload = true
    else this.reload = 1.23
  }
  step(dt: number) {
    const s = this.s,
      i = s.weapon
    this.preview = Math.max(0, this.preview - dt)
    if (this.shown !== i) {
      this.dip = clamp(this.dip + dt / 0.092)
      if (this.dip === 1) this.shown = i
    } else this.dip = clamp(this.dip - dt / 0.128)
    if (this.swapping || i < 0) return
    if (this.queuedReload) {
      this.queuedReload = false
      this.refill()
    }
    if (this.reload > 0 && (this.reload = Math.max(0, this.reload - dt)) === 0) {
      const rounds = Math.min(guns[i].clip - s.ammo[i], s.reserve[i])
      s.ammo[i] += rounds
      s.reserve[i] -= rounds
    }
  }
}
