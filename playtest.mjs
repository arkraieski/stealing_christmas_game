import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
// Tap the actual mix sent to Chrome's audio output, including on muted CI hosts.
await page.addInitScript(() => {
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
        return samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)
      }
    }
    return connect.call(this, node, ...args)
  }
})
const errors = []
page.on('pageerror', (error) => {
  errors.push(error.stack)
  console.log(error.stack)
})
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) console.log(message.text().slice(0, 500))
})
const timing = {
  actionMs: 16000,
  menuMs: 950,
  loadMs: 1500,
  captureMs: 600,
  screenshotMs: 10000,
  lookMs: 550,
  holsterMs: 350,
  afterSwitchMs: 420,
  downhillMs: 2600,
}
const downhillDashId = 7
page.setDefaultTimeout(timing.actionMs)
const wait = (milliseconds) => page.waitForTimeout(milliseconds)
const shot = async (name) => {
  await wait(timing.captureMs)
  await page.screenshot({ path: 'test-' + name + '.png', timeout: timing.screenshotMs })
}
const press = (key) => page.keyboard.press(key)

async function configureAndStart() {
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForSelector('nav')
  await wait(timing.menuMs)
  await shot('menu')
  await page.click('[data-do=Controls]')
  assert.equal(await page.locator('[data-do=bind-Drop]').count(), 0)
  await page.click('[data-do=bind-Crouch]')
  await press('v')
  await press('Escape')
  await page.click('[data-do=Settings]')
  await page.check('#reduced')
  assert.equal(await page.inputValue('#aimMode'), 'hold')
  assert.equal(await page.inputValue('#units'), 'metric')
  await page.selectOption('#units', 'imperial')
  await shot('settings')
  await press('Escape')
  await page.click('.primary')
  await wait(timing.loadMs)
  console.log(await page.locator('body').innerText())
  await shot('start')
  assert.doesNotMatch(await page.locator('#labels').textContent(), /Starfall Square/)
}

async function checkJaxAndWaypoint() {
  await page.waitForSelector('.dogTag')
  await press('j')
  await page.waitForSelector('.dogTag', { state: 'hidden' })
  await press('i')
  await shot('inventory')
  assert.equal(await page.locator('[data-do=restore]').count(), 0)
  await page.click('[data-do=armory]')
  await page.waitForFunction(() => document.querySelector('#labels')?.textContent.includes('Free ammo'))
  assert.match(await page.locator('#labels').textContent(), /Free ammo · 56ft/)
  await press('i')
  await page.click('[data-do=armory]')
  await page.waitForFunction(() => !document.querySelector('#labels')?.textContent.includes('Free ammo'))
  await press('i')
  await page.click('[data-do=cocoa]')
  await page.waitForFunction(() =>
    document.querySelector('#labels')?.textContent.includes('Sleighbucks'),
  )
  await press('i')
  await page.click('[data-do=cocoa]')
  await page.waitForFunction(
    () => !document.querySelector('#labels')?.textContent.includes('Sleighbucks'),
  )
  await press('i')
  await page.click('[data-do=jax]')
  await page.getByText('Jax · Following', { exact: false }).first().waitFor()
  await press('Escape')
  await page.waitForSelector('.dogTag')
}

async function checkMouseAndWeapons() {
  const view = () => page.locator('#labels').innerHTML()
  const before = await view()
  await page.mouse.move(700, 350)
  await page.mouse.move(755, 361)
  await wait(timing.lookMs)
  assert.notEqual(before, await view(), 'mouse did not look around')
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.down({ button: 'right' })
  await page.mouse.up({ button: 'right' })
  await wait(timing.holsterMs)
  assert.match(await page.locator('#gear').innerText(), /holstered/i)
  await press('1')
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => document.querySelector('#gear').textContent.includes('Snowball'))
  await shot('aim')
  await page.mouse.up({ button: 'right' })
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(() => document.querySelector('#gear').textContent.includes('7 loaded'))
  assert.match(await page.locator('#alert').innerText(), /1\/5/)
  await page.locator('#alert .search i').waitFor()
  assert.doesNotMatch(await page.locator('#alert').innerText(), /clear in|\d+\s*s\b/i)
  await page.mouse.wheel(0, 100)
  await page.waitForFunction(() => document.querySelector('#gear').textContent.includes('Peppermint'))
  await shot('switch')
  // Momentum after the repeat delay must not cause a second selection.
  await page.locator('#world').evaluate((canvas) => {
    const tail = new WheelEvent('wheel', { deltaY: 60, cancelable: true })
    Object.defineProperty(tail, 'momentum', { value: true })
    canvas.dispatchEvent(tail)
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  assert.equal(await page.locator('.slot.selected span').textContent(), '2')
  await press('7')
  await page.waitForSelector('.selected.locked')
  assert.match(await page.locator('#gear').innerText(), /peppermint/i)
  await press('h')
  await page.waitForFunction(() => document.querySelector('#gear').textContent.includes('Holstered'))
  await press('h')
  await page.waitForFunction(() => document.querySelector('#gear').textContent.includes('Peppermint'))
  await press('h')
  await page.mouse.down()
  await page.mouse.up()
  await wait(timing.afterSwitchMs)
  assert.match(await page.locator('#gear').innerText(), /holstered/i)
}

async function checkSkiAudio() {
  await press('q')
  await page.keyboard.down('w')
  await wait(timing.downhillMs)
  await page.waitForFunction(() => window.mixLevel?.() > 0.003)
  console.log('Active snow audio peak', await page.evaluate(() => window.mixLevel()))
  await page.keyboard.up('w')
  await shot('run')
  assert.match(await page.locator('#gear').textContent(), /mph/)
  await press('m')
  await shot('map')
  await page.waitForFunction(() => window.mixLevel?.() === 0)
  console.log('Verified mouse look, aim, quick shot, skiing audio, and silence on pause')
}

async function checkCheckpoint() {
  const click = (action) => page.click('[data-do="' + action + '"]')
  await click('Operations')
  // The earlier shot starts a pursuit. Let it expire in gameplay, never in the menu.
  if (await page.locator('.missionLock').isVisible()) {
    assert.equal(await page.locator('[data-do^="job-"]:enabled').count(), 0)
    await shot('ops-wanted')
    await press('Escape')
    await press('q')
    await page.keyboard.down('v')
    await page.waitForSelector('#alert .alert', { state: 'hidden', timeout: 60000 })
    await page.keyboard.up('v')
    await press('Tab')
  }
  await shot('ops')
  await click('job-' + downhillDashId)
  await page.locator('#task').getByText('Downhill Dash', { exact: false }).waitFor()
  await press('p')
  await click('save')
  const manual = await page.evaluate(async () => {
    const { saveSlots } = await import('/src/saves.ts')
    return JSON.parse(localStorage.getItem(saveSlots.manual))
  })
  assert.equal(manual.job.id, downhillDashId)
  assert.ok(!('settings' in manual))
  await click('Settings')
  await page.selectOption('#aimMode', 'toggle')
  await press('Escape')
  await click('play')
  await press('f')
  await page.waitForFunction(() =>
    document.querySelector('#gear')?.textContent.toLowerCase().includes('sled'),
  )
  await press('p')
  await click('load')
  await page.waitForSelector('.primary')
  assert.match(await page.locator('.primary').innerText(), /continue/i)
  await page.click('.primary')
  await page.waitForFunction(() => document.querySelector('#gear')?.textContent.includes('Skis'))
  const preferences = await page.evaluate(async () => {
    const { saveSlots, settingsKey } = await import('/src/saves.ts')
    const auto = JSON.parse(localStorage.getItem(saveSlots.auto))
    if ('settings' in auto) throw Error('Autosave contains settings')
    return JSON.parse(localStorage.getItem(settingsKey))
  })
  assert.equal(preferences.keys.Crouch, 'KeyV')
  assert.equal(preferences.reduced, true)
  assert.equal(preferences.aimMode, 'toggle')
  await shot('resume')
  assert.match(await page.locator('#gear').textContent(), /mph/)
}

// Apply test positions after the outgoing page has written its autosave.
async function stageAutosave(update) {
  const slot = await page.evaluate(async () => (await import('/src/saves.ts')).saveSlots.auto)
  await page.addInitScript(update, slot)
}

async function checkArmory() {
  // Refill at the physical locker without opening any menu.
  await stageAutosave((id) => {
    if (sessionStorage.getItem('armoryTest')) return
    sessionStorage.setItem('armoryTest', '1')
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
  await page.reload()
  await page.click('.primary')
  await page.waitForFunction(() => document.querySelector('#interact')?.textContent.includes('Refill'))
  await shot('locker')
  await press('e')
  await page.waitForFunction(
    () =>
      document.querySelector('#gear').textContent.includes('8 loaded') &&
      document.querySelector('#toast').textContent.includes('rounds'),
  )
  await shot('refill')
  assert.match(await page.locator('.health').innerText(), /68/)
  assert.equal(await page.locator('#menu').isVisible(), false)
  await press('p')
}

async function checkSleighbucks() {
  await stageAutosave((id) => {
    if (sessionStorage.getItem('cafeTest')) return
    sessionStorage.setItem('cafeTest', '1')
    const state = JSON.parse(localStorage.getItem(id))
    Object.assign(state, {
      x: 50,
      z: 20.6,
      yaw: 0,
      pitch: -0.04,
      mode: 'Boots',
      ride: -1,
      job: null,
      weapon: -1,
      hp: 42,
      credits: 1,
      heat: 0,
      search: null,
    })
    localStorage.setItem(id, JSON.stringify(state))
  })
  await page.reload()
  await page.click('.primary')
  await page.waitForFunction(() =>
    document.querySelector('#interact')?.textContent.includes('Hot cocoa'),
  )
  await shot('sleighbucks')
  await press('e')
  await page.waitForFunction(
    () =>
      document.querySelector('#toast')?.textContent.includes('Full health') &&
      document.querySelector('.health')?.textContent.includes('100'),
  )
  await shot('healed')
  assert.match(await page.locator('#vitals').innerText(), /0 bolts/i)
  await press('p')
  assert.equal(await page.locator('[data-do=home]').isEnabled(), true)
}

async function checkDistrictSave() {
  const lake = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  lake.on('pageerror', (error) => errors.push(error.stack))
  await lake.goto('http://127.0.0.1:5173/')
  await lake.evaluate(async () => {
    const { fresh } = await import('/src/valley.ts')
    const { writeProgress } = await import('/src/saves.ts')
    // Earlier saves could park and stand on the ice where huts now sit.
    const state = Object.assign(fresh(), { x: -162, z: 136, cheer: [90, 50, 0, 100, 22, 75] })
    Object.assign(state.cars[0], { x: -142, z: 130, load: 2 })
    writeProgress(state)
  })
  await lake.reload()
  await lake.click('.primary')
  await lake.locator('#loc').filter({ hasText: /^Mirror Lake · \d{2}:\d{2}$/i }).waitFor()
  assert.equal(await lake.locator('#radar [role="status"]').count(), 0)
  const save = await lake.evaluate(async () => (await import('/src/saves.ts')).read())
  assert.ok(Math.abs(save.x + 162) > 3.3 || Math.abs(save.z - 136) > 2.75)
  assert.ok(Math.abs(save.cars[0].x + 142) > 3.56 || Math.abs(save.cars[0].z - 130) > 3)
  assert.equal(save.cars[0].load, 2)
  await lake.keyboard.press('m')
  await lake.waitForSelector('#atlas')
  assert.match(await lake.locator('.meter').filter({ hasText: 'Mirror Lake' }).innerText(), /75%/)
  await lake.screenshot({ path: 'test-district-map.png' })
  await lake.close()
  console.log('Passed old lake saves, parked cargo and district HUD')
}

async function checkSkiRack() {
  const park = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  park.on('pageerror', (error) => errors.push(error.stack))
  await park.goto('http://127.0.0.1:5173/')
  await park.evaluate(async () => {
    const { fresh, run, Mission } = await import('/src/valley.ts')
    const save = { ...fresh(), x: run(1, -225), z: -243, pitch: 0.49, credits: 10 }
    save.history.push(Mission.SlalomSpecial, Mission.HomeForTheHolidays, Mission.ChristmasEve,
      Mission.SilentNight, Mission.GrumpyNeighbor)
    save.best[Mission.SlalomSpecial] = 19.675
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  })
  await park.reload()
  await park.click('.primary')
  await park.waitForSelector('#gear')
  await park.keyboard.press('i')
  await park.getByRole('button', { name: 'Twin tips · 10 bolts' }).click()
  const pair = park.locator('article').filter({ hasText: 'Twin-tip skis' })
  await pair.getByRole('button', { name: '10 bolts' }).click()
  await pair.filter({ hasText: 'Fitted' }).waitFor()
  assert.match(await park.locator('.boltBalance').textContent(), /0 Bolts/)
  await park.click('[data-do=Inventory]')
  await park.getByRole('button', { name: 'Equip all-mountain' }).click()
  await park.getByRole('button', { name: 'Equip twin tips' }).click()
  await park.reload()
  await park.click('.primary')
  await park.waitForSelector('#gear')
  await park.keyboard.press('q')
  await park.locator('#gear').filter({ hasText: 'Twin-tip Skis' }).waitFor()
  await park.screenshot({ path: 'test-twin-tips.png' })
  await park.keyboard.press('Tab')
  const payFor = (name) => park.locator('article').filter({ hasText: name }).locator('h3 small').textContent()
  assert.equal(await payFor('Silent Night'), '+2 Bolts')
  assert.equal(await payFor('Grumpy Neighbor'), '+1 Bolt')
  assert.equal(await payFor('Christmas Eve'), '+8 Bolts · 300s')
  assert.equal(await payFor('Home for the Holidays'), '+6 Bolts')
  assert.equal(await payFor('Slalom Special'), '+3 Bolts')
  assert.equal(await payFor('Park Session'), '+4 Bolts')
  await park.screenshot({ path: 'test-replay-pay.png' })
  const session = park.locator('article').filter({ hasText: 'Park Session' })
  await session.getByRole('button', { name: 'Start' }).click()
  await park.locator('#task').filter({ hasText: 'Jumps 0/2' }).waitFor()
  await park.keyboard.down('w')
  await park.locator('#gear').filter({ hasText: 'Rail slide' }).waitFor({ timeout: 45000 })
  await park.screenshot({ path: 'test-grind.png' })
  await park.keyboard.up('w')
  await park.locator('#gear').filter({ hasText: 'Groomed' }).waitFor()
  await park.locator('#task').filter({ hasText: 'Rail ✓' }).waitFor()
  await park.keyboard.press('Tab')
  const slalom = park.locator('article').filter({ hasText: 'Slalom Special' })
  assert.match(await slalom.innerText(), /Time to beat · 19\.675s/i)
  await slalom.getByRole('button', { name: 'Replay' }).click()
  await park.locator('#task').filter({ hasText: 'Beat 19.675s' }).waitFor()
  assert.equal(await park.locator('#toast.show, #labels span').count(), 0)
  assert.equal(await park.locator('#interact').textContent(), '')
  await park.screenshot({ path: 'test-race-replay.png' })
  await park.close()
  console.log('Passed 10-bolt twin tips, free ski switching and saved selection')
}

async function checkTreeHeist() {
  const scene = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  scene.on('pageerror', (error) => errors.push(error.stack))
  await scene.goto('http://127.0.0.1:5173/')
  await scene.evaluate(async () => {
    const { fresh } = await import('/src/valley.ts')
    const save = { ...fresh(), x: -94, z: 21, pitch: 0.02 }
    Object.assign(save.cars[2], { x: -91, z: 15, yaw: Math.PI })
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  })
  await scene.reload()
  await scene.click('.primary')
  await scene.waitForSelector('#gear')
  await scene.keyboard.press('Tab')
  const listing = scene.locator('article').filter({ hasText: 'Home for the Holidays' })
  await listing.getByRole('button', { name: 'Start' }).click()
  await scene.waitForSelector('#task')
  await scene.screenshot({ path: 'test-cottage.png' })
  await scene.keyboard.down('w')
  await scene.locator('#interact').filter({ hasText: 'Steal Christmas tree' }).waitFor()
  await scene.keyboard.up('w')
  await scene.keyboard.press('e')
  await scene.locator('#gear').filter({ hasText: 'Both hands full' }).waitFor()
  assert.equal(await scene.locator('#alert .alert').count(), 0)
  await scene.screenshot({ path: 'test-carry.png' })
  await scene.keyboard.down('s')
  await scene.locator('#interact').filter({ hasText: 'Strap tree' }).waitFor()
  await scene.keyboard.up('s')
  assert.match(await scene.locator('#alert').innerText(), /3\/5/)
  await scene.keyboard.press('e')
  await scene.locator('#interact').filter({ hasText: 'Ride loaded' }).waitFor()
  await scene.keyboard.press('e')
  await scene.locator('#gear').filter({ hasText: 'Tree secured' }).waitFor()
  await scene.close()
  console.log('Passed home entry, tree carry, doorstep alarm and snowmobile loading')
}

async function checkDefeat(outcome) {
  const scene = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await scene.goto('http://127.0.0.1:5173/')
  await scene.evaluate(async (outcome) => {
    const { fresh } = await import('/src/valley.ts')
    const arrest = outcome === 'Busted'
    const save = { ...fresh(), x: 16, z: arrest ? 0 : -9, hp: 1, bag: 1, heat: arrest ? 1 : 2 }
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  }, outcome)
  await scene.reload()
  await scene.click('.primary')
  const banner = scene.locator('#toast.show')
  await banner.locator('strong').filter({ hasText: outcome }).waitFor()
  assert.match(await banner.textContent(), /Lost 1 gift · Returned to the lodge/)
  await scene.screenshot({ path: 'test-' + outcome.toLowerCase() + '.png' })
  await scene.close()
  console.log('Passed ' + outcome + ' banner')
}

async function checkWanted() {
  // Face an officer in town and verify the pursuit and search cues.
  await stageAutosave((id) => {
    if (sessionStorage.getItem('staged')) return
    sessionStorage.setItem('staged', '1')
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
    localStorage.setItem(id, JSON.stringify(state))
  })
  await page.reload()
  await page.click('.primary')
  await page.waitForSelector('#alert .danger')
  await press('4')
  await page.waitForFunction(() => document.querySelector('#alert').textContent.includes('Arresting'))
  assert.doesNotMatch(await page.locator('#interact').innerText(), /talk to patrol/i)
  await shot('wanted')
  assert.equal(await page.locator('.slot.selected span').textContent(), '4')
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(() =>
    document.querySelector('#alert').textContent.toLowerCase().includes('killed'),
  )
  assert.match(await page.locator('#alert').innerText(), /3\/5/)
  await shot('search')
  await press('t')
  await page.waitForFunction(() =>
    document.querySelector('#toast')?.textContent.includes('Lose the patrol'),
  )
  await press('p')
  assert.equal(await page.locator('[data-do=home]').count(), 0)
  assert.equal(await page.getByRole('button', { name: /Return to lodge/i }).isDisabled(), true)
  await page.click('[data-do=Operations]')
  assert.match(await page.locator('.missionLock').innerText(), /Lose the patrol/)
  assert.equal(await page.locator('[data-do="job-' + downhillDashId + '"]').isDisabled(), true)
  assert.equal(await page.locator('[data-do^="job-"]:enabled').count(), 0)
}

async function checkSnowmobile() {
  // Use a disposable save beside the summit machine. Test actual decoded
  // loop playback rates and the rendered driver's view on entering it.
  await stageAutosave((id) => {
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
    state.cars[0].load = 2
    localStorage.setItem(id, JSON.stringify(state))
  })
  await page.reload()
  await page.click('.primary')
  await page.waitForFunction(() =>
    document.querySelector('#interact')?.textContent.includes('Snowmobile'),
  )
  await press('e')
  await page.waitForFunction(
    () =>
      window.activeLoops.length === 4 && document.querySelector('.tach') && window.mixLevel() > 0.003,
  )
  assert.match(await page.locator('#gear').textContent(), /mph/)
  await page.locator('#interact').filter({ hasText: 'Bank cargo · +2 Bolts' }).waitFor()
  await shot('garage-bank')
  await press('g')
  await page.locator('#toast').filter({ hasText: 'Banked 2 gifts' }).waitFor()
  await page.locator('#gear').filter({ hasText: 'Cargo 0/' }).waitFor()
  assert.ok(await page.locator('.tach').isVisible(), 'Banking dismounted the player')
  // Identify the two 3.9 s motor clips independently of fetch order.
  await page.evaluate(() => {
    const clipSeconds = 3.9,
      toleranceSeconds = 0.03
    window.motorRates = () =>
      window.activeLoops
        .filter((loop) => Math.abs(loop.buffer.duration - clipSeconds) < toleranceSeconds)
        .map((loop) => loop.playbackRate.value)
  })
  await page.waitForFunction(() => window.motorRates().some((rate) => rate < 0.51))
  const rates = () => page.evaluate(() => window.motorRates())
  await shot('snowmobile')
  const look = (movementX, movementY) =>
    page.locator('#world').dispatchEvent('mousemove', { movementX, movementY })
  await look(0, 1300)
  await shot('snowmobile-down')
  await look(870, 0)
  await shot('snowmobile-back')
  await page.mouse.click(640, 360, { button: 'middle' })
  const idle = await rates()
  assert.equal(idle.length, 2)
  await page.keyboard.down('w')
  await page.waitForFunction(
    () =>
      document.querySelector('.tach i')?.style.width &&
      parseInt(document.querySelector('.tach i').style.width) > 55,
  )
  await page.waitForFunction(
    (start) => window.motorRates().every((rate, index) => rate > start[index] + 0.18),
    idle,
  )
  await shot('power')
  const power = await rates()
  await page.keyboard.up('w')
  console.log('Loop rates at idle and on throttle', idle, power)
  await page.waitForFunction(
    (high) => window.motorRates().every((rate, index) => rate < high[index] - 0.1),
    power,
  )
  await press('e')
  await page.waitForSelector('.tach', { state: 'hidden' })
  await shot('coasting')
  await press('p')
  await page.waitForFunction(() => window.mixLevel?.() === 0)
}

async function checkGarageTerminal(location) {
  const terminal = await browser.newPage()
  terminal.on('pageerror', (error) => errors.push(error.stack))
  await terminal.goto('http://127.0.0.1:5173/')
  await terminal.evaluate(async (location) => {
    const { fresh, pt } = await import('/src/valley.ts')
    const { x, z } = pt(location)
    const save = Object.assign(fresh(), { x, z: z + 2.5, bag: 1 })
    save.cars[0].load = 3
    save.cars[1].load = 2
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  }, location)
  await terminal.reload()
  await terminal.click('.primary')
  await terminal.locator('#interact').filter({ hasText: 'Garage' }).waitFor()
  await terminal.keyboard.press('e')
  await terminal.waitForSelector('[data-do=drive-1]')
  if (location === 'auto') {
    assert.equal(await terminal.locator('[data-do^="bank-"]').count(), 0)
    assert.match(await terminal.locator('.content').textContent(), /lodge garage/)
    await terminal.close()
    return
  }
  await terminal.waitForSelector('[data-do=bank-0]')
  assert.equal(await terminal.locator('[data-do=bank-1]').count(), 0)
  await terminal.screenshot({ path: 'test-garage-terminal.png' })
  await terminal.click('[data-do=bank-0]')
  assert.equal(await terminal.locator('[data-do=bank-0]').count(), 0)
  const saved = await terminal.evaluate(async () => (await import('/src/saves.ts')).read())
  assert.deepEqual([saved.credits, saved.stored, saved.bag, saved.cars[0].load, saved.cars[1].load], [3, 3, 1, 0, 2])
  await terminal.close()
}

async function checkNorthStar() {
  const summit = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  summit.on('pageerror', (error) => errors.push(error.stack))
  summit.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 500))
  })
  await summit.goto('http://127.0.0.1:5173/')
  await summit.evaluate(async () => {
    const { fresh, Weather } = await import('/src/valley.ts')
    const save = Object.assign(fresh(), { x: 84, z: -194.6, hour: 12, weather: Weather.Clear, pitch: 0.65 })
    const { settingsKey } = await import('/src/saves.ts')
    localStorage.setItem(settingsKey, JSON.stringify({ quality: 2 }))
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  })
  await summit.reload()
  await summit.click('.primary')
  await summit.locator('#interact').filter({ hasText: 'North Star' }).waitFor()
  await summit.screenshot({ path: 'test-north-star-case.png' })
  await summit.keyboard.press('e')
  await summit.keyboard.press('8')
  await summit.locator('#gear').filter({ hasText: 'North Star' }).waitFor()
  assert.equal(await summit.locator('.rail .slot').count(), 8)
  await summit.waitForFunction(() => document.querySelector('#slots').style.opacity === '0')
  await summit.locator('#world').evaluate((canvas) => {
    canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: -130, movementY: -140, bubbles: true }))
  })
  await summit.screenshot({ path: 'test-north-star.png' })
  await summit.mouse.down({ button: 'right' })
  await summit.locator('#scope').waitFor()
  await summit.waitForTimeout(450)
  await summit.screenshot({ path: 'test-scope.png' })
  await summit.mouse.up({ button: 'right' })
  await summit.locator('#scope').waitFor({ state: 'hidden' })
  await summit.keyboard.press('p')
  await summit.click('[data-do=Settings]')
  await summit.selectOption('#aimMode', 'toggle')
  await summit.keyboard.press('Escape')
  await summit.click('[data-do=play]')
  await summit.mouse.down({ button: 'right' })
  await summit.mouse.up({ button: 'right' })
  await summit.locator('#scope').waitFor()
  await summit.mouse.down({ button: 'right' })
  await summit.mouse.up({ button: 'right' })
  await summit.locator('#scope').waitFor({ state: 'hidden' })
  await summit.keyboard.press('h')
  await summit.keyboard.press('q')
  await summit.locator('#gear').filter({ hasText: 'km/h' }).waitFor()
  await summit.reload()
  await summit.click('[data-do=Settings]')
  assert.equal(await summit.inputValue('#aimMode'), 'toggle')
  await summit.close()
  console.log('Passed hidden North Star case, hold and toggle ADS, and settings persistence')
}

async function checkSnowPatrol() {
  const chase = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  chase.on('pageerror', (error) => errors.push(error.stack))
  await chase.goto('http://127.0.0.1:5173/')
  await chase.evaluate(async () => {
    const { fresh, Weather } = await import('/src/valley.ts')
    const { maxHeat } = await import('/src/patrol.ts')
    const save = Object.assign(fresh(), { x: 0, z: -218, hour: 12, heat: maxHeat, weather: Weather.Clear, pitch: 0 })
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  })
  await chase.reload()
  await chase.click('.primary')
  await chase.locator('#alert').filter({ hasText: 'Snow patrol' }).waitFor()
  // Look back uphill at the riders arriving from behind the player.
  await chase.locator('#world').evaluate((canvas) => {
    canvas.dispatchEvent(new MouseEvent('mousemove', { movementX: 1190, movementY: -170, bubbles: true }))
  })
  await chase.waitForTimeout(3100)
  assert.match(await chase.locator('#alert').innerText(), /5\/5/)
  await chase.screenshot({ path: 'test-patrol-riders.png' })
  await chase.close()
  console.log('Passed five-cane Snow Patrol HUD and uphill pursuit')
}

async function checkVictoryAndWorkshop() {
  // A save with one point left must not win on a rounded average.
  const finale = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  finale.on('pageerror', (error) => errors.push(error.stack))
  await finale.goto('http://127.0.0.1:5173/')
  await finale.evaluate(async () => {
    const { fresh, district } = await import('/src/valley.ts')
    const save = Object.assign(fresh(), { x: -56, z: 15, credits: 9, history: [0, 2, 3, 5, 7] })
    save.cheer.fill(0)
    save.cheer[district(save.x, save.z)] = 1
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(save)
  })
  await finale.reload()
  await finale.click('.primary')
  await finale.locator('#task').getByText(/<1%/).waitFor()
  await finale.locator('#interact').filter({ hasText: 'Present' }).waitFor()
  assert.doesNotMatch(await finale.locator('#interact').innerText(), /witness/i)
  await finale.keyboard.press('e')
  await finale.waitForSelector('.victory')
  await finale.screenshot({ path: 'test-victory.png' })
  await finale.click('.victory .bright')
  await finale.locator('#alert .reason').filter({ hasText: 'Present theft witnessed' }).waitFor()
  await finale.keyboard.press('Tab')
  await finale.click('.boltBalance')
  await finale.getByRole('heading', { name: 'Workshop', exact: true }).waitFor()
  assert.doesNotMatch(await finale.locator('.content').innerText(), /Arsenal|double damage/i)
  assert.match(await finale.locator('.boltBalance').textContent(), /9 Bolts/)
  await finale.locator('article').filter({ hasText: 'Bottomless sack' }).getByRole('button').click()
  assert.match(await finale.locator('.boltBalance').textContent(), /6 Bolts/)
  await finale.reload()
  await finale.click('.primary')
  await finale.locator('#task').getByText(/Free roam/).waitFor()
  assert.equal(await finale.locator('.victory').count(), 0)
  assert.match(await finale.locator('#vitals').innerText(), /1\/12/)
  await finale.close()
  console.log('Passed last gift, Workshop purchase and victory reload')
}

try {
  await configureAndStart()
  await checkJaxAndWaypoint()
  await checkMouseAndWeapons()
  await checkSkiAudio()
  await checkCheckpoint()
  await checkArmory()
  await checkSleighbucks()
  await checkWanted()
  await checkSnowmobile()
  await checkGarageTerminal('garage')
  await checkGarageTerminal('auto')
  await checkSnowPatrol()
  await checkNorthStar()
  await checkVictoryAndWorkshop()
  await checkTreeHeist()
  await checkDistrictSave()
  await checkSkiRack()
  await checkDefeat('Busted')
  await checkDefeat('Wasted')
  assert.deepEqual(errors, [])
  console.log('Passed UI, settings, bindings, missions and manual checkpoint restore')
} finally {
  await browser.close()
}
