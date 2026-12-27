import {
  type Save,
  ops,
  pt,
  clamp,
  ground,
  dist,
  min,
  max,
  abs,
  cos,
  sin,
  PI,
  wrap,
  hypot,
  run,
  guns,
  surface,
  district,
  round,
  toward,
  type Point,
  fresh,
  weatherNames,
} from './valley'
import { type World, type Thing, type Agent } from './world'
import { Geo, Mesh, V, red, gold, snow, dark } from './render'
import { glide, tangentSpeed, crossesLip } from './ski'
import { Patrol } from './patrol'
import { companion } from './jax'
import { Weapons } from './weapons'
import { Snowmobile } from './snowmobile'
import type { SoundCue } from './sound'
import { viewModel, snowmobileModel, gift, snowGear } from './models'
export type Goal = Point & { label: string; id: string; auto?: boolean }
const ski = (s: Save) => s.mode === 'Skis' || s.mode === 'Sled'
const level = (s: Save) => Math.ceil(s.heat)
export const avg = (s: Save) => round(s.cheer.reduce((a, b) => a + b) / 6)
export const locked = (s: Save, id: number) => id === 11 && new Set(s.history).size < 5
export const race = (id: number) => [7, 12].includes(id)
export const saveKey = 'frostfall-v1'
export function read(slot = 'auto'): Save | null {
  try {
    let val = localStorage.getItem(saveKey + slot)
    if (val) {
      const state: Save = { ...fresh(), ...JSON.parse(val) }
      state.heat = clamp(Math.ceil(state.heat), 0, 5)
      if (state.search) state.search.peak = Math.ceil(state.search.peak)
      // Reuse legacy parking slots, cargo and the current ride index.
      state.cars = state.cars.map(({ x, z, yaw, hp, load }) => ({ x, z, yaw, hp, load }))
      return state
    }
  } catch {}
  return null
}
export function createGame(
  world: World,
  render: ReturnType<typeof import('./render').renderer>,
  s: Save,
  open: (id: string) => void,
  toast: (msg: string) => void,
  sound: SoundCue = () => {},
) {
  const { camera } = render,
    { things, walls, people } = world
  const keys = new Set<string>(),
    pressed = (k: string) => keys.has(s.settings.keys[k]),
    rand = Math.random
  const weapons = new Weapons(s)
  const patrols = new Patrol(s, people, walls, blocked)
  let motor = new Snowmobile()
  let speed = 0,
    vx = 0,
    vz = 0,
    vy = 0,
    air = 0,
    fallen = 0,
    roll = 0,
    shake = 0,
    recoil = 0,
    hit = 0,
    fatalHit = 0,
    flash = 0,
    reach = 0,
    aim = false,
    fire = false,
    stride = 0,
    scrape = 0,
    turn = 0,
    viewSpeed = 0,
    heading = s.heading ?? s.yaw,
    gear: Mesh | undefined,
    remainder = 0,
    zoomMix = 0,
    previousX = s.x,
    previousZ = s.z,
    previousY = ground(s.x, s.z),
    eye = 1.73,
    transit = 0,
    signature = '',
    hands: Mesh,
    model = '',
    prompt = '',
    trackingArmory = false,
    event = 0,
    regen = 0,
    bank = 0
  const cars = s.cars.map(() => snowmobileModel()),
    loads = cars.map(() => {
      let g = new Geo()
      gift(g, 0, 0, 0, 1)
      return g.mesh()
    })
  const ring = (c: number) => {
    const g = new Geo()
    for (let i = 0; i < 16; i++) {
      const p = (j: number): [number, number, number] => [
        5 * cos((j * PI) / 8),
        3 + 5 * sin((j * PI) / 8),
        0,
      ]
      g.line(p(i), p(i + 1), 0.135, c, 1)
    }
    return g.mesh()
  }
  const gates = [ring(gold), ring(0x21dfff)]
  const particles: Array<{ m: Mesh; v: V; t: number; damage: number; enemy: boolean; id: number }> = []
  const shapes = [snow, gold, red, dark, 0x88f9ff].map((c) => {
    let a = new Geo()
    a.ball(0, 0, 0, 0.15, c, 0.83, 1, 1, 5)
    const b = a.mesh()
    b.setEnabled(false)
    return b
  })
  const up = (n: number) => s.up.includes(n),
    has = (id: string) => s.found.includes(id)
  const capacity = () => (up(2) ? 12 : 6) + (s.mode === 'Sled' ? (s.comet ? 5 : 9) : 0)
  const cargoLimit = () => (up(3) ? 6 : 3)
  const car = () => s.cars[s.ride]
  const bodyHeight = () => ground(s.x, s.z) + (car() ? motor.travel : air)
  const storeMax = () => (up(5) ? 200 : 40)
  function save(slot = 'auto') {
    try {
      localStorage.setItem(saveKey + slot, JSON.stringify(s))
      return true
    } catch {
      toast('Storage unavailable · Check browser permissions')
      return false
    }
  }
  function stop() {
    keys.clear()
    aim = fire = weapons.pendingShot = false
  }
  function still() {
    touching.clear()
    motor = new Snowmobile()
    speed = vx = vz = vy = air = roll = bank = fallen = scrape = turn = stride = viewSpeed = 0
    stop()
  }
  function spawn(p: Point) {
    still()
    s.x = p.x
    s.z = p.z
    s.yaw = 0
    s.pitch = 0.18
    s.ride = -1
    s.mode = 'Boots'
    weapons.reset(s.weapon)
    transit = 0
  }
  function leave() {
    const c = car()
    if (!c) return true
    for (let i = 0; i < 8; i++) {
      let x = s.x + 2.47 * cos((i * PI) / 4),
        z = s.z + 2.47 * sin((i * PI) / 4)
      if (!blocked(x, z, 0.45)) {
        const { yaw, pitch } = s
        spawn({ x, z })
        s.yaw = yaw
        s.pitch = pitch
        return true
      }
    }
    toast('Move to an open spot first')
    return false
  }
  function recall() {
    if (level(s) > 2) {
      toast('Lose the patrol first')
      return
    }
    if (s.job && (race(s.job.id) || [8, 14].includes(s.job.id))) {
      fail('Left the course')
    }
    spawn(homePos())
    s.yaw = PI
    s.pitch = 0.02
    toast('Back at the lodge · Walk in for HQ')
  }
  function homePos() {
    return { x: 0, z: -313 }
  }
  function adjust(x: number, z: number, delta: number) {
    const i = district(x, z)
    s.cheer[i] = clamp(s.cheer[i] + delta, 0, 100)
  }
  function panic(x = s.x, z = s.z) {
    for (let a of people) if (a.kind !== 'Patrol' && dist(a, { x, z }) < 22) a.panic = 5
  }
  function found(t: Thing) {
    if (!has(t.id)) s.found.push(t.id)
    t.m?.setEnabled(false)
  }
  const targets = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => prefix + i)
  function goals(): Goal[] {
    const j = s.job
    if (!j) return s.waypoint ? [{ ...s.waypoint, id: 'pin', label: 'Waypoint' }] : []
    const { id, step } = j
    function target(name: string, label: string, auto = false) {
      let p = things.find((t) => t.id === name) || pt(name)
      return { x: p.x, z: p.z, label, id: name, auto }
    }
    function group(names: string[], label: string) {
      return names.filter((n) => !j!.done.includes(n)).map((n) => target(n, label))
    }
    const stash = [target('stash', 'Deposit at the gift vault')]
    switch (id) {
      case 0:
        return group(targets('bulb', 3), 'Disable relay')
      case 1:
        return step < 3 ? group(targets('gift', 3), 'Steal parcel') : stash
      case 2:
        return step < 2
          ? group(['bulb4', 'bulb5'], 'Cut tree power')
          : [{ x: 0, z: 39, id: 'star', label: 'Swap the star' }]
      case 3:
      case 4:
        return people
          .slice(id === 3 ? 0 : 3, id === 3 ? 3 : 14)
          .filter((a) => a.down <= 0 && !j.done.includes('npc' + a.phase) && a.m.isEnabled())
          .map((a) => ({
            x: a.x,
            z: a.z,
            label: id === 3 ? 'Intercept courier' : 'Snowball the patrol',
            id: 'npc' + a.phase,
          }))
      case 5:
        return step < 3
          ? group(targets('switch', 3), 'Depot switch')
          : [target('gift3', 'Recover freight')]
      case 6:
        return group(targets('man', 3), 'Flatten snowman')
      case 7:
      case 12:
      case 11:
        if (step < (id === 11 ? 4 : 8)) {
          const z = -282 + step * (id === 11 ? 72 : 32),
            x = id === 12 ? run(1, z) : id === 7 ? sin(step * 1.42) * 5 : 0
          return [{ x, z, id: 'gate', label: 'Gate ' + (step + 1), auto: true }]
        }
        if (step === 4) return [target('gift3', 'Snowmobile · Load freight', true)]
        if (step === 5) return [target('bulb3', 'Cut Heights lights')]
        if (step === 6) return [{ x: 0, z: 39, id: 'star', label: 'Black out the tree' }]
        return stash
      case 8:
        return step === 3
          ? [target('auto', 'Reach garage', true)]
          : group(['gift22', 'gift9', 'gift24'], 'Drive through cargo').map((g) => ({
              ...g,
              auto: true,
            }))
      case 9:
        return group(['bulb6', 'bulb7', 'bulb8'], 'Jam beacon')
      case 10:
        return group(targets('sock', 5), 'Find stocking')
      case 13:
        return step ? [target('market', 'Return mittens')] : [target('sock5', 'Find mittens')]
      case 14: {
        let t = (step * PI) / 3
        return [
          {
            x: -151 + 46 * cos(t),
            z: 136 + 32 * sin(t),
            label: 'Ice gate ' + (step + 1),
            id: 'ice',
            auto: true,
          },
        ]
      }
      default:
        return []
    }
  }
  function objective() {
    let j = s.job
    if (!j) return s.waypoint ? 'Follow your waypoint' : 'Open operations to pick a job'
    return (
      [
        'Unplug displays',
        'Collect marked presents',
        'Disable tree relays',
        'Intercept couriers',
        'Tag patrols with snowballs',
        'Code · Blue → Gold → Red',
        'Flatten snowmen',
        'Ski or sled through gates',
        'Collect cargo by snowmobile',
        'Disable lake beacons',
        'Find gold stockings',
        'Ski or sled through gates',
        'Ski through park gates',
        'Find the mittens',
        'Drive through ice gates',
      ][j.id] + (j.id === 5 && j.step < 3 ? '' : '  ' + j.step + ' / ' + total(j.id))
    )
  }
  function total(id: number) {
    return [3, 4, 3, 3, 3, 4, 3, 8, 4, 3, 5, 8, 8, 2, 6][id]
  }
  function fail(reason: string) {
    if (!s.job) return
    if (s.job.id === 9) s.weather = 0
    s.job = null
    toast(reason + ' · Retry in Operations')
    save()
  }
  function start(id: number) {
    if (locked(s, id)) return
    if (s.job?.id === 9) s.weather = 0
    if (s.mode === 'Lift') spawn(homePos())
    const mission = ops[id]
    s.job = { id, step: 0, time: mission[3] || 0, done: [], pristine: level(s) < 3 }
    if (race(id) || id === 11) {
      spawn(homePos())
      s.mode = 'Skis'
      weapons.reset(-1)
    }
    if (id === 9) s.weather = 4
    if (id === 7 || id === 12 || id === 11) {
      s.z = -305.5
      if (id === 12) s.yaw = -0.58
      heading = s.heading = s.yaw
    }
    if (id === 4) {
      if (car()) leave()
      weapons.reset(-1)
      s.lastWeapon = 0
      s.ammo[0] = 8
      s.reserve[0] = 40
    }
    if (id === 8 || id === 14) {
      spawn(id === 8 ? { x: 27, z: -24 } : { x: -107, z: 126 })
      const c = s.cars[3]
      Object.assign(c, { x: s.x, z: s.z, hp: 100, yaw: 0 })
      enter(3)
    }
    let names = goals().map((t) => t.id)
    if (id === 5 || id === 11) names.push('gift3')
    if (id === 11) names.push('bulb3', 'star')
    if (id === 2) names.push('star')
    s.found = s.found.filter((q) => !names.includes(q))
    for (let a of people)
      if ((id === 4 && a.kind === 'Patrol') || (id === 3 && a.kind === 'Courier')) {
        a.down = 0
        a.hp = 2
      }
    if (id === 4 && s.z < -100) spawn({ x: 5, z: -20 })
    toast(
      mission[0] +
        ' · ' +
        (id === 7
          ? 'Race parcel loaded'
          : id === 4
            ? 'Press 1 to draw the snowball launcher'
            : objective()),
    )
    save()
  }
  function progress(id: string) {
    let j = s.job
    if (!j) return
    if (j.id === 5 && j.step < 3) {
      if (id !== ['switch1', 'switch2', 'switch0'][j.step]) {
        j.step = 0
        j.done = []
        toast('Alarm! Try blue → gold → red')
        panic()
        return
      }
    }
    j.done.push(id)
    j.step++
    reach = 0.34
    if (j.step >= total(j.id)) {
      let earned = ops[j.id][2] + +j.pristine
      s.credits += earned
      s.history.push(j.id)
      if (ops[j.id][3]) {
        let v = ops[j.id][3]! - j.time
        s.best[j.id] = min(v, s.best[j.id] ?? Infinity)
      }
      if (j.id === 13) restore(false)
      else {
        adjust(s.x, s.z, -14)
        s.cheer = s.cheer.map((h) => max(0, h - (j.id === 11 ? 23 : 3)))
      }
      if (j.id === 9) s.weather = 0
      s.job = null
      toast(ops[j.id][0] + ' complete!  +' + earned + ' bolts' + (j.pristine ? ' · Clean getaway' : ''))
      save()
    } else toast((goals()[0]?.label || 'Next target') + ' · ' + j.step + ' / ' + total(j.id))
  }
  function restore(cost = true) {
    if (cost && !s.stored) {
      toast('Store a present in the vault first')
      return
    }
    if (cost) s.stored--
    s.cheer = s.cheer.map((h) => min(100, h + 20))
    patrols.clear()
    s.found = s.found.filter((q) => !/^(bulb|gift|star|man)/.test(q))
    toast('Gifts returned · All districts +20 cheer')
    save()
  }
  function deposit() {
    let near = dist(s, pt('stash')) < 8
    if (near) {
      if (((s.job?.id === 1 && s.job.step < 3) || (s.job?.id === 11 && s.job.step < 7)) && s.bag) {
        toast('Finish the other objectives before banking gifts')
        return
      }
      const needed = s.job?.id === 1 ? 3 : s.job?.id === 11 ? 1 : 0
      if (needed && storeMax() - s.stored < needed) {
        toast('Free vault space by returning stored gifts')
        return
      }
      const n = min(storeMax() - s.stored, s.bag)
      s.stored += n
      s.bag -= n
      s.credits += n
      toast(
        n
          ? 'Banked ' + n + ' gifts · +' + n + ' bolts'
          : s.bag
            ? 'Vault full · Upgrade storage'
            : 'No gifts to bank',
      )
      if (n && s.job && goals().some((g) => g.id === 'stash')) progress('stash')
      save()
      return
    }
    if (s.job?.id === 1 || (s.job?.id === 11 && s.job.step >= 5)) {
      toast('Keep marked parcels in your sack for the vault')
      return
    }
    let c = car() || s.cars.find((c) => dist(c, s) < 4)
    if (!c) {
      toast('Stand by a snowmobile or the gift vault')
      return
    }
    if (s.bag && c.load < cargoLimit()) {
      let n = min(s.bag, cargoLimit() - c.load)
      c.load += n
      s.bag -= n
    } else {
      let n = min(max(0, capacity() - s.bag), c.load)
      s.bag += n
      c.load -= n
    }
    toast('Snowmobile cargo  ' + c.load + ' / ' + cargoLimit() + ' · Sack  ' + s.bag)
  }
  function deliver(i: number) {
    let c = s.cars[i]
    let hill = dist(s, pt('garage')) < 5,
      x = hill ? 14 : 98,
      z = hill ? -310 : 54
    if (s.cars.some((a, j) => i !== j && dist(a, { x, z }) < 2.2)) {
      x += 5
      if (s.cars.some((a, j) => i !== j && dist(a, { x, z }) < 2.2)) {
        toast('Move a parked snowmobile to clear the bay')
        return false
      }
    }
    Object.assign(c, { x, z, yaw: hill ? 0 : PI, hp: 100 })
    enter(i)
    return true
  }
  function enter(i: number) {
    let c = s.cars[i]
    if (c.hp <= 0) {
      c.hp = 100
      toast('Snowmobile repair complete')
      return
    }
    still()
    s.ride = i
    s.x = c.x
    s.z = c.z
    s.yaw = c.yaw
    s.mode = 'Drive'
    weapons.reset(-1)
  }
  function use(t: Thing, shot = false) {
    const target = goals().some((g) => g.id === t.id)
    if (has(t.id)) return
    if (
      (t.id === 'gift3' && ((s.job?.id === 5 && s.job.step < 3) || s.job?.id === 11)) ||
      (t.id === 'bulb3' && s.job?.id === 11 && s.job.step < 5)
    ) {
      toast('Finish the previous stage first')
      return
    }
    if (target && s.job?.id === 8) {
      toast('Drive through this parcel to load it')
      return
    }
    if (t.kind === 'gift' || t.kind === 'man' || t.kind === 'bulb' || t.kind === 'sock') {
      if (t.kind === 'gift') {
        if (s.bag >= capacity() && !target) {
          toast('Sack full · G by a snowmobile to store')
          return
        }
        s.bag++
        equip(-1)
        toast('Present collected · ' + s.bag + ' in sack')
      }
      if (t.kind === 'sock') {
        s.credits += 2
        toast(t.name + ' · +2 bolts')
      } else {
        adjust(t.x, t.z, t.kind === 'bulb' ? -19 : -6)
        panic(t.x, t.z)
      }
      found(t)
      if (target) progress(t.id)
    } else if (t.kind === 'gun') {
      let i = +t.id.slice(3)
      if (!s.owned.includes(i)) s.owned.push(i)
      found(t)
      toast(guns[i].name + ' recovered · Press ' + (i + 1) + ' to draw')
    } else if (t.kind === 'switch') {
      if (target) progress(t.id)
      else toast('Depot freight sorter · North Pole Logistics')
    } else if (t.id === 'stash') deposit()
    else if (t.id === 'locker') {
      const added = weapons.resupply()
      const healed = 100 - round(s.hp)
      s.hp = 100
      aim = fire = trackingArmory = false
      const gains = [
        added ? '+' + added + ' rounds' : 'Ammo full',
        healed ? '+' + healed + ' health' : 'Health full',
      ]
      toast(
        added || healed
          ? 'Armory · ' + gains.join(' · ') + ' · Free'
          : 'Armory · Ammo and health already full',
      )
      save()
    } else if (t.kind === 'facility')
      open(t.id === 'hq' ? 'Operations' : t.id === 'garage' || t.id === 'auto' ? 'Garage' : 'Workshop')
    else if (t.kind === 'lift') {
      if (t.id === 'lift' && level(s) > 2) {
        toast('Lose your tail first')
        return
      }
      still()
      transit = t.id === 'lift' ? 1 : -1
      s.mode = 'Lift'
      s.ride = -1
      weapons.reset(-1)
      s.yaw = 0
      s.pitch = 0.22
      s.z = transit === 1 ? -38 : -312
    }
    if (!shot) reach = 0.35
  }
  function near() {
    let j = s.job,
      go = goals().find((g) => dist(s, g) < 4.5)
    if (go && ['star', 'market'].includes(go.id) && !car())
      return {
        label: go.label,
        act: () => {
          if (go.id === 'star') {
            s.found.push('star')
            panic()
          }
          progress(go.id)
        },
      }
    if (car()) return { label: 'Exit Snowmobile', act: leave }
    if (go && j?.id === 3)
      return {
        label: 'Snatch delivery',
        act: () => {
          s.bag++
          panic()
          progress(go.id)
        },
      }
    let t = things
      .filter(
        (a) =>
          !has(a.id) &&
          a.kind !== 'door' &&
          (!a.m || a.m.isEnabled()) &&
          dist(s, a) < (a.kind === 'facility' ? 3.6 : 3),
      )
      .sort((a, b) => dist(s, a) - dist(s, b))[0]
    if (t?.id === 'locker')
      return {
        label:
          weapons.missingRounds || s.hp < 100
            ? 'Armory · Refill ammo & health free'
            : 'Armory · Ammo & health full',
        act: () => use(t),
      }
    if (t) return { label: t.name, act: () => use(t) }
    let i = s.cars.findIndex((a) => dist(s, a) < 3.85)
    if (i >= 0)
      return {
        label: (s.cars[i].hp <= 0 ? 'Repair ' : 'Drive ') + 'Snowmobile',
        act: () => enter(i),
      }
    let a = people.find((a) => a.m.isEnabled() && !(s.heat && a.kind === 'Patrol') && dist(s, a) < 2.4)
    if (a)
      return {
        label: 'Talk to ' + a.kind.toLowerCase(),
        act: () => {
          if (event > 0) {
            s.credits++
            event = 0
            toast('Found a lost bolt · +1')
            return
          }
          toast(
            a.kind +
              ' · ' +
              (s.heat > 1
                ? 'That’s the one! Call the cocoa cops!'
                : avg(s) < 60
                  ? 'We had a tree here. I think.'
                  : a.kind === 'Courier'
                    ? 'One more shift and I’m switching to email.'
                    : [
                        'The lake is faster than the road.',
                        'Someone left a case in the ice cave.',
                        'I was promised a silent night.',
                      ][a.phase % 3]),
          )
        },
      }
  }
  // Static obstacles overlap a small set of 12 m cells. Pad each cell by
  // the maximum vehicle radius to keep collision queries local at ski speeds.
  const cells = new Map<number, typeof walls>()
  const cell = (v: number) => Math.floor(v / 12)
  const cellId = (x: number, z: number) => x + z * 128
  for (const wall of walls) {
    for (let x = cell(wall.x - wall.w - 1.1); x <= cell(wall.x + wall.w + 1.1); x++)
      for (let z = cell(wall.z - wall.d - 1.1); z <= cell(wall.z + wall.d + 1.1); z++) {
        const key = cellId(x, z)
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key)!.push(wall)
      }
  }
  function blocked(x: number, z: number, r: number, height = ground(s.x, s.z) + air) {
    if (abs(x) > 214 || z > 190 || z < -345) return true
    if (!up(7) && abs(x - run(3, -251)) < 6 && abs(z + 251) < r + 0.21) return true
    if (!up(5) && abs(x) < 2 && abs(z + 332) < r + 0.25) return true
    if (up(5) && abs(z + 337) < 5 && abs(x) < 8 && (abs(x) > 6.5 || z < -340)) return true
    const nearby = cells.get(cellId(cell(x), cell(z)))
    if (!nearby) return false
    for (const w of nearby)
      if (abs(x - w.x) < w.w + r && abs(z - w.z) < w.d + r && height < w.h) return true
    return false
  }
  const jax = companion(s, blocked)
  function toggleJax() {
    s.jaxFollowing = !s.jaxFollowing
    jax.place()
    toast(s.jaxFollowing ? 'Jax is following you' : 'Jax is resting at the lair')
    save()
  }
  function hurt(n: number) {
    s.hp = max(0, s.hp - n)
    flash = 0.35
    shake = 0.29
    regen = 6
    if (!s.hp) busted()
  }
  function busted() {
    const lost = Math.ceil(s.bag / 2)
    s.bag -= lost
    s.hp = 100
    patrols.clear()
    spawn(homePos())
    fail('Busted')
    toast(
      lost
        ? 'Busted · Lost ' + lost + (lost === 1 ? ' gift' : ' gifts')
        : 'Busted · Returned to the lodge',
    )
    save()
  }
  function mode(name: string) {
    if (car() || transit || fallen > 0) return
    if (s.mode === 'Sled' && s.bag > (up(2) ? 12 : 6)) {
      toast('Move sled cargo to a snowmobile first')
      return
    }
    if (!ski(s)) heading = s.heading = s.yaw
    s.mode = s.mode === name ? 'Boots' : name
    turn = scrape = 0
    roll = 0
    toast(s.mode + ' · ' + (ski(s) ? 'A / D carve   S brake   Middle click to face forward' : 'On foot'))
  }
  function trackArmory() {
    trackingArmory = !trackingArmory
    toast(trackingArmory ? 'Armory marked · Inside the summit lodge' : 'Armory marker removed')
  }
  function equip(n: number) {
    weapons.select(n)
    if (s.weapon < 0) aim = fire = false
  }
  function input(code: string) {
    if (code === 'Escape') {
      open('Pause')
      return
    }
    const key = Object.keys(s.settings.keys).find((k) => s.settings.keys[k] === code)
    if (key === 'Map' || key === 'Operations' || key === 'Inventory' || key === 'Pause') {
      open(key)
      return
    }
    keys.add(code)
    if (key === 'Jax') toggleJax()
    if (transit) {
      if (key === 'Interact') {
        spawn({ x: -14, z: s.z })
      }
      return
    }
    if (!key && /^Digit[1-7]$/.test(code)) equip(+code.slice(5) - 1)
    if (key === 'Skis') mode('Skis')
    if (key === 'Sled') mode('Sled')
    if (key === 'Recall') recall()
    if (key === 'Holster') equip(s.weapon < 0 ? s.lastWeapon : -1)
    if (key === 'Jump' && !car() && air === 0 && fallen <= 0) {
      // Jump relative to the running surface, retaining downhill velocity.
      vy = tangentSpeed(s.x, s.z, vx, vz) + (ski(s) ? 5.25 : 5.9)
      air = 0.001
      sound('jump')
    }
    if (key === 'Reload') weapons.refill()
    if (key === 'Interact') near()?.act()
    if (key === 'Deposit') deposit()
    if (key === 'Drop' && s.bag > 0 && s.job?.id !== 1 && s.job?.id !== 11) {
      s.bag--
      adjust(s.x, s.z, 5)
      toast('Gift returned · +5 local cheer')
    }
  }
  function move(dt: number) {
    if (transit) {
      s.z -= transit * dt * 22
      s.x = -16
      if (s.z <= -312 || s.z >= -38) {
        spawn({ x: -14, z: transit === 1 ? -310 : -40 })
        toast('Lift arrival')
      }
      return
    }
    let f = +pressed('Forward') - +pressed('Back'),
      a = +pressed('Right') - +pressed('Left'),
      ride = car(),
      ice = surface(s.x, s.z) === 'Ice',
      sl = s.mode === 'Sled'
    const r = ride ? 0.62 : 0.37
    if (fallen > 0) {
      vx = vz = 0
      fallen = max(0, fallen - dt)
    } else if (ride) {
      const step = motor.drive(
        {
          x: s.x,
          z: s.z,
          yaw: ride.yaw,
          vx,
          vz,
          cargo: ride.load,
          throttle: f,
          steer: a,
          brake: pressed('Jump'),
          storm: s.weather === 4,
        },
        dt,
      )
      vx = step.vx
      vz = step.vz
      ride.yaw += step.yawStep
      s.yaw += step.yawStep
      scrape = motor.slip
    } else if (ski(s)) {
      const slide = glide(
        {
          x: s.x,
          z: s.z,
          heading,
          vx,
          vz,
          side: turn,
          turn: a,
          push: f,
          sled: sl,
          racing: sl ? s.comet : up(0),
          storm: s.weather === 4,
          airborne: air > 0,
        },
        dt,
      )
      vx = slide.vx
      vz = slide.vz
      turn = slide.edge
      heading = s.heading = slide.heading
      s.yaw += slide.steering
      scrape = slide.scrape
      if (!air && speed > 5 && rand() < dt * (4 + scrape * 42)) {
        const side = turn > 0 ? -1 : 1
        burst(
          new V(
            s.x + side * 0.52 * cos(heading) + sin(heading) * 1.35,
            ground(s.x, s.z) + 0.15,
            s.z - side * 0.52 * sin(heading) + cos(heading) * 1.35,
          ),
          1,
          0,
        )
      }
    } else {
      let v = (pressed('Crouch') ? 2.8 : pressed('Sprint') ? 10.2 : 5.6) / max(1, hypot(a, f)),
        k = clamp(dt * (ice ? 3 : air > 0.1 ? 4.7 : 15))
      vx += ((sin(s.yaw) * f + cos(s.yaw) * a) * v - vx) * k
      vz += ((cos(s.yaw) * f - sin(s.yaw) * a) * v - vz) * k
    }
    speed = hypot(vx, vz)
    let fromZ = s.z,
      h = ground(s.x, s.z),
      dx = vx * dt,
      dz = vz * dt,
      impact = 0
    const blockedMove = (x: number, z: number) =>
      blocked(x, z, r) ||
      s.cars.some(
        (c, i) =>
          s.ride !== i && hypot(c.x - x, c.z - z) < 0.59 + r && hypot(c.x - x, c.z - z) < dist(s, c),
      )
    if (!blockedMove(s.x + dx, s.z)) s.x += dx
    else {
      impact = abs(vx)
      vx = 0
    }
    if (!blockedMove(s.x, s.z + dz)) s.z += dz
    else {
      impact = max(impact, abs(vz))
      vz = 0
    }
    const nh = ground(s.x, s.z)
    if (ride) {
      const landing = motor.suspend(s.x, s.z, ride.yaw, h, nh, dt)
      air = motor.airborne ? max(0.001, motor.travel) : 0
      if (landing > 1.55) {
        sound('land', clamp(landing / 7, 0.28, 1))
        shake = min(0.16, landing * 0.012)
        burst(new V(s.x + sin(ride.yaw), nh + 0.13, s.z + cos(ride.yaw)), 6)
        if (landing > 15) impact = max(impact, landing * 0.82)
      }
      if (!air && speed > 4 && rand() < dt * (6 + scrape * 35)) {
        const side = motor.steering > 0 ? -1 : 1
        const px = s.x + 1.45 * sin(ride.yaw) + side * 0.55 * cos(ride.yaw)
        const pz = s.z + 1.45 * cos(ride.yaw) - side * 0.55 * sin(ride.yaw)
        burst(new V(px, ground(px, pz) + 0.12, pz), 2)
      }
    } else if (air > 0) {
      air += h - nh + vy * dt - 8 * dt * dt
      vy -= 16 * dt
      if (air <= 0) {
        const closing = tangentSpeed(s.x, s.z, vx, vz) - vy
        const sideways = abs(vx * cos(heading) - vz * sin(heading))
        if (closing > 15 || (ski(s) && sideways > 17 && closing > 8)) impact = max(impact, 15)
        air = vy = 0
        shake = min(0.14, closing * 0.009)
        sound('land', clamp(closing / 8, 0.3, 1))
        if (ski(s)) burst(new V(s.x + sin(heading), nh + 0.16, s.z + cos(heading)), 6)
      }
    } else if (ski(s) && vz > 6 && crossesLip(s.x, fromZ, s.z)) {
      // Read the uphill face before the lip, not the steep drop on its back.
      vy = clamp((nh - h) / dt + 1.4, -6, 7)
      air = 0.001
      sound('jump')
    }
    speed = hypot(vx, vz)
    if (!air && s.mode === 'Boots' && speed > 0.3) {
      stride += speed * dt
      if (stride > (pressed('Sprint') ? 1.68 : 1.26)) {
        sound('step', pressed('Crouch') ? 0.32 : 0.81)
        stride = 0
      }
    } else stride = 0
    if (impact > 10) {
      shake = 0.25
      sound('crash')
      if (ride) {
        ride.hp = max(0, ride.hp - round(impact * 1.6))
        vx *= 0.16
        vz *= 0.16
        if (!ride.hp) {
          leave()
          toast('Wrecked · E to repair')
        }
      } else if (ski(s)) {
        fallen = 0.82
        vx = vz = speed = turn = scrape = 0
        toast('Wipeout!')
      }
      hurt(round(impact * 0.7))
    }
    if (ride && car()) {
      ride.x = s.x
      ride.z = s.z
      snowmobileContacts(ride.yaw)
    }
    const lean = ski(s) ? turn * clamp(speed / 7) : ride ? motor.lean * 3 : 0
    bank += (lean - bank) * (1 - Math.exp(-8 * dt))
  }
  function particle(p: V, v: V, t: number, id: number, damage = 0, enemy = false) {
    let m = shapes[id].clone('fx')
    m.setEnabled(true)
    m.position.copyFrom(p)
    if (!damage) m.scaling.setAll(0.46)
    particles.push({ m, v, t, id, damage, enemy })
  }
  function burst(p: V, n = 8, c = 0) {
    for (let i = 0; i < n; i++)
      particle(p, new V(rand() * 7 - 3.5, rand() * 5, rand() * 7 - 3.5), 0.24 + rand() * 0.18, c)
  }
  function harm(a: Agent, damage: number, source: number) {
    if (a.down > 0 || !a.m.isEnabled()) return
    a.hp -= damage
    const killed = a.hp <= 0
    patrols.assault(killed, source === -1, a.kind === 'Patrol')
    if (a.kind === 'Patrol' && s.job?.id === 4 && source === 0 && !s.job.done.includes('npc' + a.phase))
      progress('npc' + a.phase)
    panic(a.x, a.z)
    hit = 0.24
    if (!killed) return
    fatalHit = 0.46
    a.down = 25
    a.m.setEnabled(false)
    patrols.watching.delete(a)
    if (a.kind === 'Patrol') s.credits++
    burst(a.m.position.add(new V(0, 1, 0)), 14)
  }
  const touching = new Set<Agent>()
  function snowmobileContacts(yaw: number) {
    // At 120 Hz the chassis travels less than half a metre per step.
    // Count a contact once, until the rider and pedestrian separate.
    const sx = sin(yaw),
      sz = cos(yaw),
      y = bodyHeight()
    for (const a of people) {
      const dx = a.x - s.x,
        dz = a.z - s.z
      const along = dx * sx + dz * sz,
        side = dx * sz - dz * sx
      if (
        !a.m.isEnabled() ||
        abs(along) > 1.62 ||
        abs(side) > 0.88 ||
        y > a.m.position.y + 1.55 ||
        y < a.m.position.y - 1.1
      ) {
        touching.delete(a)
        continue
      }
      if (speed < 3 || touching.has(a) || dx * vx + dz * vz < 0) continue
      touching.add(a)
      const lethal = speed >= 8
      harm(a, lethal ? 2 : 1, -1)
      vx *= 0.84
      vz *= 0.84
      speed = hypot(vx, vz)
      shake = 0.14
      sound('impact', clamp(speed / 14, 0.34, 1))
      burst(new V(a.x, y + 0.65, a.z), 8)
    }
  }
  const personAt = (p: V) =>
    people.find(
      (a) => a.m.isEnabled() && a.down <= 0 && dist(a, p) < 0.56 && abs(p.y - a.m.position.y - 1) < 1,
    )
  function strike(p: V, damage: number, r: number, projectile = s.weapon) {
    if (r === 0) {
      // A single ray damages precisely the body it intersected.
      const a = personAt(p)
      if (a) harm(a, damage, projectile)
    } else {
      for (const a of people) {
        if (!a.m.isEnabled()) continue
        const dy = max(0, abs(p.y - a.m.position.y - 1) - 0.72)
        if (hypot(a.x - p.x, dy, a.z - p.z) < r + 0.45) harm(a, damage, projectile)
      }
    }
    for (let t of things)
      if (
        !has(t.id) &&
        ['bulb', 'man'].includes(t.kind) &&
        dist(t, p) < r + 1 &&
        abs(p.y - t.y - 1.5) < r + 1.65
      )
        use(t, true)
    sound('impact', clamp(1 - dist(p, s) / 55, 0.12, 1))
    burst(p, 9, 1)
  }
  function intersects(p: V) {
    if (p.y < ground(p.x, p.z)) return true
    for (let w of cells.get(cellId(cell(p.x), cell(p.z))) ?? [])
      if (abs(w.x - p.x) < w.w && abs(w.z - p.z) < w.d && p.y < w.h) return true
    return false
  }
  const collide = (p: V) =>
    !!personAt(p) ||
    things.some(
      (t) =>
        ['bulb', 'man'].includes(t.kind) &&
        !has(t.id) &&
        dist(t, p) < 0.79 &&
        abs(p.y - t.y - 1.5) < 1.65,
    )
  function combat(dt: number) {
    weapons.step(dt)
    if (
      (fire || weapons.pendingShot) &&
      s.weapon >= 0 &&
      !weapons.swapping &&
      weapons.cooling <= 0 &&
      !weapons.reload &&
      !fallen
    ) {
      let i = s.weapon,
        g = guns[i]
      const buffered = weapons.pendingShot
      weapons.pendingShot = false
      if (!s.ammo[i]) {
        weapons.refill()
        // A quick-draw click survives an automatic reload. Explicitly
        // switching, holstering or opening a menu still cancels it.
        weapons.pendingShot = buffered && weapons.reload > 0
        if (!s.reserve[i]) {
          toast('Out of ammo · Mark the Armory in Inventory')
          fire = false
        }
      } else {
        s.ammo[i]--
        if (!s.ammo[i] && !s.reserve[i]) {
          toast('Out of ammo · Switch weapons or refill at the lodge')
          fire = false
        }
        sound('fire')
        weapons.fired()
        patrols.gunshot()
        recoil = 0.16
        shake = 0.09
        let p = new V(s.x, ground(s.x, s.z) + air + eye, s.z),
          dir = new V(sin(s.yaw) * cos(s.pitch), -sin(s.pitch), cos(s.yaw) * cos(s.pitch)),
          dmg = g.damage * (up(4) ? 2 : 1)
        if (g.velocity)
          particle(p.add(dir.scale(0.6)), dir.scale(g.velocity), 4, i === 0 ? 0 : i === 6 ? 3 : 2, dmg)
        else {
          const step = dir.scale(0.2)
          for (let k = 0; k < (i === 2 ? 120 : 500); k++) {
            p.addInPlace(step)
            if (intersects(p)) {
              sound('impact', clamp(1 - dist(p, s) / 55, 0.12, 1))
              burst(p, 5)
              break
            }
            if (collide(p)) {
              strike(p, dmg, i === 2 ? 2 : 0)
              break
            }
          }
        }
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      let q = particles[i],
        p = q.m.position
      q.t -= dt
      q.v.y -= dt * (q.damage ? 4 : 15)
      let n = Math.ceil((q.v.length() * dt) / 0.5) || 1
      for (let k = 0; k < n; k++) {
        p.addInPlace(q.v.scale(dt / n))
        if (!q.damage) continue
        if (q.enemy && s.heat && dist(s, p) < 0.92 && abs(p.y - camera.position.y) < 1.5) {
          hurt(q.damage)
          q.t = 0
          burst(p, 4)
          break
        }
        if (intersects(p) || (!q.enemy && collide(p))) {
          if (!q.enemy) strike(p, q.damage, q.id === 0 ? 0.94 : q.id === 3 ? 4 : 2.7, q.id)
          q.t = 0
          break
        }
      }
      if (q.t <= 0) {
        q.m.dispose()
        particles.splice(i, 1)
      }
    }
  }

  function agents(dt: number) {
    const l = level(s),
      crouch = s.mode === 'Boots' && pressed('Crouch') && !air
    const targetY = bodyHeight() + (crouch ? 1.02 : eye)
    const activeCount = min(11, 5 + l + Math.floor((100 - avg(s)) / 16))
    for (let a of people) {
      const { kind, phase: i, m } = a
      if (a.down > 0 && (a.down -= dt) <= 0) {
        a.hp = 2
        a.x = a.origin.x
        a.z = a.origin.z
        a.panic = 0
      }
      a.panic -= dt
      const enabled =
        a.down <= 0 &&
        (kind !== 'Patrol' ||
          i - 3 < activeCount ||
          s.job?.id === 4 ||
          (m.isEnabled() && dist(s, a) < 65)) &&
        (kind !== 'Reveler' || i - 21 < s.cheer[2] * 0.13)
      m.setEnabled(enabled)
    }
    if (patrols.update(dt, targetY, crouch, speed, !transit && !air)) {
      busted()
      return
    }
    for (const a of people) {
      const { kind, phase: i, m } = a
      if (!m.isEnabled()) continue
      let v = 1.1,
        t = a.target
      if (kind === 'Skier' || kind === 'Sledder') {
        a.z += dt * (10 + (i % 6))
        if (a.z > -40) a.z = -280
        a.x = run(i % 3, a.z) + 3 * sin(a.z * 0.09 + i)
        m.rotation.y = 0.38 * cos(a.z * 0.09 + i)
      } else {
        const order = kind === 'Patrol' && patrols.order(a, vx, vz)
        if (order) {
          t = order.target
          v = order.speed
          if (!order.attack) a.fire = max(a.fire, 0.55 + (a.phase % 5) * 0.18)
          if (order.attack && (a.fire -= dt) <= 0) {
            a.fire = 2.6 - l * 0.28 + rand() * 0.65
            const p = new V(a.x, ground(a.x, a.z) + 1.42, a.z)
            const range = dist(s, a)
            const lead = min(0.65, range / 22) * (l - 1) * 0.2
            const vel = new V(s.x + vx * lead - p.x, targetY - 0.38 - p.y, s.z + vz * lead - p.z)
              .normalize()
              .scale(22)
            vel.y += range * 0.091
            particle(p, vel, 2.5, 4, 4 + l, true)
          }
        } else if (a.panic > 0) {
          t = { x: 2 * a.x - s.x, z: 2 * a.z - s.z }
          v = 5
        } else if (kind === 'Courier') {
          v = 2.3
          t = { x: a.origin.x, z: a.origin.z + sin(s.elapsed * 0.28 + i) * 14 }
        } else if (kind === 'Shopkeeper') {
          v = 0
        } else if (dist(a, t) < 1 || Math.floor(((s.elapsed + dt + i) % 16) / dt) === 0) {
          let dest =
            kind === 'Shopper'
              ? s.hour < 17
                ? pt('mall')
                : pt('market')
              : kind === 'Reveler'
                ? pt('tree')
                : a.origin
          t = a.target = { x: dest.x + rand() * 25 - 12, z: dest.z + rand() * 22 - 11 }
        }
        let ang = toward(a, t)
        if (dist(a, t) < 0.37) v = 0
        if (v > 0 && order) patrols.walk(a, ang, v * dt)
        else if (v > 0) {
          const height = ground(a.x, a.z)
          for (let off of [0, 1, -1, 1.7, -1.7]) {
            let x = a.x + sin(ang + off) * v * dt,
              z = a.z + cos(ang + off) * v * dt
            if (!blocked(x, z, 0.3, height)) {
              a.x = x
              a.z = z
              break
            }
          }
        }
        m.rotation.y = order && patrols.watching.has(a) ? toward(a, s) : ang
        if (a.arms) {
          const swing = v ? 0.44 * sin(s.elapsed * min(14, 4 + v) + i) : 0
          const lift = order && order.reaching
          const throwing = order && order.attack
          const blend = 1 - Math.exp(-14 * dt)
          const left = lift ? -1.94 : throwing ? -0.96 : swing
          const right = lift ? -1.94 : throwing ? -1.42 - clamp((0.46 - a.fire) * 3) : -swing
          a.arms[0].rotation.x += (left - a.arms[0].rotation.x) * blend
          a.arms[1].rotation.x += (right - a.arms[1].rotation.x) * blend
        }
      }
      m.position.set(a.x, ground(a.x, a.z) + (v ? abs(sin(s.elapsed * v * 4 + i)) * 0.061 : 0), a.z)
      m.rotation.z = kind === 'Reveler' ? sin(i + s.elapsed * 4) * 0.11 : 0
    }
  }
  function refresh() {
    let str = [...s.cheer, s.found.join(), ...s.up, s.history.length, s.stored].join('|')
    if (signature === str) return
    signature = str
    for (let t of things)
      t.m?.setEnabled(
        !has(t.id) &&
          (t.kind !== 'gift' ||
            s.cheer[district(t.x, t.z)] > 15 ||
            +t.id.slice(4) < 5 ||
            [9, 22, 24].includes(+t.id.slice(4))),
      )
    world.decor.forEach((a, i) =>
      a.forEach((m, j) => {
        let ok = s.cheer[i] > j * 25
        m.setEnabled(ok)
        world.bulbs[i][j].setEnabled(ok)
      }),
    )
    world.topper.setEnabled(!has('star'))
    world.coal.setEnabled(has('star'))
    world.starGlow.setEnabled(!has('star'))
    world.gate.setEnabled(!up(7))
    world.trophies.forEach((m, i) => m.setEnabled(s.history.includes(i)))
    world.vault.forEach((m, i) => m.setEnabled(i < s.stored))
    world.annex.setEnabled(up(5))
    world.vaultDoor.setEnabled(!up(5))
  }
  function visuals(dt: number) {
    let o = s.settings,
      quiet = o.reduced,
      time = s.elapsed,
      run = abs(sin(time * 9)) * clamp(speed * 0.2)
    const height = transit
      ? 6
      : car()
        ? 1.25
        : s.mode === 'Sled'
          ? 0.73
          : pressed('Crouch')
            ? 1.02
            : 1.72
    eye += (height - eye) * (1 - Math.exp(-12 * dt))
    viewSpeed += (speed - viewSpeed) * (1 - Math.exp(-7 * dt))
    const bob = !quiet && o.bob && s.mode === 'Boots' && !air ? run * 0.057 : 0
    const bankAngle = fallen ? 0.2 : bank * (ski(s) ? 0.056 : car() ? 0.047 : 0)
    roll = quiet || !o.roll ? 0 : roll + (bankAngle - roll) * (1 - Math.exp(-8 * dt))
    if (abs(roll) < 0.0001) roll = 0
    // Show the fraction of motion between physics ticks, without delaying
    // mouse look or blending a recall across the mountain.
    const blend =
      (ski(s) || car()) && hypot(previousX - s.x, previousZ - s.z) < 1 ? clamp(1 - remainder * 120) : 0
    const feet = bodyHeight()
    camera.position.set(
      s.x + (previousX - s.x) * blend,
      feet + (previousY - feet) * blend + eye + bob,
      s.z + (previousZ - s.z) * blend,
    )
    camera.rotation.set(
      clamp(
        s.pitch + (!quiet && o.shake ? (rand() - 0.5) * shake * 0.18 - recoil * 0.18 : 0),
        -1.41,
        1.41,
      ),
      s.yaw,
      roll,
    )
    const zoom = aim && s.weapon >= 0 && !weapons.swapping && !weapons.reload
    zoomMix += ((zoom ? 1 : 0) - zoomMix) * (quiet ? 1 : 1 - Math.exp(-23 * dt))
    camera.fov =
      ((o.fov - zoomMix * 19 + (!quiet && o.speedFov ? min(10, viewSpeed * 0.39) : 0)) * PI) / 180
    const { shown, reload } = weapons
    const drop = quiet ? 0 : weapons.dip ** 2 * (3 - 2 * weapons.dip)
    const key = [s.mode, shown, s.bag > 0 || s.job?.id === 7, up(8), s.comet].join()
    if (model !== key) {
      hands?.dispose()
      gear?.dispose()
      gear = ski(s) ? snowGear(s.mode, s.comet) : undefined
      if (gear) gear.parent = camera
      model = key
      hands = viewModel(s.mode, shown, s.bag > 0 || s.job?.id === 7, up(8))
      if (!car()) hands.parent = camera
    }
    const scale = Math.tan(camera.fov * 0.5) / 0.8
    if (gear) {
      // The skis point along the run even while the player looks over a shoulder.
      gear.rotation.y = wrap(heading - s.yaw)
      gear.rotation.x = clamp(0.22 - s.pitch, -1.2, 1.4)
      gear.rotation.z = -roll
      gear.scaling.set(scale, scale, 1)
    }
    hands.scaling.set(scale, scale, 1)
    hands.position.set(
      (-zoomMix * 0.14 + drop * 0.095) * scale,
      (shown >= 0
        ? -0.046 - zoomMix * (shown === 0 ? 0.04 : -0.01)
        : s.bag || s.job?.id === 7
          ? -0.035
          : 0) -
        bob * 0.36 -
        Math.sin(max(0, reload) * 2.55) * 0.207 +
        reach * 0.16 -
        drop * 0.62 * scale,
      (shown >= 0 ? 0.12 : 0) + reach * 0.3 - recoil * 0.28,
    )
    hands.rotation.x = -recoil * 0.86 + drop * 0.61
    hands.rotation.z = Math.sin(reload * 2.55) * 0.32 - drop * 0.42
    if (car()) {
      // Anchor the machine in world space. Looking down and over a shoulder
      // must not pivot the seat or handlebars with the camera.
      hands.position.copyFrom(camera.position)
      hands.rotation.y = car().yaw
      hands.rotation.x = 0.12 + (quiet ? 0 : motor.pitch * 0.48)
      hands.rotation.z = quiet ? 0 : -motor.lean
      if (!quiet) hands.position.y -= clamp(motor.travel, -0.15, 0.11) * 0.12
    }
    cars.forEach((m, i) => {
      let c = s.cars[i]
      m.setEnabled(s.ride !== i)
      m.position.set(c.x, ground(c.x, c.z), c.z)
      m.rotation.y = c.yaw
      let cargo = loads[i]
      cargo.setEnabled(s.ride !== i && c.load > 0)
      cargo.position.set(c.x - sin(c.yaw), m.position.y + 1, c.z - cos(c.yaw))
    })
    world.chairs.forEach((m, i) => {
      let t = (time * 5 + i * 42) % 548,
        z = -38 - (t < 274 ? t : 548 - t)
      m.position.set(t < 274 ? -16 : -20, ground(-18, z) + 8, z)
    })
    let go = goals()[0]
    gates.forEach((m, i) => {
      m.setEnabled(!!go && ['gate', 'ice'].includes(go.id) && i === +(s.job?.id === 12))
      if (go) {
        m.position.set(go.x, ground(go.x, go.z), go.z)
        m.rotation.y = go.id === 'ice' ? toward(s, go) : 0
      }
    })
    refresh()
  }
  function step(dt: number) {
    let before = s.elapsed
    s.elapsed += dt
    s.hour = (s.hour + dt * 0.014) % 24
    if (Math.floor(before / 110) !== Math.floor(s.elapsed / 110) && s.job?.id !== 9) {
      s.weather = Math.floor(rand() * 5)
      toast(weatherNames[s.weather] + ' over Frostfall')
    }
    if (Math.floor(before / 67) !== Math.floor(s.elapsed / 67)) {
      event = 27
      toast('Lost bolt · Talk to a local within 27 seconds')
    }
    event -= dt
    regen -= dt
    if (regen < 0) s.hp = min(100, s.hp + dt * 2.5)
    shake = max(0, shake - dt)
    hit = max(0, hit - dt)
    fatalHit = max(0, fatalHit - dt)
    flash = max(0, flash - dt)
    reach = max(0, reach - dt)
    recoil = max(0, recoil - dt)
    if (keys.has('ArrowLeft')) s.yaw -= dt * 2
    if (keys.has('ArrowRight')) s.yaw += dt * 2
    if (keys.has('ArrowUp')) s.pitch = clamp(s.pitch - dt, -1.38, 1.38)
    if (keys.has('ArrowDown')) s.pitch = clamp(s.pitch + dt, -1.38, 1.38)
    move(dt)
    jax.step(dt, vx, vz)
    agents(dt)
    combat(dt)
    let j = s.job
    if (j?.time && (j.time -= dt) <= 0) fail('Out of time')
    if (trackingArmory && dist(s, pt('locker')) < 3.6 && !car()) trackingArmory = false
    if (s.waypoint && dist(s, s.waypoint) < 4) s.waypoint = null
    for (let t of goals())
      if (t.auto && j && dist(s, t) < (t.id === 'gate' ? 6 : 5)) {
        if (t.id === 'gate' ? (j.id === 12 ? s.mode === 'Skis' : ski(s)) : !!car()) {
          if (t.id.startsWith('gift')) {
            if (j.id === 11) s.bag++
            else {
              let c = car()
              if (c.load >= cargoLimit()) {
                toast('Snowmobile full · G to transfer')
                continue
              }
              c.load++
            }
            found(things.find((q) => q.id === t.id)!)
            panic()
          }
          if (t.id === 'auto') {
            if (car().load < 3) {
              toast('Deliver all three parcels in one snowmobile')
              continue
            }
            car().load -= 3
          }
          progress(t.id)
          break
        }
      }
    if (Math.floor(before / 9) !== Math.floor(s.elapsed / 9)) save()
  }
  if (s.mode === 'Lift') spawn(homePos())
  return {
    s,
    world,
    patrols,
    jax,
    toggleJax,
    keys,
    input,
    deliver,
    stop,
    goals,
    objective,
    save,
    start,
    fail,
    equip,
    trackArmory,
    restore,
    recall,
    up,
    capacity,
    cargoLimit,
    storeMax,
    car,
    frame(dt: number) {
      const quantum = 1 / 120
      remainder += min(0.1, dt)
      while (remainder >= quantum - 1e-10) {
        previousX = s.x
        previousZ = s.z
        previousY = bodyHeight()
        step(quantum)
        remainder -= quantum
      }
      jax.draw()
      visuals(dt)
      prompt = transit ? 'Hop off' : near()?.label || ''
      render.draw(s)
    },
    get status() {
      return {
        speed,
        flash,
        hit,
        fatalHit,
        reload: weapons.reload,
        preview: weapons.preview,
        lockedSlot: weapons.locked,
        switching: weapons.swapping,
        wanted: patrols.status,
        prompt,
        trackingArmory,
        air,
        fallen,
        scrape,
        heading: car()?.yaw ?? heading,
        engine: car()
          ? {
              rev: motor.rev,
              load: abs(motor.throttle),
              travel: motor.travel,
              vertical: motor.vertical,
            }
          : null,
        fov: camera.fov,
        eye: camera.position.y,
      }
    },
    mouse(x: number, y: number) {
      s.yaw += x * 0.0024 * s.settings.sensitivity * (aim ? 0.62 : 1)
      s.pitch = clamp(s.pitch + y * 0.0024 * s.settings.sensitivity * (aim ? 0.62 : 1), -1.39, 1.39)
    },
    button(b: number, on: boolean) {
      if (b === 1 && on && car()) {
        s.yaw = car().yaw
        s.pitch = 0.18
        return
      }
      if (car() || transit) return
      if (s.weapon < 0 && (b === 0 || b === 2)) {
        if (on) toast('Holstered · Use 1–7 or the wheel to draw a weapon')
        return
      }
      if (b === 0) {
        fire = on
        // Preserve a tap even if mouseup arrives before the next frame,
        // including during a deliberate weapon change.
        if (on && (weapons.swapping || weapons.cooling <= 0.12) && !weapons.reload && fallen <= 0)
          weapons.pendingShot = true
      }
      if (b === 1 && on && ski(s)) {
        s.yaw = heading
        s.pitch = 0.22
      }
      if (b === 2) aim = on
    },
    wheel(d: number, time = performance.now()) {
      weapons.wheel(d, time)
    },
  }
}
export type Game = ReturnType<typeof createGame>
