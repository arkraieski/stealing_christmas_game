import { tiers } from './patrol'
import { type Game } from './game'
import {
  type Save,
  ops,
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
  positions,
  run,
  rows,
  cols,
  surface,
  guns,
  type Point,
} from './valley'

export const $ = (s: string) => document.querySelector(s) as HTMLElement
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
  const txt = (y: number, c: string, text: string, w: number, x: number, size: number) =>
    `<text x="${x}" y="${y}" textLength="${w}" lengthAdjust="spacingAndGlyphs" font-size="${size}" fill="${c}">${text}</text>`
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
export const keyName = (s: string) =>
  s.startsWith('Arrow')
    ? s.slice(5)
    : s.replace('Key', '').replace('Digit', '').replace('Left', '').replace('Right', '')
export const key = (s: string) => `<kbd>${keyName(s)}</kbd>`
export const clock = (s: Save) =>
  [floor(s.hour), floor(s.hour * 60) % 60].map((n) => ('0' + n).slice(-2)).join(':')
export function map(c: HTMLCanvasElement, g: Game, mini = false, view = { x: 0, z: -76, zoom: 1 }) {
  let s = g.s,
    b = c.getContext('2d')!,
    w = c.width,
    h = c.height,
    k = mini ? w / 150 : (w / 500) * view.zoom
  b.save()
  b.clearRect(0, 0, w, h)
  b.fillStyle = '#102438'
  b.fillRect(0, 0, w, h)
  b.translate(w / 2, h / 2)
  b.scale(k, -k)
  if (mini) b.rotate(s.yaw)
  b.translate(mini ? -s.x : -view.x, mini ? -s.z : -view.z)
  function line(points: number[][], color: string, size: number) {
    b.beginPath()
    for (let [x, z] of points) b.lineTo(x, z)
    b.strokeStyle = color
    b.lineWidth = size
    b.stroke()
  }
  function dot(x: number, z: number, r: number, c: string) {
    b.beginPath()
    b.arc(x, z, r, 0, 7)
    b.fillStyle = c
    b.fill()
  }
  function text(x: number, z: number, str: string, c = '#edfaff', size = 8) {
    b.save()
    b.translate(x, z)
    b.scale(1, -1)
    b.font = 'bold ' + (size * 1.32) / Math.sqrt(view.zoom) + 'px Barlow'
    b.textAlign = 'center'
    b.strokeStyle = '#081826'
    b.lineWidth = 2.8
    b.strokeText(str, 0, 0)
    b.fillStyle = c
    b.fillText(str, 0, 0)
    b.restore()
  }
  b.fillStyle = '#1f3e53'
  b.fillRect(-225, -350, 450, 296)
  for (let i = -350; i < -56; i += 14)
    line(
      Array.from({ length: 51 }, (_, n) => [n * 10 - 250, i + 8 * sin(n * 0.49 + i * 0.02)]),
      '#33546d',
      0.68,
    )
  for (let a of g.world.trunks) dot(a.x, a.z, 2.7, '#1b3644')
  for (let z of rows)
    line(
      [
        [-177, z],
        [178, z],
      ],
      '#5b7185',
      9,
    )
  for (let x of cols)
    line(
      [
        [x, -38],
        [x, 164],
      ],
      '#5b7185',
      9,
    )
  for (let i = 0; i < 4; i++)
    line(
      Array.from({ length: 128 }, (_, n) => [run(i, -46 - 2 * n), -46 - 2 * n]),
      ['#6beaa9', '#4699f4', '#aeb6c9', '#bf91ef'][i],
      3,
    )
  line(
    [
      [-18, -312],
      [-18, -38],
    ],
    '#ffe9b2',
    1.8,
  )
  b.beginPath()
  b.ellipse(-151, 136, 68, 47, 0, 0, 7)
  b.fillStyle = '#378bbb'
  b.fill()
  for (let a of g.world.buildings) {
    b.fillStyle = '#91a8ac'
    b.fillRect(a.x - a.w / 2, a.z - a.d / 2, a.w, a.d)
  }
  b.setLineDash([4, 3])
  for (let path of [
    [
      [-220, -54],
      [220, -54],
    ],
    [
      [-75, -54],
      [-75, 190],
    ],
    [
      [90, -54],
      [90, 190],
    ],
    [
      [-220, 81],
      [90, 81],
    ],
  ])
    line(path, '#bdd7d68c', 0.75)
  b.setLineDash([])
  for (let a of g.world.things)
    if (a.m?.isEnabled() && (a.kind === 'gift' || g.up(6)))
      dot(a.x, a.z, mini ? 1.7 : 2.3, a.kind === 'gift' ? '#ef5473' : '#f6b465')
  const locker = pt('locker')
  if (!mini || g.status.trackingArmory) {
    dot(locker.x, locker.z, mini ? 3.7 : 4.4, '#0c2430')
    const dx = mini ? 2.5 : 3
    line(
      [
        [locker.x - dx, locker.z],
        [locker.x + dx, locker.z],
      ],
      '#66ffe0',
      2,
    )
    line(
      [
        [locker.x, locker.z - dx],
        [locker.x, locker.z + dx],
      ],
      '#66ffe0',
      2,
    )
    if (!mini) text(locker.x - 52, locker.z, 'Armory', '#66ffe0', 8)
  }
  const dog = g.jax.pos
  dot(dog.x, dog.z, mini ? 2.25 : 3.8, '#0e2733')
  dot(dog.x, dog.z, mini ? 1.55 : 2.7, '#65fed2')
  if (!mini) text(dog.x, dog.z + 5, 'Jax', '#65fed2', 6)
  for (let a of s.cars) dot(a.x, a.z, mini ? 2 : 3, '#64e4ff')
  const wanted = g.status.wanted
  if (s.search && !wanted.spotted && wanted.tier >= 1) {
    const { x, z } = s.search
    dot(x, z, wanted.radius, '#ffb94b38')
    b.strokeStyle = '#ffca69'
    b.lineWidth = mini ? 1.25 : 0.85
    b.setLineDash([3, 2])
    b.stroke()
    b.setLineDash([])
    line(
      [
        [x - 2, z - 2],
        [x + 2, z + 2],
      ],
      '#ffd481',
      1.5,
    )
    line(
      [
        [x - 2, z + 2],
        [x + 2, z - 2],
      ],
      '#ffd481',
      1.5,
    )
  }
  if (g.up(6) || wanted.tier >= 1)
    for (const a of g.world.people) {
      if (a.kind !== 'Patrol' || !a.m.isEnabled()) continue
      const sees = g.patrols.watching.has(a)
      const color = sees ? '#ff3c56' : wanted.tier ? '#ffc356' : '#ec7892'
      const direction = Math.PI / 2 - a.m.rotation.y
      if (mini && wanted.tier) {
        b.beginPath()
        b.moveTo(a.x, a.z)
        b.arc(a.x, a.z, 14, direction - 0.78, direction + 0.78)
        b.closePath()
        b.fillStyle = color + '55'
        b.fill()
      }
      dot(a.x, a.z, mini ? 3.05 : 3.7, '#0c172b')
      dot(a.x, a.z, mini ? 2.1 : 2.65, color)
    }
  if (!mini) {
    for (let id of [
      'hq',
      'lift',
      'market',
      'mall',
      'tree',
      'station',
      'ice',
      'toys',
      'homes',
      'auto',
      'sled',
      'cache',
    ]) {
      let [x, z, name] = positions[id]
      text(
        x,
        z + (id === 'market' ? -23 : id === 'tree' ? 4 : id === 'ice' ? 12 : id === 'homes' ? 16 : 0),
        name,
        id === 'hq' ? '#bfff50' : '#fff',
        9,
      )
    }
    for (let [x, str] of [
      [0, 'Easy'],
      [-51, 'Park'],
      [56, 'Expert'],
      [-111, 'Ghost'],
    ] as const)
      text(x, -152, str, '#ccdeff')
  }
  for (let t of g.goals()) {
    dot(t.x, t.z, mini ? 3.4 : 5.5, '#ffd047')
    dot(t.x, t.z, 1.6, '#011725')
  }
  b.translate(s.x, s.z)
  b.rotate(s.mode === 'Skis' || s.mode === 'Sled' || s.mode === 'Drive' ? -g.status.heading : -s.yaw)
  b.beginPath()
  let n = mini ? 4 : 7
  b.moveTo(0, n * 1.5)
  b.lineTo(-n, -n)
  b.lineTo(0, -n * 0.6)
  b.lineTo(n, -n)
  b.closePath()
  b.lineWidth = 1.5
  b.strokeStyle = '#000'
  b.stroke()
  b.fillStyle = '#c2ff46'
  b.fill()
  b.restore()
}
// Side profiles follow the silhouettes and slot colours of the seven models.
const profiles = [
  'M2 10H18V7H25V9H36V19H25V21H15L11 27H5L8 20H2ZM37 8H43V20H37ZM21 7A5 5 0 0 1 31 7Z',
  'M7 5H38V12H18L15 16L12 27H4L9 12H6ZM18 14H25L23 19H16V17H22L23 16H18Z',
  'M1 14L13 9H43V13H25V15H17L10 17L2 24ZM25 15H39V18H25Z',
  'M1 10H9L14 8H30V11H41V13H45V15H30V17H24L27 24L22 26L19 17H17L14 24H9L12 16H9L1 20ZM16 4H26V7H16Z',
  'M1 12H28L35 2H39L34 12H41V10L46 14L41 18V16H34L39 27H35L28 16H19L15 24H9L12 16H1Z',
  'M1 10H9L14 7H35V17H28A7 7 0 1 1 14 17H12L8 24H2L6 16H1ZM36 6H42V18H36Z',
  'M2 9H8V6H33V20H19L14 26H6L9 20H2ZM35 4H43V22H35ZM13 1H24V5H13Z',
]
function slots(s: Save, locked: number) {
  const active = locked >= 0 ? locked : s.weapon
  const label = active < 0 ? 'Holstered' : guns[active].name + (locked >= 0 ? ' · Locked' : '')
  return (
    '<div class="slotTitle">' +
    label +
    '</div><div class="rail">' +
    guns
      .map((gun, i) => {
        const owned = s.owned.includes(i)
        const color = '#' + gun.color.toString(16).padStart(6, '0')
        return `<div class="slot${i === active ? ' selected' : ''}${owned ? '' : ' locked'}" style="--accent:${color}"><span>${i + 1}</span><svg viewBox="0 0 46 28" fill="currentColor"><path d="${profiles[i]}"/></svg><small>${owned ? s.ammo[i] + ' / ' + s.reserve[i] : '–'}</small></div>`
      })
      .join('') +
    '</div>'
  )
}
export function makeHUD(g: Game) {
  const s = g.s,
    h = $('#hud')
  h.innerHTML = `<div id="task" class="tag"></div><div id="stats"><div id="alert"></div><div id="vitals"></div></div><div id="slots"></div><div id="danger"></div><div id="cross"></div><div id="labels"></div><div id="interact"></div><div id="radar"><canvas width="360" height="360"></canvas><div id="loc"></div></div><div id="gear"></div><div id="help"></div>`
  let last = -1
  const set = (id: string, str: string) => {
    const a = $(id)
    if (a.dataset.v !== str) {
      a.innerHTML = str
      a.dataset.v = str
    }
  }
  return () => {
    let j = s.job,
      k = s.settings.keys,
      t = g.status
    const bind = (name: string) => key(k[name])
    set(
      '#task',
      `<b>${bind('Operations')} ${j ? ops[j.id][0] : 'Operations'} ${j?.time ? ' · ' + Math.ceil(j.time) + 's' : ''}</b><div>${j && [1, 2, 5, 11, 13, 8].includes(j.id) && j.step >= [0, 3, 2, 0, 0, 3, 0, 0, 3, 0, 0, 4, 0, 1][j.id] ? g.goals()[0]?.label : g.objective()}</div>`,
    )
    const w = t.wanted
    const report = w.arrest
      ? 'Arresting · Move away'
      : w.spotted
        ? w.tier === 1
          ? 'Patrol closing in'
          : 'Break sight'
        : w.hiding
          ? 'Hiding'
          : 'Searching'
    const state = !w.spotted ? 'search' : w.arrest || w.tier >= 2 ? 'danger' : 'watch'
    set(
      '#alert',
      w.tier
        ? `<div class="alert ${state}"><div>${icon(w.spotted ? 'eye' : 'search')} ${tiers[w.tier]}<span>${w.tier}/5</span></div><div class="report">${report}<span>${w.spotted ? '' : w.remaining + 's'}</span></div><div class="reason">${w.reason}</div>${w.spotted && !w.arrest ? '' : '<i></i>'}</div>`
        : w.cleared
          ? '<div class="clear">Patrol clear</div>'
          : '',
    )
    $('#alert').style.setProperty('--progress', String(w.arrest || w.progress))
    const rail = $('#slots')
    if (t.preview > 0) set('#slots', slots(s, t.lockedSlot))
    rail.style.opacity = String(clamp(t.preview * 5))
    $('#help').style.visibility = t.preview > 0 ? 'hidden' : ''
    set(
      '#vitals',
      `<div class="canes">${Array.from({ length: 5 }, (_, i) => `<span style="opacity:${i < s.heat ? 1 : 0.29}">${icon('cane')}</span>`).join('')}</div><div class="health">${icon('heart')} ${round(s.hp)} <i style="--hp:${s.hp}%"></i></div><div>${icon('gift')}  ${s.bag}/${g.capacity()} Gifts　${icon('bolt')} ${s.credits} Bolts</div>`,
    )
    $('#danger').style.opacity = String(t.flash * 2)
    $('#cross').className = t.fatalHit
      ? 'fatal'
      : t.hit
        ? 'hit'
        : t.switching || t.reload
          ? 'busy'
          : s.weapon >= 0
            ? 'armed'
            : ''
    set('#interact', t.prompt && !t.engine ? bind('Interact') + ' ' + t.prompt : '')
    const sliding = s.mode === 'Skis' || s.mode === 'Sled'
    const title =
      s.weapon >= 0
        ? guns[s.weapon].name
        : g.car()
          ? 'Snowmobile'
          : s.mode === 'Boots'
            ? s.bag
              ? 'Present'
              : 'Holstered'
            : s.mode === 'Sled'
              ? s.comet
                ? 'Comet sled'
                : 'Freighter sled'
              : s.mode
    const movement = round(t.speed * 3.6) + ' km/h · ' + surface(s.x, s.z)
    const detail =
      s.weapon >= 0
        ? t.reload > 0
          ? 'Reloading · ' + Math.ceil(t.reload * 10) / 10 + 's'
          : !s.ammo[s.weapon] && !s.reserve[s.weapon]
            ? 'Empty · Free Armory refill'
            : s.ammo[s.weapon] +
              ' loaded　' +
              s.reserve[s.weapon] +
              ' reserve' +
              (!s.ammo[s.weapon] ? '　' + bind('Reload') + ' Reload' : '')
        : s.mode === 'Boots'
          ? s.bag
            ? bind('Deposit') + ' Transfer · ' + bind('Drop') + ' Return'
            : bind('Holster') + ' Draw · 1–7 Select'
          : movement
    const extra = g.car()
      ? 'Hull ' + g.car().hp + '% · Cargo ' + g.car().load + '/' + g.cargoLimit()
      : sliding && s.weapon >= 0
        ? s.mode + ' · ' + movement
        : ''
    const tach = t.engine
      ? `<div class="tach"><span><i style="width:${round(100 * t.engine.rev)}%"></i></span>${t.air ? 'Airborne' : (16 + round(t.engine.rev * 66)) * 100 + ' rpm'}</div>`
      : ''
    set('#gear', `<b>${title}</b><div>${detail}</div>${tach}${extra}`)
    set(
      '#help',
      s.weapon >= 0 && !sliding
        ? 'Wheel Switch　' +
            bind('Reload') +
            ' Reload　' +
            bind('Holster') +
            ' Holster　' +
            bind('Inventory') +
            ' Gear'
        : t.engine
          ? bind('Forward') +
            ' Throttle　' +
            bind('Left') +
            bind('Right') +
            ' Steer　' +
            bind('Back') +
            ' Reverse　' +
            bind('Jump') +
            ' Brake　' +
            bind('Interact') +
            ' Exit'
          : s.mode === 'Skis' || s.mode === 'Sled'
            ? bind('Left') +
              bind('Right') +
              ' Carve　' +
              bind('Back') +
              ' Brake　' +
              bind('Jump') +
              ' Jump　' +
              (s.mode === 'Skis' ? bind('Skis') : bind('Sled')) +
              ' Boots　' +
              bind('Pause') +
              ' Pause'
            : bind('Skis') +
              ' Skis　' +
              bind('Sled') +
              ' Sled　' +
              bind('Map') +
              ' Map　' +
              bind('Inventory') +
              ' Gear　' +
              bind('Jax') +
              ' Jax　' +
              bind('Recall') +
              ' Lodge　' +
              bind('Pause') +
              ' Pause',
    )
    set('#loc', districts[district(s.x, s.z)] + ' · ' + clock(s))
    if (s.elapsed - last > 0.08 || last < 0) {
      map($('#radar canvas') as HTMLCanvasElement, g, true)
      last = s.elapsed
    }
    let labels = '',
      goals = g.goals().sort((a, b) => dist(a, s) - dist(b, s)),
      focus = goals[0]
    function label(a: Point, name: string, height: number, mark = false, sign = false) {
      let d = dist(a, s),
        angle = wrap(toward(s, a) - s.yaw),
        dy = ground(a.x, a.z) + height - t.eye
      const scale = innerHeight / (2 * Math.tan(t.fov * 0.5))
      let z = d * cos(angle) * cos(s.pitch) - dy * sin(s.pitch)
      let x = innerWidth / 2 + (scale * d * sin(angle)) / z,
        y = innerHeight / 2 - (scale * (dy * cos(s.pitch) + d * cos(angle) * sin(s.pitch))) / z
      let off = z <= 0 || x < 64 || x > innerWidth - 64
      if (!mark && (off || y < 0 || y > innerHeight || d < 2)) return
      if (off) x = angle < 0 ? 72 : innerWidth - 72
      labels += `<span class="${mark ? 'target' : name === 'Jax' ? 'dogTag' : sign ? 'sign' : 'marker'}" style="left:${round(x)}px;top:${round(off ? innerHeight * 0.46 : clamp(y, 100, innerHeight - 76))}px">${off && angle < 0 ? '◀ ' : ''}${name}${!sign ? ' · ' + round(d) + 'm' : ''}${off && angle > 0 ? ' ▶' : ''}</span>`
    }
    if (dist(s, g.jax.pos) < 10 && !t.engine && s.weapon < 0 && t.speed < 7)
      label(g.jax.pos, 'Jax', s.jaxFollowing ? 1.04 : 1.28, false, true)
    if (focus) label(focus, focus.label, 3.3, true)
    const locker = pt('locker')
    if (t.trackingArmory && dist(s, locker) > 3.6) label(locker, 'Armory · Free ammo', 2.65, true)

    for (let a of g.world.things) {
      if (
        dist(s, a) < (a.kind === 'door' ? 32 : 19) &&
        ['facility', 'door', 'lift'].includes(a.kind) &&
        a.id !== focus?.id &&
        !(a.id === 'locker' && (t.trackingArmory || dist(s, locker) < 3.6 || s.z > -317))
      )
        label(a, a.name, a.kind === 'door' ? 3.75 : 2.65, false, a.kind === 'door')
    }
    if (!j && !s.waypoint && !t.trackingArmory && s.z < -200) label(pt('tree'), 'Starfall Square', 79)
    set('#labels', labels)
  }
}
