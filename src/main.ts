import { snowAudio } from './sound'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import {
  fresh,
  defaults,
  ops,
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
import { build } from './world'
import { createGame, type Game, avg, read, locked } from './game'
import { $, logo, key, icon, map, makeHUD, clock } from './ui'
const canvas = $('#world') as HTMLCanvasElement,
  menu = $('#menu'),
  snow = $('#snow') as HTMLCanvasElement,
  ctx = snow.getContext('2d')!
let failed = false
let game: Game,
  engine: ReturnType<typeof renderer> & { world: ReturnType<typeof build> },
  hud: () => void,
  screen = 'Title',
  active = false,
  notice = 0,
  rebind = '',
  focus = 0,
  requestingLock = false,
  manual = read('manual'),
  auto = read(),
  s = auto || fresh()
try {
  s.settings = JSON.parse(localStorage.getItem('frost-options') || 'null') || s.settings
} catch {}
function loadSettings() {
  s.settings = { ...defaults, ...s.settings }
  if (!s.settings.keys.Jax) {
    // Respect any earlier custom binding that already uses J.
    s.settings.keys.Jax =
      ['KeyJ', 'KeyB', 'KeyN', 'KeyY', 'KeyU', 'KeyL'].find(
        (code) => !Object.values(s.settings.keys).includes(code),
      ) ?? 'KeyJ'
  }
}
loadSettings()
const audio = snowAudio()
function toast(msg: string) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(notice)
  notice = window.setTimeout(() => el.classList.remove('show'), 3200)
}
function resize() {
  snow.width = innerWidth
  snow.height = innerHeight
  if (engine) {
    engine.engine.setHardwareScalingLevel(
      [1.56, 1, 1 / Math.min(1.5, devicePixelRatio)][s.settings.quality],
    )
    engine.engine.resize()
  }
}
window.addEventListener('resize', resize)
resize()
const flakes = Array.from({ length: 1100 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: Math.random(),
  u: Math.random(),
}))
function snowfall(dt: number) {
  const { width: w, height: h } = snow
  ctx.clearRect(0, 0, w, h)
  if (
    s.settings.reduced ||
    (!screen &&
      ((Math.abs(s.x) < 10 && s.z < -318 && s.z > -332) ||
        game.world.buildings.some(
          (b) => Math.abs(s.x - b.x) < b.w / 2 && Math.abs(s.z - b.z) < b.d / 2,
        )))
  )
    return
  const n = screen ? 95 : [155, 0, 500, 55, 1050][s.weather],
    wind = n > 700
  ctx.fillStyle = '#fff'
  for (let i = 0; i < n; i++) {
    let p = flakes[i]
    p.y = (p.y + dt * (screen ? 0.023 : 0.11) * (0.55 + p.r * 2)) % 1
    p.x = (p.x + dt * (wind ? 0.46 : screen ? 0.011 : 0.035) * (0.65 + p.r) + 1) % 1
    ctx.globalAlpha = 0.16 + p.u * 0.66
    ctx.beginPath()
    ctx.ellipse(w * p.x, h * p.y, 0.46 + 1.86 * p.r * p.r, 0.55 + 2.09 * p.r * p.r, 0, 0, 7)
    ctx.fill()
  }
}
function lock() {
  if (document.pointerLockElement === canvas || requestingLock || !canvas.requestPointerLock) return
  requestingLock = true
  const failed = () => {
    requestingLock = false
    if (!screen) toast('Move mouse to look · 1–7 to draw · P to pause')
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
  audio.start(s.settings.volume)
  lock()
  if (!engine) {
    toast('Loading Frostfall…')
    const source = screen
    setTimeout(() => {
      if (screen === source) play()
    }, 120)
    return
  }
  if (!game) {
    game = createGame(engine.world, engine, s, open, toast, audio.cue)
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
const button = (id: string, name: string, style = '') =>
  `<button data-do="${id}" class="${style}">${name}</button>`
const close = () => (active ? play() : open('Title'))
function title() {
  menu.innerHTML = `<main class="title">${logo()}<nav>
 ${button('play', icon('play') + '<span>' + (auto ? 'Continue' : 'Play Game') + '</span>' + icon('arrow'), 'primary')}
 ${button('Controls', icon('controls') + 'Controls')}${button('Settings', icon('settings') + 'Settings')}
 </nav></main><footer>${key('↑')}${key('↓')} Navigate　 ${key('Enter')} Select</footer>`
  focus = 0
  highlight()
}
function highlight() {
  Array.from(menu.querySelectorAll('nav button')).forEach((b, i) =>
    b.classList.toggle('chosen', i === focus),
  )
}
const info = (name: string, value: string | number) =>
  `<div class="row"><span>${name}</span><strong>${value}</strong></div>`
function settings() {
  const o = s.settings
  return (
    `<h2>Settings</h2><div class="row">Graphics quality<select id="quality">${['Performance', 'Balanced', 'High'].map((v, i) => `<option ${o.quality === i ? 'selected' : ''} value="${i}">${v}</option>`).join('')}</select></div>` +
    (['sensitivity', 'fov'] as const)
      .map(
        (n, i) =>
          `<label class="row">${i ? 'Field of view' : 'Mouse sensitivity'}<span><input type="range" id="${n}" min="${i ? 55 : 0.2}" max="${i ? 104 : 3}" step="${i ? 1 : 0.1}" value="${o[n]}"><output>${o[n]}</output></span></label>`,
      )
      .join('') +
    `<label class="row">Sound effects<span><input type="range" id="volume" min="0" max="100" step="1" value="${o.volume}"><output>${o.volume}</output></span></label>` +
    (['reduced', 'bob', 'roll', 'shake', 'speedFov'] as const)
      .map(
        (n, i) =>
          `<label class="row">${['Reduced motion', 'Head bob', 'Camera banking', 'Impact shake', 'Speed-based field of view'][i]}<input type="checkbox" id="${n}" ${o[n] ? 'checked' : ''}></label>`,
      )
      .join('') +
    button('Controls', 'Edit controls', 'bright')
  )
}
function controls() {
  return (
    `<h2>Controls</h2><p>Move the mouse to look. Draw a weapon before using left click to fire or right click to aim. On skis, sleds and snowmobiles, steer with A/D and middle click to face forward. Space brakes the snowmobile. Hold S to reverse. Scroll or use 1–7 to equip. Press ${key(s.settings.keys.Holster)} to holster or draw your last weapon. Use ${key(s.settings.keys.Jax)} to call Jax or send him to the lair. Escape pauses. Select a binding to change it.</p><div class="binds">` +
    Object.entries(s.settings.keys)
      .map(([k, v]) => button('bind-' + k, k + key(rebind === k ? 'Press…' : v)))
      .join('') +
    '</div>' +
    button('resetKeys', 'Restore bindings', 'bright')
  )
}
function missions() {
  return (
    `<h2>Operations</h2><p>Earn an extra bolt by staying below three candy canes. Starting a new job replaces the current one.</p>` +
    ops
      .map((a, i) => {
        const j = s.job?.id === i,
          done = s.history.includes(i)
        return `<article class="${j ? 'current' : ''}"><div><h3>${done ? '✓ ' : ''}${a[0]} <small>+${a[2]} ⚡ ${a[3] ? ' · ' + a[3] + 's' : ''}</small></h3><p>${a[1]}</p>${s.best[i] ? 'Best time ' + s.best[i].toFixed(1) + 's' : ''}</div>${locked(s, i) ? '<small>Finish 5 unique jobs</small>' : button('job-' + i, j ? 'Restart' : done ? 'Replay' : 'Start', 'bright')}</article>`
      })
      .join('')
  )
}
function inventory() {
  const atLocker = dist(s, pt('locker')) < 3.6 && !game.car()
  const directions = atLocker
    ? 'Close Inventory to use the Armory.'
    : s.heat > 2
      ? 'Lose the patrol before returning to the summit lodge.'
      : 'Use ' + key(s.settings.keys.Recall) + ' to return to the lodge. Enter and turn right.'
  const supply = `<div class="supply"><div><h3>Armory · Free resupply</h3><p>${directions} Press ${key(s.settings.keys.Interact)} to fill every magazine, replenish reserves and heal.</p></div>${atLocker ? '' : button('armory', game.status.trackingArmory ? 'Unmark' : 'Mark Armory', 'bright')}</div>`
  return (
    `<h2>Inventory</h2>${supply}${info('Jax · ' + (s.jaxFollowing ? 'Following' : 'At the lair'), button('jax', s.jaxFollowing ? 'Send to lair' : 'Call Jax'))}${info('Presents', s.bag + ' / ' + game.capacity())}${info('Sled', (s.comet ? 'Comet · 5' : 'Freighter · 9') + ' extra slots　' + (game.up(1) ? button('sled', 'Switch') : ''))}${info('Gift vault', s.stored + ' / ' + game.storeMax())}${info(
      'Snowmobile cargo',
      s.cars.reduce((a, c) => a + c.load, 0),
    )}<p>Use ${key(s.settings.keys.Deposit)} to transfer cargo at a snowmobile or bank gifts at the vault. Each gift earns one bolt for Workshop upgrades.</p><h3 class="weaponsTitle">Weapons</h3><p>Use ${key(s.settings.keys.Reload)} to move reserve ammo into your magazine.</p>` +
    guns
      .map((a, i) =>
        info(
          key(String(i + 1)) + ' ' + a.name,
          s.owned.includes(i)
            ? s.ammo[i] +
                ' loaded · ' +
                s.reserve[i] +
                ' reserve　' +
                (game.car() || s.mode === 'Lift'
                  ? 'On foot only'
                  : button('equip-' + i, s.weapon === i ? 'Holster' : 'Draw'))
            : 'Locked',
        ),
      )
      .join('') +
    button('restore', 'Return a stored gift · +20 cheer', 'bright')
  )
}
function workshop() {
  return (
    '<h2>Workshop</h2><p>Spend bolts earned from operations, stashed presents and discoveries.</p>' +
    upgrades
      .map(
        ([n, t, c], i) =>
          `<article><div><h3>${n}</h3><p>${t}</p></div>${game.up(i) ? 'Fitted' : button('buy-' + i, c + ' bolts', 'bright')}</article>`,
      )
      .join('')
  )
}
function garage() {
  return (
    '<h2>Snowmobile garage</h2><p>Retrieve and repair a snowmobile here. Stored cargo travels with it.</p>' +
    s.cars
      .map((c, i) =>
        info(
          districts[district(c.x, c.z)] + ' #' + (i + 1) + ' · ' + c.hp + '% · ' + c.load + ' cargo',
          button('drive-' + i, 'Drive', 'bright'),
        ),
      )
      .join('')
  )
}
function pause() {
  return `<h2>Paused</h2><div class="stack">${button('play', 'Resume', 'bright')}${button('Operations', 'Operations')}${button('Map', 'World map')}${button('Settings', 'Settings')}${button('Controls', 'Controls')}${button('save', 'Save checkpoint')}${manual ? button('load', 'Load checkpoint') : ''}${button('home', 'Return to lodge')}${button('quit', 'Save & exit to title')}</div>`
}
function sidebar() {
  const tips =
    s.heat > 0
      ? 'Move away to interrupt an arrest. From two canes, patrols also fire. Break sight and crouch behind cover to lose them faster.'
      : s.bag > 0
        ? 'A gift in the vault is worth a bolt. T takes you back to the lodge.'
        : avg(s) < 51
          ? 'The square is looking delightfully bleak.'
          : s.job
            ? game.objective()
            : 'The green run goes straight to town. Try Downhill Dash for a quick payday.'
  return `<aside><h3>Frostfall Valley</h3><div class="screenStats">${clock(s)} · ${weatherNames[s.weather]}<br>Patrol units　${game.world.people.filter((a) => a.kind === 'Patrol' && a.m.isEnabled()).length}　 Heat ${Math.ceil(s.heat)}/5</div>${info('Global cheer', avg(s) + '%')}${districts.map((n, i) => `<div class="meter">${n}<span>${s.cheer[i]}%</span><div><i style="width:${s.cheer[i]}%"></i></div></div>`).join('')}<div class="advisor"><b>✦　PIP / Advisor</b><p>${tips}</p></div>${s.job ? button('abort', 'Abandon ' + ops[s.job.id][0]) : ''}</aside>`
}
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
  let small = ['Pause', 'Controls', 'Settings'].includes(page)
  menu.innerHTML = `<section class="console ${small ? 'small' : ''}"><header><b>${small ? 'Grand Theft Christmas' : dist(s, pt('hq')) < 11 ? 'Operations Control' : 'Portable Control'}</b><span>${!small ? icon('gift') + ' ' + s.bag + '　' + icon('bolt') + ' ' + s.credits + ' Bolts' : ''}</span>${button('back', icon('close'))}</header>
 ${small ? '' : '<div class="tabs">' + ['Operations', 'Map', 'Inventory', 'Workshop', 'History'].map((n) => button(n, n, page === n ? 'on' : '')).join('') + '</div>'}
 <div class="split"><div class="content">${
   page === 'Settings'
     ? settings()
     : page === 'Controls'
       ? controls()
       : page === 'Pause'
         ? pause()
         : page === 'Operations'
           ? missions()
           : page === 'Garage'
             ? garage()
             : page === 'Inventory'
               ? inventory()
               : page === 'Workshop'
                 ? workshop()
                 : page === 'History'
                   ? '<h2>History</h2>' +
                     (s.history
                       .map((id, i) => info('#' + (i + 1), ops[id][0]))
                       .reverse()
                       .join('') || 'No completed jobs yet.')
                   : '<canvas id="atlas" width="900" height="1080"></canvas><p class="legend">Click to pin · Scroll to zoom · <em>● You</em>　🟡 Objective　🔴 Gifts　🔵 Rides</p>'
 }</div>
 ${small ? '' : sidebar()}</div>${small ? button('back', '← Back', 'back') : ''}</section>`
  if (page === 'Map') {
    let c = $('#atlas') as HTMLCanvasElement,
      view = { x: 0, z: -76, zoom: 1 }
    const draw = () => map(c, game, false, view)
    const cursor = (e: MouseEvent) => {
      let r = c.getBoundingClientRect()
      return {
        x: view.x + (((e.clientX - r.left) / r.width - 0.5) * 500) / view.zoom,
        z: view.z + ((0.5 - (e.clientY - r.top) / r.height) * 600) / view.zoom,
      }
    }
    draw()
    c.onwheel = (e) => {
      e.preventDefault()
      let p = cursor(e)
      view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.003), 1, 4)
      let q = cursor(e)
      const limit = 1 - 1 / view.zoom
      view.x = clamp(view.x + p.x - q.x, -250 * limit, 250 * limit)
      view.z = clamp(view.z + p.z - q.z, -76 - 300 * limit, -76 + 300 * limit)
      draw()
    }
    c.onclick = (e) => {
      let p = cursor(e)
      s.waypoint = { x: clamp(p.x, -212, 212), z: clamp(p.z, -345, 189) }
      draw()
      toast(s.job ? 'Pin saved · Visible after job completion' : 'Waypoint set')
    }
  }
}
function saveSettings() {
  try {
    localStorage.setItem('frost-options', JSON.stringify(s.settings))
  } catch {}
  resize()
}
menu.oninput = (e) => {
  let a = e.target as HTMLInputElement
  Object.assign(s.settings, { [a.id]: a.type === 'checkbox' ? a.checked : +a.value })
  if (a.type === 'range') a.nextElementSibling!.textContent = a.value
  saveSettings()
}
function back() {
  if (active && ['Settings', 'Controls'].includes(screen)) open('Pause')
  else close()
}
function action(id: string) {
  let [what, arg] = id.split('-'),
    n = +arg
  if (what === 'play') play()
  else if (what === 'back') back()
  else if (what === 'bind') {
    let b = menu.querySelector('[data-do="' + id + '"] kbd')!
    rebind = arg
    b.textContent = 'Press…'
  } else if (what === 'resetKeys') {
    s.settings.keys = { ...defaults.keys }
    saveSettings()
    open(screen)
  } else if (what === 'job') {
    game.start(n)
    play()
  } else if (what === 'drive') {
    if (game.deliver(n)) play()
  } else if (what === 'sled') {
    if (s.mode === 'Sled' && !s.comet && s.bag > game.capacity() - 4) {
      toast('Unload four gifts first')
      return
    }
    s.comet = !s.comet
    game.save()
    open('Inventory')
  } else if (what === 'jax') {
    game.toggleJax()
    open('Inventory')
  } else if (what === 'armory') {
    game.trackArmory()
    play()
  } else if (what === 'equip') {
    game.equip(s.weapon === n ? -1 : n)
    play()
  } else if (what === 'buy') {
    let cost = +upgrades[n][2]
    if (s.credits < cost) {
      toast('Need ' + (cost - s.credits) + ' more bolts')
      return
    }
    s.credits -= cost
    s.up.push(n)
    if (n === 1) s.comet = s.bag <= 11
    if (n === 4) s.owned = guns.map((_, i) => i)
    game.save()
    let scroll = $('.content').scrollTop
    open(screen)
    $('.content').scrollTop = scroll
  } else if (what === 'abort') {
    game.fail('Job abandoned')
    open(screen)
  } else if (what === 'restore') {
    game.restore()
    open(screen)
  } else if (what === 'home') {
    game.recall()
    play()
  } else if (what === 'save') {
    if (game.save('manual')) {
      manual = read('manual')
      open('Pause')
      toast('Checkpoint saved')
    }
  } else if (what === 'quit') {
    game.save()
    auto = read()
    active = false
    open('Title')
  } else if (what === 'load' && manual) {
    Object.assign(s, structuredClone(manual))
    loadSettings()
    saveSettings()
    game.save()
    location.reload()
  } else open(what)
}
menu.onclick = (e) => {
  let b = (e.target as Element).closest('button')
  if (b?.dataset.do) action(b.dataset.do)
}
menu.onpointermove = (e) => {
  if (screen === 'Title') {
    let b = (e.target as Element).closest('button')
    if (b) {
      focus = Array.from(menu.querySelectorAll('nav button')).indexOf(b)
      highlight()
    }
  }
}
window.addEventListener('keydown', (e) => {
  const c = e.code
  if (rebind) {
    e.preventDefault()
    if (c !== 'Escape') {
      let keys = s.settings.keys,
        old = Object.keys(keys).find((k) => keys[k] === c)
      if (old) keys[old] = keys[rebind]
      keys[rebind] = c
      saveSettings()
    }
    open('Controls')
    return
  }
  if (c === 'Tab' || (!screen && !e.metaKey && !e.ctrlKey)) e.preventDefault()
  if (e.repeat) return
  if (!screen) game.input(c)
  else if (screen === 'Title') {
    if (['ArrowDown', 'ArrowUp', 'Tab'].includes(c)) {
      focus = (focus + (c === 'ArrowUp' ? 2 : 1)) % 3
      highlight()
    }
    if (c === 'Enter' || c === 'Space') {
      e.preventDefault()
      action(['play', 'Controls', 'Settings'][focus])
    }
  } else if (
    c === 'Escape' ||
    (active && (c === s.settings.keys[screen] || c === s.settings.keys.Pause))
  )
    back()
})
window.onkeyup = (e) => game?.keys.delete(e.code)
window.onblur = () => {
  if (!screen) open('Pause')
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onmousedown = (e) => {
  if (screen) return
  e.preventDefault()
  if (!document.pointerLockElement) lock()
  audio.start(s.settings.volume)
  game.button(e.button, true)
}
window.onmouseup = (e) => game?.button(e.button, false)
window.onmousemove = (e) => {
  // Embedded browsers can deny pointer lock. Relative movement still works
  // inside the canvas without requiring either mouse button to be held.
  if (!screen && (document.pointerLockElement === canvas || e.target === canvas))
    game.mouse(e.movementX, e.movementY)
}
canvas.onwheel = (e) => {
  if (screen || e.ctrlKey) return
  e.preventDefault()
  game.wheel(e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1), e.timeStamp)
}
document.onpointerlockchange = () => {
  requestingLock = false
  if (!document.pointerLockElement && !screen && active) open('Pause')
}
window.addEventListener('pagehide', () => game?.save())
open('Title')
let then = performance.now()
function frame(now: number) {
  let dt = clamp((now - then) / 1000, 0, 0.086)
  then = now
  if (!screen && game) {
    game.frame(dt)
    audio.update(s, game.status)
    hud()
  }
  snowfall(dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
setTimeout(() => {
  try {
    const r = renderer(canvas)
    engine = Object.assign(r, { world: build() })
    resize()
  } catch (err) {
    failed = true
    console.error(err)
    toast('Unable to start 3D · Check WebGL support')
  }
}, 150)
