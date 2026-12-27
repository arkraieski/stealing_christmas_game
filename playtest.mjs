import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
// Tap the actual mix sent to Chrome's audio output, including on muted CI hosts.
await p.addInitScript(() => {
  const start = AudioBufferSourceNode.prototype.start
  window.activeLoops = []
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.loop) window.activeLoops.push(this)
    return start.apply(this, args)
  }
  const connect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (node, ...args) {
    if (node === this.context.destination && this instanceof GainNode) {
      const meter = this.context.createAnalyser()
      connect.call(this, meter)
      const samples = new Float32Array(meter.fftSize)
      window.mixLevel = () => {
        if (meter.context.state === 'suspended') return 0
        meter.getFloatTimeDomainData(samples)
        return samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0)
      }
    }
    return connect.call(this, node, ...args)
  }
})
let errors = []
p.on('pageerror', (e) => {
  errors.push(e.stack)
  console.log(e.stack)
})
p.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 500))
})
p.setDefaultTimeout(16000)
const wait = (t) => p.waitForTimeout(t)
const shot = async (n) => {
  await wait(600)
  await p.screenshot({ path: 'test-' + n + '.png', timeout: 10000 })
}
const press = (k) => p.keyboard.press(k)
try {
  await p.goto('http://127.0.0.1:5173/')
  await p.waitForSelector('nav')
  await wait(950)
  await shot('menu')
  await p.click('[data-do=Controls]')
  await p.click('[data-do=bind-Crouch]')
  await press('v')
  await press('Escape')
  await p.click('[data-do=Settings]')
  await p.check('#reduced')
  await press('Escape')
  await p.click('.primary')
  await wait(1500)
  console.log(await p.locator('body').innerText())
  await shot('start')
  await p.waitForSelector('.dogTag')
  await press('j')
  await p.waitForSelector('.dogTag', { state: 'hidden' })
  await press('i')
  await shot('inventory')
  await p.click('[data-do=armory]')
  await p.waitForFunction(() => document.querySelector('#labels')?.textContent.includes('Free ammo'))
  await press('i')
  await p.click('[data-do=armory]')
  await p.waitForFunction(() => !document.querySelector('#labels')?.textContent.includes('Free ammo'))
  await press('i')
  await p.click('[data-do=jax]')
  await p.getByText('Jax · Following', { exact: false }).first().waitFor()
  await press('Escape')
  await p.waitForSelector('.dogTag')
  const view = () => p.locator('#labels').innerHTML()
  const before = await view()
  await p.mouse.move(700, 350)
  await p.mouse.move(755, 361)
  await wait(550)
  assert.notEqual(before, await view(), 'mouse did not look around')
  await p.mouse.down()
  await p.mouse.up()
  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await wait(350)
  assert.match(await p.locator('#gear').innerText(), /holstered/i)
  await press('1')
  await p.mouse.down({ button: 'right' })
  await p.waitForFunction(() => document.querySelector('#gear').textContent.includes('Snowball'))
  await shot('aim')
  await p.mouse.up({ button: 'right' })
  await p.mouse.down()
  await p.mouse.up()
  await p.waitForFunction(() => document.querySelector('#gear').textContent.includes('7 loaded'))
  assert.match(await p.locator('#alert').innerText(), /1\/5/)
  await p.mouse.wheel(0, 100)
  await p.waitForFunction(() => document.querySelector('#gear').textContent.includes('Peppermint'))
  await shot('switch')
  assert.equal(await p.locator('.slot.selected span').textContent(), '2')
  await press('7')
  await p.waitForSelector('.selected.locked')
  assert.match(await p.locator('#gear').innerText(), /peppermint/i)
  await press('h')
  await p.waitForFunction(() => document.querySelector('#gear').textContent.includes('Holstered'))
  await press('h')
  await p.waitForFunction(() => document.querySelector('#gear').textContent.includes('Peppermint'))
  await press('h')
  await p.mouse.down()
  await p.mouse.up()
  await wait(420)
  assert.match(await p.locator('#gear').innerText(), /holstered/i)
  await press('q')
  await p.keyboard.down('w')
  await wait(2600)
  await p.waitForFunction(() => window.mixLevel?.() > 0.003)
  console.log('Active snow audio peak', await p.evaluate(() => window.mixLevel()))
  await p.keyboard.up('w')
  await shot('run')
  await press('m')
  await shot('map')
  await p.waitForFunction(() => window.mixLevel?.() === 0)
  console.log('Verified mouse look, aim, quick shot, skiing audio, and silence on pause')
  const click = (a) => p.click('[data-do="' + a + '"]')
  await click('Operations')
  await shot('ops')
  await click('job-7')
  await p.locator('#task').getByText('Downhill Dash', { exact: false }).waitFor()
  await press('p')
  await click('save')
  const manual = await p.evaluate(() => JSON.parse(localStorage.getItem('frostfall-v1manual')))
  assert.equal(manual.job.id, 7)
  assert.equal(manual.settings.keys.Crouch, 'KeyV')
  assert.equal(manual.settings.reduced, true)
  await click('play')
  await press('f')
  await p.waitForFunction(() =>
    document.querySelector('#gear')?.textContent.toLowerCase().includes('sled'),
  )
  await press('p')
  await click('load')
  await p.waitForSelector('.primary')
  assert.match(await p.locator('.primary').innerText(), /continue/i)
  await p.click('.primary')
  await p.waitForFunction(() => document.querySelector('#gear')?.textContent.includes('Skis'))
  await shot('resume')
  // Refill at the physical locker without opening any menu.
  await p.addInitScript(() => {
    if (sessionStorage.getItem('armoryTest')) return
    sessionStorage.setItem('armoryTest', '1')
    const id = 'frostfall-v1auto'
    const state = JSON.parse(localStorage.getItem(id))
    Object.assign(state, {
      x: -7,
      z: -319.13,
      yaw: Math.PI,
      pitch: 0.27,
      mode: 'Boots',
      ride: -1,
      job: null,
      weapon: 0,
      hp: 68,
      heat: 0,
      search: null,
    })
    state.ammo[0] = 0
    state.reserve[0] = 0
    localStorage.setItem(id, JSON.stringify(state))
  })
  await p.reload()
  await p.click('.primary')
  await p.waitForFunction(() => document.querySelector('#interact')?.textContent.includes('Refill'))
  await shot('locker')
  await press('e')
  await p.waitForFunction(
    () =>
      document.querySelector('#gear').textContent.includes('8 loaded') &&
      document.querySelector('#toast').textContent.includes('rounds'),
  )
  await shot('refill')
  assert.equal(await p.locator('#menu').isVisible(), false)
  await press('p')
  // Face an officer in town and verify the pursuit and search cues.
  await p.addInitScript(() => {
    if (sessionStorage.getItem('staged')) return
    sessionStorage.setItem('staged', '1')
    const id = 'frostfall-v1auto'
    const state = JSON.parse(localStorage.getItem(id))
    Object.assign(state, {
      x: 26,
      z: -27,
      yaw: Math.PI,
      pitch: 0.12,
      mode: 'Boots',
      ride: -1,
      job: null,
      heat: 2,
      search: null,
      weapon: 1,
      owned: [0, 1, 2, 3, 4, 5, 6],
    })
    state.settings.reduced = false
    localStorage.setItem(id, JSON.stringify(state))
  })
  await p.reload()
  await p.click('.primary')
  await p.waitForSelector('#alert .danger')
  await press('4')
  await p.waitForFunction(() => document.querySelector('#alert').textContent.includes('Arresting'))
  assert.doesNotMatch(await p.locator('#interact').innerText(), /talk to patrol/i)
  await shot('wanted')
  assert.equal(await p.locator('.slot.selected span').textContent(), '4')
  await p.mouse.down()
  await p.mouse.up()
  await p.waitForFunction(() =>
    document.querySelector('#alert').textContent.toLowerCase().includes('killed'),
  )
  assert.match(await p.locator('#alert').innerText(), /3\/5/)
  await shot('search')
  await press('p')
  // Use a disposable save beside the summit machine. Test actual decoded
  // loop playback rates and the rendered driver's view on entering it.
  await p.addInitScript(() => {
    const id = 'frostfall-v1auto'
    const state = JSON.parse(localStorage.getItem(id))
    Object.assign(state, {
      x: 14,
      z: -308,
      yaw: Math.PI,
      pitch: 0.18,
      mode: 'Boots',
      ride: -1,
      job: null,
      heat: 0,
    })
    state.settings.reduced = false
    localStorage.setItem(id, JSON.stringify(state))
  })
  await p.reload()
  await p.click('.primary')
  await p.waitForFunction(() => document.querySelector('#interact')?.textContent.includes('Snowmobile'))
  await press('e')
  await p.waitForFunction(
    () =>
      window.activeLoops.length === 4 && document.querySelector('.tach') && window.mixLevel() > 0.003,
  )
  // Identify the two 3.9 s motor clips independently of fetch order.
  await p.evaluate(() => {
    window.motorRates = () =>
      window.activeLoops
        .filter((l) => Math.abs(l.buffer.duration - 3.9) < 0.03)
        .map((l) => l.playbackRate.value)
  })
  await p.waitForFunction(() => window.motorRates().some((rate) => rate < 0.51))
  const rates = () => p.evaluate(() => window.motorRates())
  await shot('snowmobile')
  const look = (movementX, movementY) =>
    p.locator('#world').dispatchEvent('mousemove', { movementX, movementY })
  await look(0, 1300)
  await shot('snowmobile-down')
  await look(870, 0)
  await shot('snowmobile-back')
  await p.mouse.click(640, 360, { button: 'middle' })
  const idle = await rates()
  assert.equal(idle.length, 2)
  await p.keyboard.down('w')
  await p.waitForFunction(
    () =>
      document.querySelector('.tach i')?.style.width &&
      parseInt(document.querySelector('.tach i').style.width) > 55,
  )
  await p.waitForFunction(
    (start) => window.motorRates().every((rate, i) => rate > start[i] + 0.18),
    idle,
  )
  await shot('power')
  const power = await rates()
  await p.keyboard.up('w')
  console.log('Loop rates at idle and on throttle', idle, power)
  await p.waitForFunction((high) => window.motorRates().every((rate, i) => rate < high[i] - 0.1), power)
  await press('p')
  await p.waitForFunction(() => window.mixLevel?.() === 0)
  assert.deepEqual(errors, [])
  console.log('Passed UI, settings, bindings, missions and manual checkpoint restore')
} finally {
  await browser.close()
}
