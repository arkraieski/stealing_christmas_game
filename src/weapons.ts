import { type Save, guns, clamp, reserveMagazines, holstered } from './valley'
import { carryingTree } from './treeHeist'

const previewSeconds = 1.48
const lowerSeconds = 0.092
const drawSeconds = 0.128
const reloadSeconds = 1.23
export const wheelStepPixels = 100
const scroll = { idleMs: 110, swipePixels: 30, fallbackRepeatMs: 350 }

// The save tracks the selected slot. The outgoing model stays visible until
// fully lowered, even if another selection arrives partway through the switch.
export class Weapons {
  shown: number
  dip = 0
  preview = 0
  locked = holstered
  reload = 0
  private queuedReload = false
  pendingShot = false
  aiming = false
  private lastScrollMs = -Infinity
  private nextSwipeMs = 0
  private wheelTravel = 0
  private swipeDirection = 0
  private readonly readyAt = guns.map(() => 0)

  constructor(private readonly state: Save) {
    this.shown = state.weapon
  }

  private get canSwitch() {
    return this.state.mode !== 'Drive' && this.state.mode !== 'Lift' && !carryingTree(this.state.job)
  }

  get swapping() {
    return this.shown !== this.state.weapon || this.dip > 0
  }

  get cooling() {
    return (this.readyAt[this.state.weapon] ?? 0) - this.state.elapsed
  }

  aimButton(down: boolean) {
    if (this.state.settings.aimMode === 'toggle') {
      if (down) this.aiming = !this.aiming
    } else this.aiming = down
  }

  fired() {
    const { weapon, elapsed } = this.state
    this.readyAt[weapon] = elapsed + guns[weapon].cool
  }

  private cancelActions() {
    this.reload = 0
    this.queuedReload = false
    this.pendingShot = false
  }

  reset(slot: number) {
    this.aiming = false
    this.state.weapon = this.shown = slot
    this.dip = this.preview = 0
    this.cancelActions()
    this.locked = holstered
    this.resetSwipe()
  }

  select(slot: number) {
    if (slot < holstered || slot >= guns.length || !this.canSwitch) return
    this.preview = previewSeconds
    this.locked = holstered
    if (slot >= 0 && !this.state.owned.includes(slot)) {
      this.locked = slot
      return
    }
    if (this.state.weapon === slot) return
    if (slot >= 0) {
      this.state.lastWeapon = slot
      if (this.shown < 0) {
        this.shown = slot
        this.dip = 1
      }
    }
    this.cancelActions()
    if (slot === holstered || this.state.settings.aimMode === 'toggle') this.aiming = false
    this.state.weapon = slot
  }

  private resetSwipe() {
    this.swipeDirection = 0
    this.wheelTravel = 0
  }

  wheel(deltaPixels: number, timeMs: number, momentum?: boolean) {
    if (momentum) {
      this.resetSwipe()
      return
    }
    if (!deltaPixels || !this.canSwitch) return
    const direction = Math.sign(deltaPixels)
    const gapMs = timeMs - this.lastScrollMs
    this.lastScrollMs = timeMs
    const reversed = this.swipeDirection * direction < 0 || this.wheelTravel * direction < 0
    if (gapMs > scroll.idleMs || reversed) this.resetSwipe()
    // Only browsers without a momentum flag need a delay to suppress inertia.
    const fallback = momentum === undefined
    if (fallback && this.swipeDirection && timeMs < this.nextSwipeMs) return

    // Start promptly, then advance by distance even if the browser combines
    // several wheel movements into one event.
    const threshold = this.swipeDirection && !fallback ? wheelStepPixels : scroll.swipePixels
    this.wheelTravel += deltaPixels
    const extra = Math.abs(this.wheelTravel) - threshold
    if (extra < 0) return
    const steps = fallback ? 1 : 1 + Math.floor(extra / wheelStepPixels)
    this.swipeDirection = direction
    this.nextSwipeMs = timeMs + scroll.fallbackRepeatMs
    this.wheelTravel = fallback ? 0 : direction * (extra % wheelStepPixels)

    const { weapon, owned } = this.state
    const slots = guns.map((_, slot) => slot).filter((slot) => owned.includes(slot))
    if (!slots.length) return
    // Start just outside the list when drawing from the holster.
    const start = weapon < 0 && direction < 0 ? 0 : slots.indexOf(weapon)
    const offset = direction * (steps % slots.length)
    this.select(slots[(start + offset + slots.length) % slots.length])
  }

  get missingRounds() {
    const { owned, ammo, reserve } = this.state
    return owned.reduce(
      (total, slot) => total + guns[slot].clip * (1 + reserveMagazines) - ammo[slot] - reserve[slot],
      0,
    )
  }

  resupply() {
    const added = this.missingRounds
    for (const slot of this.state.owned) {
      this.state.ammo[slot] = guns[slot].clip
      this.state.reserve[slot] = guns[slot].clip * reserveMagazines
    }
    this.cancelActions()
    return added
  }

  refill() {
    const { weapon, ammo, reserve } = this.state
    if (weapon < 0 || !reserve[weapon] || ammo[weapon] >= guns[weapon].clip || this.reload > 0) return
    this.pendingShot = false
    if (this.swapping) this.queuedReload = true
    else this.reload = reloadSeconds
  }

  private updateDraw(dt: number) {
    const { weapon } = this.state
    if (this.shown !== weapon) {
      this.dip = clamp(this.dip + dt / lowerSeconds)
      if (this.dip === 1) this.shown = weapon
    } else this.dip = clamp(this.dip - dt / drawSeconds)
  }

  step(dt: number) {
    this.preview = Math.max(0, this.preview - dt)
    this.updateDraw(dt)
    const { weapon, ammo, reserve } = this.state
    if (this.swapping || weapon < 0) return
    if (this.queuedReload) {
      this.queuedReload = false
      this.refill()
    }
    if (this.reload <= 0) return
    this.reload = Math.max(0, this.reload - dt)
    if (this.reload > 0) return
    const rounds = Math.min(guns[weapon].clip - ammo[weapon], reserve[weapon])
    ammo[weapon] += rounds
    reserve[weapon] -= rounds
  }
}
