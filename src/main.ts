import { snowAudio } from './sound'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import {
  fresh,
  defaults,
  ops,
  Upgrade,
  Weapon,
  holstered,
  facilityRange,
  playerHealth,
  districts,
  weatherNames,
  upgrades,
  guns,
  dist,
  pt,
  clamp,
  district,
} from './valley'
import { renderer } from './render'
import { build, underRoof } from './world'
import {
  createGame, type Defeat, type Game, avg, cheerLabel, read, locked, missionPay, raceTarget, raceTime, theft,
} from './game'
import { $, logo, key, icon, makeHUD, clock, boltBalance } from './ui'
import { attachAtlas } from './atlas'
import { maxHeat } from './patrol'
import { wheelStepPixels } from './weapons'

const timing = { noticeMs: 3200, loadRetryMs: 120, initDelayMs: 150, maxFrameSeconds: 0.086 }
const titleActions = ['play', 'Controls', 'Settings']
const settingsKey = 'frost-options'
const snowMotion = {
  pool: 1100,
  menuCount: 95,
  weatherCounts: [155, 0, 500, 55, 1050],
  windThreshold: 700,
  menuFall: 0.023,
  fall: 0.11,
  menuDrift: 0.011,
  drift: 0.035,
  strongWind: 0.46,
}

const canvas = $('#world') as HTMLCanvasElement,
  menu = $('#menu'),
  snow = $('#snow') as HTMLCanvasElement,
  snowContext = snow.getContext('2d')!
let failed = false
let game: Game,
  engine: ReturnType<typeof renderer> & { world: ReturnType<typeof build> },
  hud: () => void,
  screen = 'Title',
  active = false,
  notice = 0,
  rebind = '',
  titleIndex = 0,
  requestingLock = false,
  manual = read('manual'),
  auto = read(),
  state = auto || fresh()
try {
  state.settings = JSON.parse(localStorage.getItem(settingsKey) || 'null') || state.settings
} catch {}
function loadSettings() {
  state.settings = { ...defaults, ...state.settings }
  delete state.settings.keys.Drop
  if (!state.settings.keys.Jax) {
    // Respect any earlier custom binding that already uses J.
    state.settings.keys.Jax =
      ['KeyJ', 'KeyB', 'KeyN', 'KeyY', 'KeyU', 'KeyL'].find(
        (code) => !Object.values(state.settings.keys).includes(code),
      ) ?? 'KeyJ'
  }
}
loadSettings()
const audio = snowAudio()
function toast(msg: string, outcome?: Defeat) {
  const element = $('#toast')
  element.textContent = msg
  if (outcome) {
    const title = document.createElement('strong')
    title.textContent = outcome
    element.prepend(title)
    element.dataset.outcome = outcome
  } else delete element.dataset.outcome
  element.classList.add('show')
  clearTimeout(notice)
  notice = window.setTimeout(() => element.classList.remove('show'), timing.noticeMs)
}
function resize() {
  snow.width = innerWidth
  snow.height = innerHeight
  if (engine) {
    engine.engine.setHardwareScalingLevel(
      [1.56, 1, 1 / Math.min(1.5, devicePixelRatio)][state.settings.quality],
    )
    engine.engine.resize()
  }
}
window.addEventListener('resize', resize)
resize()
const flakes = Array.from({ length: snowMotion.pool }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: Math.random(),
  opacity: Math.random(),
}))
function snowfall(dt: number) {
  const { width, height } = snow
  snowContext.clearRect(0, 0, width, height)
  if (state.settings.reduced || (!screen && underRoof(game.world, state))) return
  const flakeCount = screen ? snowMotion.menuCount : snowMotion.weatherCounts[state.weather]
  const fallSpeed = screen ? snowMotion.menuFall : snowMotion.fall
  const drift =
    flakeCount > snowMotion.windThreshold
      ? snowMotion.strongWind
      : screen
        ? snowMotion.menuDrift
        : snowMotion.drift
  snowContext.fillStyle = '#fff'
  for (let index = 0; index < flakeCount; index++) {
    const flake = flakes[index]
    flake.y = (flake.y + dt * fallSpeed * (0.55 + flake.size * 2)) % 1
    flake.x = (flake.x + dt * drift * (0.65 + flake.size) + 1) % 1
    snowContext.globalAlpha = 0.16 + flake.opacity * 0.66
    snowContext.beginPath()
    snowContext.ellipse(
      width * flake.x,
      height * flake.y,
      0.46 + 1.86 * flake.size * flake.size,
      0.55 + 2.09 * flake.size * flake.size,
      0,
      0,
      7,
    )
    snowContext.fill()
  }
}
function lock() {
  if (document.pointerLockElement === canvas || requestingLock || !canvas.requestPointerLock) return
  requestingLock = true
  const failed = () => {
    requestingLock = false
    if (!screen) toast('Move mouse to look · 1–8 to draw · P to pause')
  }
  try {
    canvas.requestPointerLock()?.catch(failed)
  } catch {
    failed()
  }
}
document.addEventListener('pointerlockerror', () => {
  requestingLock = false
})
function play() {
  if (failed) {
    toast('WebGL 2 is required for the game')
    return
  }
  // Request both while the play/resume gesture still has browser activation.
  audio.start(state.settings.volume)
  lock()
  if (!engine) {
    toast('Loading Frostfall…')
    const source = screen
    setTimeout(() => {
      if (screen === source) play()
    }, timing.loadRetryMs)
    return
  }
  if (!game) {
    game = createGame(engine.world, engine, state, open, toast, audio.cue)
    hud = makeHUD(game)
  }
  if (!active && !auto) toast('Q for skis · W to push off · Tab for operations')
  if ($('#toast').textContent === 'Loading Frostfall…') $('#toast').classList.remove('show')
  active = true
  screen = ''
  document.body.className = 'playing'
  menu.innerHTML = ''
  menu.hidden = true
  canvas.focus()
  game.save()
}
const button = (id: string, name: string, style = '', disabled = false) =>
  `<button data-do="${id}" class="${style}"${disabled ? ' disabled' : ''}>${name}</button>`
const close = () => (active ? play() : open('Title'))
function title() {
  menu.innerHTML = `<main class="title">${logo()}<nav>
 ${button('play', icon('play') + '<span>' + (auto ? 'Continue' : 'Play Game') + '</span>' + icon('arrow'), 'primary')}
 ${button('Controls', icon('controls') + 'Controls')}${button('Settings', icon('settings') + 'Settings')}
 </nav></main><footer>${key('↑')}${key('↓')} Navigate　 ${key('Enter')} Select</footer>`
  titleIndex = 0
  highlight()
}
function highlight() {
  Array.from(menu.querySelectorAll('nav button')).forEach((control, index) =>
    control.classList.toggle('chosen', index === titleIndex),
  )
}
function victory() {
  const jobs = new Set(state.history).size
  $('#toast').classList.remove('show')
  menu.innerHTML = `<section class="victory" aria-labelledby="victoryTitle">
    <div class="winBanner">Frostfall Valley</div>
    <h1 id="victoryTitle">Christmas <strong>stolen!</strong></h1>
    <p>You win. All ${districts.length} districts have gone dark.</p>
    <dl>
      <div><dt>Global cheer</dt><dd>0%</dd></div>
      <div><dt>Jobs cleared</dt><dd>${jobs} / ${ops.length}</dd></div>
      <div><dt>Bolts</dt><dd>${icon('bolt')} ${state.credits}</dd></div>
    </dl>
    <div class="winActions">
      ${button('play', 'Keep playing ' + icon('arrow'), 'bright')}
      ${button('quit', 'Save &amp; exit to title')}
    </div>
  </section>`
  menu.querySelector<HTMLButtonElement>('.bright')!.focus()
}
const info = (name: string, value: string | number) =>
  `<div class="row"><span>${name}</span><strong>${value}</strong></div>`
function settings() {
  const options = state.settings
  function choice(id: 'quality' | 'aimMode' | 'units', label: string, choices: Record<string, string>) {
    const items = Object.entries(choices)
      .map(([value, name]) =>
        `<option value="${value}" ${String(options[id]) === value ? 'selected' : ''}>${name}</option>`,
      )
      .join('')
    return `<label class="row">${label}<select id="${id}">${items}</select></label>`
  }
  return (
    '<h2>Settings</h2>' +
    choice('quality', 'Graphics quality', { 0: 'Performance', 1: 'Balanced', 2: 'High' }) +
    choice('aimMode', 'Aim down sights (ADS)', { hold: 'Hold right click', toggle: 'Toggle on click' }) +
    choice('units', 'Distance &amp; speed', { metric: 'Metric (m, km/h)', imperial: 'Imperial (ft, mph)' }) +
    (['sensitivity', 'fov'] as const)
      .map(
        (setting, index) =>
          `<label class="row">${index ? 'Field of view' : 'Mouse sensitivity'}<span><input type="range" id="${setting}" min="${index ? 55 : 0.2}" max="${index ? 104 : 3}" step="${index ? 1 : 0.1}" value="${options[setting]}"><output>${options[setting]}</output></span></label>`,
      )
      .join('') +
    `<label class="row">Sound effects<span><input type="range" id="volume" min="0" max="100" step="1" value="${options.volume}"><output>${options.volume}</output></span></label>` +
    (['reduced', 'bob', 'roll', 'shake', 'speedFov'] as const)
      .map(
        (setting, index) =>
          `<label class="row">${['Reduced motion', 'Head bob', 'Camera banking', 'Impact shake', 'Speed-based field of view'][index]}<input type="checkbox" id="${setting}" ${options[setting] ? 'checked' : ''}></label>`,
      )
      .join('') +
    button('Controls', 'Edit controls', 'bright')
  )
}
function controls() {
  return (
    `<h2>Controls</h2><p>Move the mouse to look. Once armed, left click to fire. ${state.settings.aimMode === 'toggle' ? 'Right click to aim, then click again to stop aiming.' : 'Hold right click to aim.'} On skis, sleds and snowmobiles, steer with A/D and middle click to face forward. Space brakes the snowmobile. Hold S to reverse. Scroll or use 1–8 to equip. Press ${key(state.settings.keys.Holster)} to holster or draw your last weapon. Use ${key(state.settings.keys.Jax)} to call Jax or send him to the lair. Escape pauses. Select a binding to change it.</p><div class="binds">` +
    Object.entries(state.settings.keys)
      .map(([action, code]) =>
        button('bind-' + action, action + key(rebind === action ? 'Press…' : code)),
      )
      .join('') +
    '</div>' +
    button('resetKeys', 'Restore bindings', 'bright')
  )
}
function missions() {
  const wanted = state.heat > 0
  const instructions = wanted
    ? '<p class="missionLock">Lose the patrol to start, restart or replay a job. Resume play to escape.</p>'
    : '<p>Escape the patrol to collect pay for criminal jobs. Starting a job replaces your current one.</p>'
  const goal = state.christmasStolen
    ? 'Christmas stolen! You can keep playing and replay any unlocked job.'
    : 'Bring all six districts to 0% cheer to win. Replay jobs to lower cheer across the valley.'
  return (
    `<h2>Operations</h2><p class="campaignGoal">${goal}</p>
    ${instructions}
    <p>Stay below three canes to earn 1 bolt above base pay. Each banked gift adds 1 bolt.</p>` +
    ops
      .map((mission, missionId) => {
        const current = state.job?.id === missionId
        const { replay, base, replayPay } = missionPay(state, missionId)
        const action = current ? 'Restart' : replay ? 'Replay' : 'Start'
        const payout = replay
          ? 'Replay +' + boltBalance(base)
          : '+' + boltBalance(base) + ' · ' + replayPay + ' on replay'
        const unavailable = locked(state, missionId)
        const control = unavailable && !wanted
          ? '<small>Finish 5 unique jobs</small>'
          : button('job-' + missionId, action, 'bright', unavailable)
        const target = raceTarget(state, missionId)
        const limit = mission.timeLimit && target === undefined ? ' · ' + mission.timeLimit + 's' : ''
        const best = state.best[missionId]
        const record = target !== undefined
          ? 'Time to beat · ' + raceTime(target)
          : best ? 'Best time ' + best.toFixed(1) + 's' : ''
        return `<article class="${current ? 'current' : ''}"><div><h3>${replay ? '✓ ' : ''}${mission.name} <small>${payout}${limit}</small></h3><p>${mission.description}</p>${record}</div>${control}</article>`
      })
      .join('')
  )
}
function skiRack() {
  const pair = state.twinTips ? 'Twin tips' : 'All-mountain'
  const action = game.hasUpgrade(Upgrade.TwinTips)
    ? button('skis', state.twinTips ? 'Equip all-mountain' : 'Equip twin tips')
    : button('Workshop', 'Twin tips · ' + upgrades[Upgrade.TwinTips][2] + ' bolts')
  return info('Skis · ' + pair, action)
}
function inventory() {
  const atLocker = dist(state, pt('locker')) < facilityRange && !game.car()
  const atCafe = dist(state, pt('sleighbucks')) < facilityRange && !game.car()
  const interact = key(state.settings.keys.Interact)
  const directions = atLocker
    ? 'Close Inventory to use the Armory.'
    : state.heat
      ? 'Lose the patrol before using the lodge shortcut.'
      : 'Use ' + key(state.settings.keys.Recall) + ' to return to the lodge. Enter and turn right.'
  const { trackedFacility } = game.status
  const ammoMarker = atLocker
    ? ''
    : button('armory', trackedFacility === 'locker' ? 'Unmark' : 'Mark Armory', 'bright')
  const cafeMarker = atCafe
    ? ''
    : button('cocoa', trackedFacility === 'sleighbucks' ? 'Unmark' : 'Mark Sleighbucks', 'bright')
  const supply = `<div class="supply"><div><h3>Armory · Free ammo</h3><p>${directions} Press ${interact} to refill magazines and reserves.</p></div>${ammoMarker}</div>
    <div class="supply"><div><h3>Sleighbucks · Hot cocoa · ${playerHealth.drinkCost} bolt</h3><p>Press ${interact} at the counter in town to fully heal. ${state.heat ? 'Lose the patrol first.' : 'You need zero heat.'}</p></div>${cafeMarker}</div>`
  return (
    `<h2>Inventory</h2>${supply}${info('Jax · ' + (state.jaxFollowing ? 'Following' : 'At the lair'), button('jax', state.jaxFollowing ? 'Send to lair' : 'Call Jax'))}${info('Presents', state.bag + ' / ' + game.capacity())}${skiRack()}${info('Sled', (state.comet ? 'Comet · 5' : 'Freighter · 9') + ' extra slots　' + (game.hasUpgrade(Upgrade.CometSled) ? button('sled', 'Switch') : ''))}${info('Gift vault', state.stored + ' / ' + game.storeMax())}${info(
      'Snowmobile cargo',
      state.cars.reduce((total, vehicle) => total + vehicle.load, 0),
    )}<p>Press ${key(state.settings.keys.Deposit)} to transfer gifts at a snowmobile. At the lodge garage, the same key banks its cargo. Bank your sack separately at the lodge vault. Each gift earns one bolt, even when the vault is full. Presents respawn after two minutes. Witnesses report theft. Taking ${theft.alarmCount} presents in ${theft.windowSeconds} seconds triggers an alarm even without witnesses.</p><h3 class="weaponsTitle">Weapons</h3><p>Use ${key(state.settings.keys.Reload)} to move reserve ammo into your magazine.</p>` +
    guns
      .map((gun, slot) =>
        info(
          key(String(slot + 1)) + ' ' + gun.name,
          state.owned.includes(slot)
            ? state.ammo[slot] +
                ' loaded · ' +
                state.reserve[slot] +
                ' reserve　' +
                (game.car() || state.mode === 'Lift'
                  ? 'On foot only'
                  : button('equip-' + slot, state.weapon === slot ? 'Holster' : 'Draw'))
            : slot === Weapon.NorthStar ? 'Look among the pines off the Expert run' : 'Locked',
        ),
      )
      .join('')
  )
}
function workshop() {
  function item(index: number) {
    const [name, description, cost] = upgrades[index]
    const owned = index === Upgrade.TwinTips && !state.twinTips ? 'Owned' : 'Fitted'
    const action = game.hasUpgrade(index)
      ? owned
      : button('buy-' + index, cost + (cost === 1 ? ' bolt' : ' bolts'), 'bright')
    return `<article><div><h3>${name}</h3><p>${description}</p></div>${action}</article>`
  }
  return (
    '<h2>Workshop</h2><p>Buy permanent upgrades here. Earn bolts from jobs and discoveries, or bank presents for one bolt each.</p>' +
    item(Upgrade.TwinTips) +
    upgrades.map((_, index) => index === Upgrade.TwinTips ? '' : item(index)).join('')
  )
}
function garage() {
  const banking = game.atLodgeGarage()
    ? `Bank cargo here for one bolt per gift, or press ${key(state.settings.keys.Deposit)} on or beside a loaded snowmobile. Your sack stays with you.`
    : 'Take loaded snowmobiles to the lodge garage to bank gifts.'
  return (
    `<h2>Snowmobile garage</h2><p>${banking} Drive retrieves and repairs a snowmobile with its cargo.</p>` +
    state.cars
      .map((vehicle, index) =>
        info(
          districts[district(vehicle.x, vehicle.z)] +
            ' #' +
            (index + 1) +
            ' · ' +
            vehicle.hp +
            '% · ' +
            vehicle.load +
            ' cargo',
          (game.canBankCargo(vehicle)
            ? button('bank-' + index, 'Bank cargo · +' + boltBalance(vehicle.load), 'bright bankCargo')
            : '') +
            (state.job?.treeRide === index
              ? '<small>Tree secured · Collect in person</small>'
              : button('drive-' + index, 'Drive', 'bright')),
        ),
      )
      .join('')
  )
}
function pause() {
  const lodgeShortcut = state.heat
    ? '<button disabled>Return to lodge · Lose the patrol first</button>'
    : button('home', 'Return to lodge')
  return `<h2>Paused</h2><div class="stack">${button('play', 'Resume', 'bright')}${button('Operations', 'Operations')}${button('Map', 'World map')}${button('Settings', 'Settings')}${button('Controls', 'Controls')}${button('save', 'Save checkpoint')}${manual ? button('load', 'Load checkpoint') : ''}${lodgeShortcut}${button('quit', 'Save & exit to title')}</div>`
}
function sidebar() {
  const tips =
    state.heat > 0
      ? 'Stay hidden to clear all canes. Crouch to speed up the timer. Being spotted resets it.'
      : state.hp < playerHealth.max
        ? 'Need health? Open Inventory to mark Sleighbucks. One bolt buys a full heal.'
        : state.bag > 0
          ? 'A gift in the vault is worth a bolt. ' +
            key(state.settings.keys.Recall) +
            ' takes you back to the lodge.'
          : avg(state) < 51
            ? 'The square is looking delightfully bleak.'
            : state.job
              ? game.objective()
              : 'The green run goes straight to town. Try Downhill Dash for a quick payday.'
  return `<aside><h3>Frostfall Valley</h3><div class="screenStats">${clock(state)} · ${weatherNames[state.weather]}<br>Patrol units　${game.world.people.filter((person) => person.kind === 'Patrol' && person.mesh.isEnabled()).length}　 Heat ${Math.ceil(state.heat)}/${maxHeat}</div>${info('Global cheer', cheerLabel(state))}${districts.map((name, index) => `<div class="meter">${name}<span>${state.cheer[index]}%</span><div><i style="width:${state.cheer[index]}%"></i></div></div>`).join('')}<div class="advisor"><b>✦　PIP / Advisor</b><p>${tips}</p></div>${state.job ? button('abort', 'Abandon ' + ops[state.job.id].name) : ''}</aside>`
}
function historyPage() {
  return (
    '<h2>History</h2>' +
    (state.history
      .map((id, index) => info('#' + (index + 1), ops[id].name))
      .reverse()
      .join('') || 'No completed jobs yet.')
  )
}
function mapPage() {
  return '<canvas id="atlas" width="900" height="1080"></canvas><p class="legend">Click to pin · Scroll to zoom · <em>● You</em>　🟡 Objective　🔴 Gifts　🔵 Rides</p>'
}
const panels: Record<string, () => string> = {
  Settings: settings,
  Controls: controls,
  Pause: pause,
  Operations: missions,
  Garage: garage,
  Inventory: inventory,
  Workshop: workshop,
  History: historyPage,
  Map: mapPage,
}
const tabs = ['Operations', 'Map', 'Inventory', 'Workshop', 'History']
function open(page: string) {
  screen = page
  rebind = ''
  game?.stop()
  audio.pause()
  if (document.pointerLockElement) document.exitPointerLock()
  menu.hidden = false
  document.body.className = (active ? 'inGame ' : '') + (page === 'Title' ? 'home' : 'panel')
  if (page === 'Title') {
    title()
    return
  }
  if (page === 'Victory') {
    victory()
    return
  }
  let small = ['Pause', 'Controls', 'Settings'].includes(page)
  const balance = button(
    'Workshop',
    `${icon('bolt')} ${boltBalance(state.credits)} ${icon('arrow')}`,
    'boltBalance',
  )
  menu.innerHTML = `<section class="console ${small ? 'small' : ''}"><header><b>${small ? 'Grand Theft Christmas' : dist(state, pt('hq')) < 11 ? 'Operations Control' : 'Portable Control'}</b><span>${small ? '' : icon('gift') + ' ' + state.bag + '　' + balance}</span>${button('back', icon('close'))}</header>
 ${small ? '' : '<div class="tabs">' + tabs.map((name) => button(name, name, page === name ? 'on' : '')).join('') + '</div>'}
 <div class="split"><div class="content">${(panels[page] ?? mapPage)()}</div>
 ${small ? '' : sidebar()}</div>${small ? button('back', '← Back', 'back') : ''}</section>`
  if (page === 'Map') attachAtlas($('#atlas') as HTMLCanvasElement, game, toast)
}
function saveSettings() {
  try {
    localStorage.setItem(settingsKey, JSON.stringify(state.settings))
  } catch {}
  resize()
}
menu.oninput = (event) => {
  const input = event.target as HTMLInputElement | HTMLSelectElement
  if (input.id === 'aimMode') state.settings.aimMode = input.value === 'toggle' ? 'toggle' : 'hold'
  else if (input.id === 'units') state.settings.units = input.value === 'imperial' ? 'imperial' : 'metric'
  else {
    const isCheckbox = input instanceof HTMLInputElement && input.type === 'checkbox'
    Object.assign(state.settings, { [input.id]: isCheckbox ? input.checked : Number(input.value) })
  }
  if (input.type === 'range') input.nextElementSibling!.textContent = input.value
  saveSettings()
}
function back() {
  if (active && ['Settings', 'Controls'].includes(screen)) open('Pause')
  else close()
}
function switchSled() {
  if (state.mode === 'Sled' && !state.comet && state.bag > game.capacity() - 4) {
    toast('Unload four gifts first')
    return
  }
  state.comet = !state.comet
  game.save()
  open('Inventory')
}
function purchaseUpgrade(index: number) {
  if (game.hasUpgrade(index)) return
  if (index === Upgrade.TwinTips && game.status.air) return toast('Land before changing skis')
  const [, , cost] = upgrades[index]
  if (state.credits < cost) {
    toast('Need ' + (cost - state.credits) + ' more bolts')
    return
  }
  state.credits -= cost
  state.up.push(index)
  if (index === Upgrade.TwinTips) {
    state.twinTips = true
    toast('Twin tips fitted')
  }
  if (index === Upgrade.CometSled) state.comet = state.bag <= 11
  if (index === Upgrade.Arsenal) state.owned = guns.map((_, index) => index)
  game.save()
  let scroll = $('.content').scrollTop
  open(screen)
  $('.content').scrollTop = scroll
}
function saveCheckpoint() {
  if (game.save('manual')) {
    manual = read('manual')
    open('Pause')
    toast('Checkpoint saved')
  }
}
function loadCheckpoint() {
  if (!manual) return open('load')
  Object.assign(state, structuredClone(manual))
  loadSettings()
  saveSettings()
  game.save()
  location.reload()
}
function quitToTitle() {
  game.save()
  auto = read()
  active = false
  open('Title')
}

const menuActions: Record<string, (argument: string) => void> = {
  play,
  back,
  save: saveCheckpoint,
  load: loadCheckpoint,
  quit: quitToTitle,
  sled: switchSled,
  skis() {
    if (!game.hasUpgrade(Upgrade.TwinTips)) return
    if (game.status.air) return toast('Land before changing skis')
    state.twinTips = !state.twinTips
    game.save()
    open('Inventory')
  },
  bind(binding) {
    rebind = binding
    menu.querySelector('[data-do="bind-' + binding + '"] kbd')!.textContent = 'Press…'
  },
  resetKeys() {
    state.settings.keys = { ...defaults.keys }
    saveSettings()
    open(screen)
  },
  job(id) {
    if (game.start(Number(id))) play()
  },
  bank(id) {
    game.bankCargo(state.cars[Number(id)])
    open('Garage')
  },
  drive(id) {
    if (game.deliver(Number(id))) play()
  },
  jax() {
    game.toggleJax()
    open('Inventory')
  },
  armory() {
    game.trackFacility('locker')
    play()
  },
  cocoa() {
    game.trackFacility('sleighbucks')
    play()
  },
  equip(id) {
    const slot = Number(id)
    game.equip(state.weapon === slot ? holstered : slot)
    play()
  },
  buy(id) {
    purchaseUpgrade(Number(id))
  },
  abort() {
    game.fail('Job abandoned')
    open(screen)
  },
  home() {
    game.recall()
    play()
  },
}

function action(id: string) {
  const [command, argument] = id.split('-')
  const handler = menuActions[command]
  if (handler) handler(argument)
  else open(command)
}
menu.onclick = (event) => {
  let control = (event.target as Element).closest('button')
  if (control?.dataset.do) action(control.dataset.do)
}
menu.onpointermove = (event) => {
  if (screen === 'Title') {
    let control = (event.target as Element).closest('button')
    if (control) {
      titleIndex = Array.from(menu.querySelectorAll('nav button')).indexOf(control)
      highlight()
    }
  }
}
function assignKey(code: string) {
  if (code !== 'Escape') {
    let keys = state.settings.keys,
      old = Object.keys(keys).find((action) => keys[action] === code)
    if (old) keys[old] = keys[rebind]
    keys[rebind] = code
    saveSettings()
  }
  open('Controls')
}
function titleKey(event: KeyboardEvent) {
  const { code } = event
  if (['ArrowDown', 'ArrowUp', 'Tab'].includes(code)) {
    const direction = code === 'ArrowUp' ? -1 : 1
    titleIndex = (titleIndex + direction + titleActions.length) % titleActions.length
    highlight()
  }
  if (code === 'Enter' || code === 'Space') {
    event.preventDefault()
    action(titleActions[titleIndex])
  }
}
window.addEventListener('keydown', (event) => {
  const { code } = event
  if (rebind) {
    event.preventDefault()
    return assignKey(code)
  }
  if ((code === 'Tab' && screen !== 'Victory') || (!screen && !event.metaKey && !event.ctrlKey))
    event.preventDefault()
  if (event.repeat) return
  if (!screen) game.input(code)
  else if (screen === 'Title') titleKey(event)
  else if (
    code === 'Escape' ||
    (active && (code === state.settings.keys[screen] || code === state.settings.keys.Pause))
  )
    back()
})
window.onkeyup = (event) => game?.keys.delete(event.code)
window.onblur = () => {
  if (!screen) open('Pause')
}
canvas.oncontextmenu = (event) => event.preventDefault()
canvas.onmousedown = (event) => {
  if (screen) return
  event.preventDefault()
  if (!document.pointerLockElement) lock()
  audio.start(state.settings.volume)
  game.button(event.button, true)
}
window.onmouseup = (event) => game?.button(event.button, false)
window.onmousemove = (event) => {
  // Embedded browsers can deny pointer lock. Relative movement still works
  // inside the canvas without requiring either mouse button to be held.
  if (!screen && (document.pointerLockElement === canvas || event.target === canvas))
    game.mouse(event.movementX, event.movementY)
}
canvas.onwheel = (event: WheelEvent & { momentum?: boolean }) => {
  if (screen || event.ctrlKey) return
  event.preventDefault()
  const pixels = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL
    ? event.deltaY
    : Math.sign(event.deltaY) * wheelStepPixels
  game.wheel(pixels, event.timeStamp, event.momentum)
}
document.onpointerlockchange = () => {
  requestingLock = false
  if (!document.pointerLockElement && !screen && active) open('Pause')
}
window.addEventListener('pagehide', () => game?.save())
open('Title')
let previousFrameMs = performance.now()
function frame(now: number) {
  let dt = clamp((now - previousFrameMs) / 1000, 0, timing.maxFrameSeconds)
  previousFrameMs = now
  if (!screen && game) {
    game.frame(dt)
    audio.update(state, game.status)
    hud()
  }
  snowfall(dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
setTimeout(() => {
  try {
    const render = renderer(canvas)
    engine = Object.assign(render, { world: build() })
    resize()
  } catch (err) {
    failed = true
    console.error(err)
    toast('Unable to start 3D · Check WebGL support')
  }
}, timing.initDelayMs)
