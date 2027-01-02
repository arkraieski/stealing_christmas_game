import { map } from './atlas'
export { map }
import { tiers, maxHeat } from './patrol'
import { cheerLabel, type Game, race, raceTime } from './game'
import { carryingTree } from './treeHeist'
import {
  type Save,
  awaitingEscape,
  Mission,
  ops,
  facilityRange,
  playerHealth,
  pt,
  round,
  floor,
  sin,
  cos,
  clamp,
  district,
  districts,
  dist,
  toward,
  ground,
  wrap,
  surface,
  guns,
  Weapon,
  scopeMagnification,
  type Point,
} from './valley'

export const $ = (selector: string) => document.querySelector(selector) as HTMLElement
const paths: Record<string, string> = {
  eye: '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/>',
  play: '<path d="M5 2L22 12 5 22Z" fill="currentColor"/>',
  settings:
    '<path d="M9 3l1-2h4l1 2 2 1 2-.6 2 3-1 2 .5 2 2 1v3l-2 1-1 2 .5 2-3 2-2-1-2 .5-1 2H9l-.8-2-2-1-2 .5-2-3 1-2-.6-2-2-1v-3l2-1 1-2-.5-2 3-2 2 1Z" fill="currentColor" stroke="none"/><circle cx="11.6" cy="11.7" r="4" fill="#08172c" stroke="none"/>',
  controls:
    '<rect x="1" y="5" width="22" height="15" rx="2"/><path d="M5 9h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2M5 12h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2m3.2 0h.2M8 16h8"/>',
  gift: '<path d="M3 10v11h18V10M2 7h20v4H2zM12 7v14M12 7Q2 7 6 2Q9 0 12 7Q15 0 18 2Q22 7 12 7"/>',
  bolt: '<path d="M14 1 3 14h8l-1 9 11-14h-9Z" fill="currentColor"/>',
  cane: '<path d="M5 21L13 6Q15 2 19 4Q23 6 20 11" stroke="#162238" stroke-width="8"/><path d="M5 21L13 6Q15 2 19 4Q23 6 20 11" stroke="currentColor" stroke-width="5"/><path d="M5 21L13 6Q15 2 19 4Q23 6 20 11" stroke="#fff" stroke-width="5" stroke-dasharray="4 4"/>',
  heart: '<path d="M12 21L3 12C-3 4 7 -1 12 6C17 -1 27 4 21 12Z" fill="currentColor"/>',
  arrow: '<path d="M4 6l6 6-6 6m9-12 6 6-6 6" stroke-width="3.5"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  pin: '<path d="M12 22C10 18 4 14 4 9a8 8 0 1116 0c0 5-6 9-8 13Z"/><circle cx="12" cy="9" r="2"/>',
  map: '<path d="M2 6l7-3l6 3l7-3v15l-7 3l-6-3l-7 3ZM9 3v15m6-12v15"/>',
}
export const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1" aria-hidden="true">${paths[name]}</svg>`
export function logo() {
  const txt = (y: number, color: string, text: string, width: number, x: number, size: number) =>
    `<text x="${x}" y="${y}" textLength="${width}" lengthAdjust="spacingAndGlyphs" font-size="${size}" fill="${color}">${text}</text>`
  let letters =
    txt(130, 'url(#frost)', 'GRAND THEFT', 530, 28, 145) +
    txt(286, 'url(#scarlet)', 'CHRISTMAS', 571, 6, 165)
  return `<svg class="logo" viewBox="-20 -14 625 344" role="img" aria-label="Grand Theft Christmas">
 <defs><linearGradient id="frost" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".7" stop-color="#fffdef"/><stop offset="1" stop-color="#c8def1"/></linearGradient>
 <linearGradient id="scarlet" x2="0" y2="1"><stop stop-color="#ff553f"/><stop offset=".6" stop-color="#ff282e"/><stop offset="1" stop-color="#c60a29"/></linearGradient>
 <g id="letters">${letters}</g></defs>
 <g stroke-linejoin="round" stroke="#02091b"><use href="#letters" stroke-width="19" transform="translate(1 11)"/><use href="#letters" stroke-width="17"/></g>
 <g transform="translate(0 5)">${txt(130, '#7696bb', 'GRAND THEFT', 530, 28, 145) + txt(286, '#830e26', 'CHRISTMAS', 571, 6, 165)}</g>
 <use href="#letters"/>
 <g transform="translate(0 -15)" fill="#fff" stroke="#08132c" stroke-width="4" paint-order="stroke">
 <path transform="translate(0 -7)" d="M24 32Q24 19 42 20Q53 12 70 19Q96 15 111 23Q121 20 125 30L98 31Q92 44 88 31L48 31Q45 34 40 35Z"/>
 <path transform="translate(0 -7)" d="M437 26Q448 12 469 19Q488 14 503 20Q547 14 558 29L548 32Q544 42 540 31L478 32Q474 43 470 31L435 32Z"/>
 <path d="M5 166Q10 151 38 153Q58 145 78 156Q93 151 116 160L119 166L81 166Q76 184 72 166L28 167Q20 171 5 166Z"/>
 <path d="M400 164Q405 154 437 155Q459 144 477 156Q508 154 511 165L496 167Q491 179 487 167L448 166Q442 176 438 166Z"/></g>
 </svg>`
}
export const keyName = (code: string) =>
  code.startsWith('Arrow')
    ? code.slice(5)
    : code.replace('Key', '').replace('Digit', '').replace('Left', '').replace('Right', '')
export const key = (code: string) => `<kbd>${keyName(code)}</kbd>`
export const clock = (player: Save) =>
  [floor(player.hour), floor(player.hour * 60) % 60].map((part) => ('0' + part).slice(-2)).join(':')
// Side profiles follow the silhouettes and slot colours of the models.
const profiles = [
  'M2 10H18V7H25V9H36V19H25V21H15L11 27H5L8 20H2ZM37 8H43V20H37ZM21 7A5 5 0 0 1 31 7Z',
  'M7 5H38V12H18L15 16L12 27H4L9 12H6ZM18 14H25L23 19H16V17H22L23 16H18Z',
  'M1 14L13 9H43V13H25V15H17L10 17L2 24ZM25 15H39V18H25Z',
  'M1 10H9L14 8H30V11H41V13H45V15H30V17H24L27 24L22 26L19 17H17L14 24H9L12 16H9L1 20ZM16 4H26V7H16Z',
  'M1 12H28L35 2H39L34 12H41V10L46 14L41 18V16H34L39 27H35L28 16H19L15 24H9L12 16H1Z',
  'M1 10H9L14 7H35V17H28A7 7 0 1 1 14 17H12L8 24H2L6 16H1ZM36 6H42V18H36Z',
  'M2 9H8V6H33V20H19L14 26H6L9 20H2ZM35 4H43V22H35ZM13 1H24V5H13Z',
  'M1 13L13 10H29V12H45V15H28L21 16V21H17L16 16H13L10 23H6L9 16L1 20ZM12 4H16V5H24V3H29V9H24V8H16V9H12Z',
]
function slots(player: Save, locked: number) {
  const active = locked >= 0 ? locked : player.weapon
  const label = active < 0 ? 'Holstered' : guns[active].name + (locked >= 0 ? ' · Locked' : '')
  return (
    '<div class="slotTitle">' +
    label +
    '</div><div class="rail">' +
    guns
      .map((gun, slot) => {
        const owned = player.owned.includes(slot)
        const color = '#' + gun.color.toString(16).padStart(6, '0')
        return `<div class="slot${slot === active ? ' selected' : ''}${owned ? '' : ' locked'}" style="--accent:${color}"><span>${slot + 1}</span><svg viewBox="0 0 46 28" fill="currentColor"><path d="${profiles[slot]}"/></svg><small>${owned ? player.ammo[slot] + ' / ' + player.reserve[slot] : '–'}</small></div>`
      })
      .join('') +
    '</div>'
  )
}
const metersPerFoot = 0.3048
const metersPerMile = 1609.344
const secondsPerHour = 3600
const displayUnits = {
  metric: {
    distance: (meters: number) => round(meters) + 'm',
    speed: (metersPerSecond: number) => round(metersPerSecond * 3.6) + ' km/h',
  },
  imperial: {
    distance: (meters: number) => round(meters / metersPerFoot) + 'ft',
    speed: (metersPerSecond: number) => round(metersPerSecond * secondsPerHour / metersPerMile) + ' mph',
  },
}
const tachometer = { idle: 16, range: 66, stepRpm: 100 }
const radarRefreshSeconds = 0.08
export const boltBalance = (amount: number) => amount + (amount === 1 ? ' Bolt' : ' Bolts')

const scope = `<div id="scope" aria-hidden="true">
  <svg viewBox="-250 -250 500 500" fill="none">
    <circle r="246" stroke="#152436" stroke-width="8"/>
    <circle r="242" stroke="#ffd17b" stroke-width="1.5"/>
    <circle r="234" stroke="#d1faff" opacity=".7" stroke-width="5" pathLength="360" stroke-dasharray=".35 4.65"/>
    <g id="scopeAxis" stroke="#081329" stroke-width="1.4">
      <path d="M12 0H242M45 -4V4M78 -4V4M111 -4V4M144 -4V4"/>
      <path d="M165 0H242" stroke-width="4"/>
      <path d="M204 0H227" stroke="#ffca60" stroke-width="2"/>
    </g>
    <use href="#scopeAxis" transform="rotate(90)"/>
    <use href="#scopeAxis" transform="rotate(180)"/>
    <use href="#scopeAxis" transform="rotate(270)"/>
    <path d="M0 -5L1 -1L5 0L1 1L0 5L-1 1L-5 0L-1 -1Z" fill="#ffdd75" stroke="#091526"/>
    <g transform="translate(95 163)">
      <rect x="-24" y="-12" width="48" height="23" rx="3" fill="#061629" opacity=".85"/>
      <text y="5" text-anchor="middle" fill="#ffe2a1">${scopeMagnification}×</text>
    </g>
  </svg>
</div>`

export function makeHUD(game: Game) {
  const player = game.state,
    hud = $('#hud')
  hud.innerHTML = `${scope}<div id="task" class="tag"></div><div id="stats"><div id="alert"></div><div id="vitals"></div></div><div id="slots"></div><div id="danger"></div><div id="cross"></div><div id="labels"></div><div id="interact"></div><div id="radar"><canvas width="360" height="360"></canvas><div id="loc"></div></div><div id="gear"></div><div id="help"></div>`
  let lastRadarTime = -1
  const set = (id: string, str: string) => {
    const element = $(id)
    if (element.dataset.v !== str) {
      element.innerHTML = str
      element.dataset.v = str
    }
  }

  const bind = (name: string) => key(player.settings.keys[name])
  type Status = Game['status']
  const racing = () => player.job && race(player.job.id) && (player.mode === 'Skis' || player.mode === 'Sled')

  function updateTask() {
    const job = player.job
    const operation = job ? ops[job.id] : undefined
    const escaping = job && awaitingEscape(job)
    const freeRoam = !job && !player.waypoint
    const objective = freeRoam
      ? player.christmasStolen
        ? 'Christmas stolen · Free roam'
        : 'Global cheer ' + cheerLabel(player) + ' · Reach 0% to win'
      : job && !escaping && operation?.showTargetAt !== undefined && job.step >= operation.showTargetAt
        ? game.goals()[0]?.label
        : game.objective()
    let timer = job?.time && !escaping ? ' · ' + Math.ceil(job.time) + 's' : ''
    let detail = objective
    if (job?.timeToBeat !== undefined && operation) {
      const tenthsLeft = Math.ceil(job.time * 10) / 10
      timer = ' · ' + tenthsLeft.toFixed(1) + 's left'
      detail = `Gates ${job.step}/${operation.steps} · Beat ${raceTime(job.timeToBeat)}`
    }
    set('#task', `<b>${bind('Operations')} ${operation?.name ?? 'Operations'}${timer}</b><div>${detail}</div>`)
  }

  function updateWanted(status: Status) {
    const wanted = status.wanted
    const report = wanted.arrest
      ? 'Arresting · Move away'
      : wanted.spotted
        ? wanted.tier === 1
          ? 'Patrol closing in'
          : 'Break sight'
        : wanted.hiding
          ? 'Hiding'
          : 'Searching'
    const state = !wanted.spotted ? 'search' : wanted.arrest || wanted.tier >= 2 ? 'danger' : 'watch'
    const response = game.patrols.sleds.some((sled) => sled.rider) ? 'Snow patrol' : tiers[wanted.tier]
    set(
      '#alert',
      wanted.tier
        ? `<div class="alert ${state}"><div>${icon(wanted.spotted ? 'eye' : 'search')} ${response}<span>${wanted.tier}/${maxHeat}</span></div><div class="report">${report}</div><div class="reason">${wanted.reason}</div>${wanted.spotted && !wanted.arrest ? '' : '<i></i>'}</div>`
        : wanted.cleared
          ? '<div class="clear">Patrol clear</div>'
          : '',
    )
    $('#alert').style.setProperty('--progress', String(wanted.arrest || wanted.progress))
  }

  function updateVitals(status: Status) {
    const rail = $('#slots')
    if (status.preview > 0) set('#slots', slots(player, status.lockedSlot))
    rail.style.opacity = String(clamp(status.preview * 5))
    $('#help').style.visibility = status.preview > 0 ? 'hidden' : ''
    set(
      '#vitals',
      `<div class="canes">${Array.from({ length: maxHeat }, (_, index) => `<span style="opacity:${index < player.heat ? 1 : 0.29}">${icon('cane')}</span>`).join('')}</div><div class="health">${icon('heart')} ${round(player.hp)} <i style="--hp:${player.hp}%"></i></div><div>${icon('gift')}  ${player.bag}/${game.capacity()} Gifts　${icon('bolt')} ${boltBalance(player.credits)}</div>`,
    )
    $('#danger').style.opacity = String(status.flash * 2)
    $('#cross').className = status.fatalHit
      ? 'fatal'
      : status.hit
        ? 'hit'
        : status.switching || status.reload
          ? 'busy'
          : player.weapon >= 0
            ? 'armed'
            : ''
    const prompts = []
    if (status.prompt && !status.engine) prompts.push(bind('Interact') + ' ' + status.prompt)
    if (status.bankableCargo)
      prompts.push(bind('Deposit') + ' Bank cargo · +' + boltBalance(status.bankableCargo))
    set('#interact', racing() ? '' : prompts.join('　'))
  }

  function gearTitle() {
    if (carryingTree(player.job)) return 'Christmas tree'
    if (player.ride === player.job?.treeRide) return 'Tree secured'
    if (player.weapon >= 0) return guns[player.weapon].name
    if (game.car()) return 'Snowmobile'
    if (player.mode === 'Skis') return player.twinTips ? 'Twin-tip Skis' : 'All-mountain Skis'
    if (player.mode === 'Boots') return player.bag ? 'Present' : 'Holstered'
    if (player.mode === 'Sled') return player.comet ? 'Comet sled' : 'Freighter sled'
    return player.mode
  }

  function gearDetail(status: Status, movement: string) {
    if (carryingTree(player.job)) return 'Both hands full'
    const { weapon, ammo, reserve } = player
    if (weapon < 0) {
      if (player.mode !== 'Boots') return movement
      return player.bag
        ? bind('Deposit') + ' Transfer or bank gifts'
        : bind('Holster') + ' Draw · 1–8 Select'
    }
    if (status.reload > 0) return 'Reloading · ' + Math.ceil(status.reload * 10) / 10 + 's'
    if (!ammo[weapon] && !reserve[weapon]) return 'Empty · Free Armory refill'
    const hint = ammo[weapon] ? '' : '　' + bind('Reload') + ' Reload'
    return ammo[weapon] + ' loaded　' + reserve[weapon] + ' reserve' + hint
  }

  function controlHints(status: Status, sliding: boolean) {
    if (carryingTree(player.job))
      return `${bind('Sprint')} Hurry　${bind('Map')} Map　${bind('Pause')} Pause`
    if (player.weapon >= 0 && (!sliding || player.weapon === Weapon.NorthStar)) {
      const action = player.weapon === Weapon.NorthStar ? `${scopeMagnification}× scope` : 'Aim'
      const gesture = player.settings.aimMode === 'toggle' ? 'Click' : 'Hold'
      return `${gesture} RMB ${action}　Wheel Switch　${bind('Reload')} Reload　${bind('Holster')} Holster　${bind('Inventory')} Gear`
    }
    if (status.engine)
      return `${bind('Forward')} Throttle　${bind('Left')}${bind('Right')} Steer　${bind('Back')} Reverse　${bind('Jump')} Brake　${bind('Interact')} Exit`
    if (sliding) {
      const lapHint = player.job?.id === Mission.ParkSession && player.mode === 'Skis' && !player.heat
        ? bind('Recall') + ' New lap　' : ''
      return `${bind('Left')}${bind('Right')} Carve　${bind('Back')} Brake　${bind('Jump')} Jump　${bind(player.mode)} Boots　${lapHint}${bind('Pause')} Pause`
    }
    const lodgeHint = player.heat ? '' : bind('Recall') + ' Lodge　'
    return `${bind('Skis')} Skis　${bind('Sled')} Sled　${bind('Map')} Map　${bind('Inventory')} Gear　${bind('Jax')} Jax　${lodgeHint}${bind('Pause')} Pause`
  }

  function updateGear(status: Status) {
    const sliding = player.mode === 'Skis' || player.mode === 'Sled'
    const surfaceLabel = status.grinding
      ? 'Rail slide'
      : status.air && sliding ? 'Airborne' : surface(player.x, player.z)
    const movement = displayUnits[player.settings.units].speed(status.speed) + ' · ' + surfaceLabel

    const title = gearTitle()
    const detail = gearDetail(status, movement)
    const stance = status.ridingSwitch ? 'Switch' : ''
    const extra = game.car()
      ? 'Hull ' + game.car().hp + '% · Cargo ' + game.car().load + '/' + game.cargoLimit()
      : sliding && player.weapon >= 0
        ? (stance || player.mode) + ' · ' + movement
        : stance
    const tach = status.engine
      ? `<div class="tach"><span><i style="width:${round(100 * status.engine.rev)}%"></i></span>${status.air ? 'Airborne' : (tachometer.idle + round(status.engine.rev * tachometer.range)) * tachometer.stepRpm + ' rpm'}</div>`
      : ''
    const cargoHint = game.car()?.load && !status.bankableCargo && !player.job
      ? '<div>Bank cargo at the lodge garage</div>'
      : ''
    set('#gear', `<b>${title}</b><div>${detail}</div>${tach}${extra}${cargoHint}`)

    set('#help', controlHints(status, sliding))
  }
  function updateRadar() {
    set('#loc', districts[district(player.x, player.z)] + ' · ' + clock(player))
    if (player.elapsed - lastRadarTime > radarRefreshSeconds || lastRadarTime < 0) {
      map($('#radar canvas') as HTMLCanvasElement, game, true)
      lastRadarTime = player.elapsed
    }
  }
  function updateLabels(status: Status) {
    if (racing()) return set('#labels', '')
    let labels = '',
      goals = game.goals().sort((first, second) => dist(first, player) - dist(second, player)),
      focus = goals[0]
    function label(point: Point, name: string, height: number, mark = false, sign = false) {
      let distance = dist(point, player),
        angle = wrap(toward(player, point) - player.yaw),
        dy = ground(point.x, point.z) + height - status.eye
      const scale = innerHeight / (2 * Math.tan(status.fov * 0.5))
      let z = distance * cos(angle) * cos(player.pitch) - dy * sin(player.pitch)
      let x = innerWidth / 2 + (scale * distance * sin(angle)) / z,
        y =
          innerHeight / 2 -
          (scale * (dy * cos(player.pitch) + distance * cos(angle) * sin(player.pitch))) / z
      let off = z <= 0 || x < 64 || x > innerWidth - 64
      if (!mark && (off || y < 0 || y > innerHeight || distance < 2)) return
      if (off) x = angle < 0 ? 72 : innerWidth - 72
      labels += `<span class="${mark ? 'target' : name === 'Jax' ? 'dogTag' : sign ? 'sign' : 'marker'}" style="left:${round(x)}px;top:${round(off ? innerHeight * 0.46 : clamp(y, 100, innerHeight - 76))}px">${off && angle < 0 ? '◀ ' : ''}${name}${!sign ? ' · ' + displayUnits[player.settings.units].distance(distance) : ''}${off && angle > 0 ? ' ▶' : ''}</span>`
    }
    if (dist(player, game.jax.pos) < 10 && !status.engine && player.weapon < 0 && status.speed < 7)
      label(game.jax.pos, 'Jax', player.jaxFollowing ? 1.04 : 1.28, false, true)
    if (focus) label(focus, focus.label, 3.3, true)
    const tracked = status.trackedFacility
    if (tracked && dist(player, pt(tracked)) > facilityRange) {
      const caption = tracked === 'locker' ? 'Armory · Free ammo' : 'Sleighbucks · Heal'
      label(pt(tracked), caption, 2.65, true)
    }

    for (const item of game.world.things) {
      const door = item.kind === 'door'
      const distance = dist(player, item)
      if (distance >= (door ? 32 : 19) || item.id === focus?.id || item.id === tracked) continue
      if (item.id === 'locker' && (distance < facilityRange || player.z > -317)) continue
      if (item.id === 'sleighbucks') {
        if (distance > facilityRange && distance < 7)
          label(item, 'Hot cocoa · ' + playerHealth.drinkCost + ' bolt', 2.55, false, true)
        continue
      }
      if (door && item.id === 'Sleighbucks' && tracked === 'sleighbucks') continue
      if (door || item.kind === 'facility' || item.kind === 'lift')
        label(item, item.name, door ? 3.75 : 2.65, false, door)
    }
    set('#labels', labels)
  }
  return () => {
    const status = game.status
    hud.classList.toggle('scoped', status.scoped)
    updateTask()
    updateWanted(status)
    updateVitals(status)
    updateGear(status)
    updateRadar()
    if (!status.scoped) updateLabels(status)
  }
}
