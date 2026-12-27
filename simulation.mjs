// Integration test on the real Babylon world with drawing disabled for deterministic simulation.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage()
  p.on('console', (e) => console.log(e.text()))
  await p.route('**/sim.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="/icon.svg"><body></body>',
    }),
  )
  await p.goto('http://127.0.0.1:5173/sim.html')
  const report = await p.evaluate(async () => {
    const { fresh, run, ops } = await import('/src/valley.ts')
    const { renderer } = await import('/src/render.ts')
    const { build } = await import('/src/world.ts')
    const { createGame, read } = await import('/src/game.ts')
    const r = renderer(document.createElement('canvas'))
    r.draw = () => {}
    let w = build(),
      s = fresh(),
      last = ''
    const g = createGame(
      w,
      r,
      s,
      () => {},
      (t) => (last = t),
    )
    const tick = (n = 1) => {
      for (let k = 0; k < n; k++) g.frame(0.05)
    }
    const press = (c) => {
      g.input(c)
      g.keys.delete(c)
    }
    // A settled bank used to leave a stale up vector, flipping the horizon
    // on a half-turn at steep pitch. Inspect Babylon's actual camera basis.
    const camera = r.camera
    for (const pitch of [1.34, -1.34, 0.18]) {
      camera.rotation.set(pitch, 0, 0.09)
      camera.getViewMatrix(true)
      for (let i = 0; i <= 32; i++) {
        camera.rotation.set(pitch, (i * Math.PI) / 8, 0)
        const basis = camera.getViewMatrix(true).clone().invert().m
        if (Math.abs(basis[1]) > 0.0001 || Math.abs(basis[5] - Math.cos(pitch)) > 0.0001)
          throw Error('Camera up axis drift')
      }
    }
    console.log('Horizon stable through full turns after banking')
    let wallHits = w.things
      .filter(
        (t) =>
          !['door', 'facility'].includes(t.kind) &&
          w.walls.some((a) => Math.abs(a.x - t.x) < a.w + 0.32 && Math.abs(a.z - t.z) < a.d + 0.32),
      )
      .map((t) => t.id)
    console.log('Embedded items:', wallHits.join(', '))
    tick()
    g.input('KeyW')
    tick(10)
    g.stop()
    press('KeyE')
    console.log('Pickup', s.bag, s.found)
    g.save('manual')
    if (read('manual').bag !== 1) throw Error('Save failed')
    press('KeyT')
    g.input('KeyW')
    tick(54)
    g.stop()
    console.log('Walk to HQ', s.z, g.status.prompt)
    if (g.status.prompt !== 'Operations console') throw Error('Lodge entry')
    // Same slope, same input, different display frame rates.
    const runs = []
    for (const hz of [30, 60, 144]) {
      g.start(7)
      g.input('KeyW')
      for (let frame = 0; frame < 4 * hz; frame++) {
        g.frame(1 / hz)
        if (g.status.air || g.status.fallen > 0) throw Error('Lost contact on groomed trail')
      }
      runs.push([s.z, g.status.speed])
    }
    console.log('Ski runs at 30, 60 and 144 Hz:', JSON.stringify(runs))
    for (const [z, v] of runs)
      if (Math.abs(z - runs[0][0]) > 0.001 || Math.abs(v - runs[0][1]) > 0.001)
        throw Error('Frame rate dependent skiing')
    g.mouse(500, 30)
    const oldX = s.x
    press('Space')
    let apex = 0
    for (let i = 0; i < 20; i++) {
      tick()
      apex = Math.max(apex, g.status.air)
    }
    console.log('Jump height, drift, HP', apex, s.x - oldX, s.hp)
    if (g.status.air > 0 || apex < 0.5 || apex > 1.6 || s.hp < 100 || Math.abs(s.x - oldX) > 0.01)
      throw Error('Jump or free look instability')
    g.button(1, true)
    g.stop()
    g.input('KeyS')
    tick(50)
    const stopped = s.z
    tick(20)
    if (g.status.speed > 0.001 || Math.abs(stopped - s.z) > 0.01) throw Error('Brake creep')
    g.stop()
    g.input('KeyD')
    tick(5)
    g.stop()
    if (g.status.heading <= 0.05) throw Error('No steering')
    g.start(7)
    s.x = run(1, -225)
    s.z = -241
    g.input('KeyW')
    let lipHeight = 0
    for (let i = 0; i < 65; i++) {
      tick()
      lipHeight = Math.max(lipHeight, g.status.air)
    }
    console.log('Park jump', lipHeight, s.hp, s.z)
    if (lipHeight < 1 || g.status.air || s.hp < 100) throw Error('Unstable jump ramp')
    g.start(7)
    g.input('KeyW')
    for (let t = 0; t < 23 && s.job; t++) {
      tick(20)
      console.log('Dash', s.job?.step, s.z, g.status.speed, s.hp)
    }
    let descent = s.history.includes(7)
    const results = []
    for (let id of [0, 1, 2, 3, 5, 6, 8, 9, 10, 13, 14, 12, 11, 4]) {
      g.recall()
      Object.assign(s, fresh(), { history: [0, 1, 2, 3, 4, 5], up: [3] })
      tick()
      g.start(id)
      if (id === 4) {
        if (s.weapon >= 0) throw Error('Mission drew a weapon')
        press('Digit1')
        tick(6)
      }
      tick()
      for (let k = 0; s.job && k < 10; k++) {
        let goals = g.goals(),
          t = goals[0]
        if (id === 5 && s.job.step < 3)
          t = goals.find((a) => a.id === ['switch1', 'switch2', 'switch0'][s.job.step])
        if (!t) break
        if (id === 11 && s.job.step === 4) {
          Object.assign(s, { mode: 'Drive', ride: 3 })
        }
        if (id === 11 && s.job.step === 5) press('KeyE')
        s.x = t.x
        s.z = t.z
        if (id === 4) {
          const a = w.people.find((a) => 'npc' + a.phase === t.id)
          s.z -= 4
          s.pitch = 0.16
          s.yaw = 0
          tick()
          g.button(0, true)
          tick(4)
          g.button(0, false)
          tick(5)
        } else if (t.auto) tick()
        else {
          tick()
          press('KeyE')
          tick()
        }
      }
      console.log(ops[id][0], s.job?.step ?? 'complete', g.status.prompt, last)
      if (s.job || s.history.length !== 7) results.push(id)
    }
    // Exercise the transport controls independently of mission staging.
    g.recall()
    Object.assign(s, fresh(), { x: 14, z: -308, bag: 2 })
    tick()
    press('KeyE')
    if (s.ride !== 0) throw Error('Snowmobile entry')
    press('KeyG')
    if (g.car().load !== 2 || s.bag !== 0) throw Error('Cargo loading')
    g.input('KeyW')
    tick(40)
    g.stop()
    console.log('Summit departure', s.x, s.z, g.status.speed)
    if (s.z <= -304) throw Error('Vehicle did not advance')
    press('KeyG')
    press('KeyE')
    if (g.car() || s.bag !== 2) throw Error('Exit and unload')
    g.recall()
    g.mouse(Math.PI / 0.0024, 0)
    press('KeyF')
    g.input('KeyW')
    tick(80)
    g.stop()
    if (s.z <= -290 || s.mode !== 'Sled') throw Error('Sled descent')
    press('KeyT')
    Object.assign(s, { x: -18, z: -38 })
    tick()
    press('KeyE')
    tick(260)
    if (s.z > -300 || s.mode !== 'Boots') throw Error('Summit lift')
    g.start(7)
    s.job.time = 0.01
    tick()
    if (s.job !== null) throw Error('Timer failure')
    console.log('Passed cargo, vehicle, sled, lift and timeout checks')
    const mount = (x, z, load = 0, yaw = 0) => {
      g.recall()
      Object.assign(s, fresh(), { x, z })
      Object.assign(s.cars[0], { x, z, yaw, load })
      tick()
      press('KeyE')
      if (!g.status.engine) throw Error('Could not mount at ' + [x, z, g.status.prompt])
      g.input('KeyW')
    }
    const trials = []
    for (const hz of [30, 60, 144]) {
      mount(0, -30)
      for (let frame = 0; frame < hz * 2; frame++) g.frame(1 / hz)
      trials.push([g.status.speed, s.z])
    }
    console.log('Motor runs at 30,60,144 Hz', JSON.stringify(trials))
    if (
      trials.some(
        ([speed, z]) => Math.abs(speed - trials[0][0]) > 0.001 || Math.abs(z - trials[0][1]) > 0.001,
      )
    )
      throw Error('Motor frame drift')
    const full = g.status.speed,
      rev = g.status.engine.rev
    g.stop()
    g.mouse(720, 370)
    tick(30)
    const coast = g.status.speed
    console.log('Motor coasting', full, coast, rev, g.status.engine.rev)
    if (
      coast < full * 0.65 ||
      coast >= full ||
      g.status.engine.rev >= rev ||
      Math.abs(s.x) > 0.001 ||
      g.car().yaw !== 0
    )
      throw Error('Motor coasting or free look')
    g.button(1, true)
    g.input('Space')
    tick(36)
    if (g.status.speed > 0.01 || s.yaw !== 0) throw Error('Track brake or recenter')
    g.stop()
    g.input('KeyS')
    const stop = s.z
    tick(30)
    if (s.z >= stop - 1) throw Error('Motor reverse')
    mount(0, -30, 3)
    tick(40)
    if (g.status.speed >= full - 0.5) throw Error('Payload has no effect')
    mount(0, -100, 0, Math.PI)
    tick(40)
    if (g.status.speed >= full || s.z >= -100) throw Error('Climb resistance')
    mount(-151, 112)
    tick(40)
    if (g.status.speed >= full * 0.75) throw Error('Ice grip')
    mount(run(1, -225), -241)
    let peak = 0,
      compression = 0,
      flight = 0
    for (let i = 0; i < 480; i++) {
      g.frame(1 / 120)
      if (g.status.air > 0) flight++
      peak = Math.max(peak, g.status.air)
      compression = Math.min(compression, g.status.engine.travel)
    }
    console.log('Snowmobile ramp clearance, airtime, compression', peak, flight / 120, compression)
    if (peak < 1 || flight < 30 || compression > -0.06 || g.status.air || g.car().hp !== 100)
      throw Error('Ramp flight or suspension failure')
    // Switching honours number order regardless of pickup order.
    g.stop()
    g.patrols.clear()
    g.recall()
    Object.assign(s, fresh(), { owned: [0, 1, 6, 3], pitch: -0.4 })
    tick()
    g.wheel(-100)
    if (s.weapon !== 6) throw Error('Back scroll from holster')
    g.wheel(100)
    if (s.weapon !== 0) throw Error('Wheel wrap')
    for (let n = 0; n < 24; n++) g.wheel(9, 2000 + n * 10)
    if (s.weapon !== 1) throw Error('Trackpad inertia skipped slots')
    g.wheel(-100, 2250)
    if (s.weapon !== 0) throw Error('Wheel reversal')
    press('Digit2')
    g.wheel(100)
    if (s.weapon !== 3) throw Error('Wheel not in slot order')
    tick()
    press('Digit2')
    g.button(0, true)
    g.button(0, false)
    if (!g.status.switching || s.ammo[1] !== 12) throw Error('No handoff delay')
    tick(7)
    if (s.ammo[1] !== 11 || s.ammo[3] !== 24 || g.status.switching) throw Error('Buffered shot')
    press('KeyR')
    tick(4)
    press('Digit2')
    press('Digit3')
    if (!g.status.reload || g.status.lockedSlot !== 2) throw Error('Reselect cancelled reload')
    press('Digit1')
    tick(27)
    if (s.ammo[1] !== 11 || s.reserve[1] !== 60 || g.status.reload)
      throw Error('Reload transferred ammo')
    press('Digit2')
    press('KeyR')
    tick(32)
    if (s.ammo[1] !== 12 || s.reserve[1] !== 59) throw Error('Queued reload')
    press('KeyH')
    tick(6)
    press('KeyH')
    tick(6)
    if (s.weapon !== 1) throw Error('Holster recall')
    console.log('Passed wheel order, retargeting, tap, reload and holster checks')

    press('KeyH')
    g.patrols.clear()
    for (const b of [0, 2]) {
      g.button(b, true)
      tick(9)
      g.button(b, false)
    }
    if (s.weapon !== -1 || s.ammo[1] !== 12 || s.heat) throw Error('Mouse bypassed holster')
    press('KeyH')
    tick(6)
    if (s.weapon !== 1 || s.ammo[1] !== 12) throw Error('Unwanted queued shot')
    s.ammo[1] = 1
    s.reserve[1] = 0
    for (let n = 0; n < 2; n++) {
      g.button(0, true)
      g.button(0, false)
      tick(9)
      if (s.ammo[1] || g.status.trackingArmory) throw Error('Empty weapon pinned the Armory')
    }
    g.patrols.clear()
    g.trackArmory()
    g.recall()
    if (!g.status.trackingArmory) throw Error('Lost requested marker')
    Object.assign(s, { x: -7, z: -319.15, hp: 55 })
    s.ammo[1] = 0
    s.reserve[1] = 0
    s.ammo[0] = 3
    press('KeyR')
    tick()
    const credits = s.credits
    if (g.status.trackingArmory || !g.status.prompt.includes('Refill'))
      throw Error('Missing Armory prompt')
    press('KeyE')
    tick()
    if (
      s.ammo[1] !== 12 ||
      s.reserve[1] !== 60 ||
      s.ammo[0] !== 8 ||
      s.hp !== 100 ||
      g.status.reload ||
      s.credits !== credits ||
      !last.includes('rounds')
    )
      throw Error('Armory refill')
    press('KeyE')
    if (!last.includes('already full')) throw Error('Full ammo notice')
    console.log('Passed explicit draw, holster lock and free resupply')
    const { clearSight } = await import('/src/patrol.ts')
    const testWall = { x: 3, z: 4, w: 4, d: 0.18, h: 5 }
    if (
      clearSight({ x: 0, z: 0 }, { x: 6, z: 12 }, 1.7, [testWall]) ||
      !clearSight({ x: 0, z: 0 }, { x: 6, z: 12 }, 1.7, [{ ...testWall, h: 0.5 }])
    )
      throw Error('Box occlusion')
    // Stage a single officer on flat snow with an unobstructed sightline.
    const officers = w.people.filter((a) => a.kind === 'Patrol')
    const cop = officers[0]
    for (const a of w.people) a.down = 120
    g.patrols.clear()
    Object.assign(s, { x: 0, z: -25, yaw: 0, pitch: -0.6, weapon: 1, weather: 1 })
    tick()
    g.button(0, true)
    g.button(0, false)
    tick(2)
    if (s.heat !== 1 || s.search.reason !== 'Shots fired')
      throw Error('Opening shot should start suspicion')
    Object.assign(cop, { x: 6, z: -20, down: 0, fire: 1 })
    cop.m.rotation.y = Math.PI
    const shoot = () => {
      g.button(0, true)
      g.button(0, false)
      tick(6)
    }
    tick(5)
    shoot()
    if (s.heat !== 1) throw Error('Shot near officer raised heat')
    const targets = w.people.filter((a) => a.kind === 'Shopkeeper')
    const stage = (a) => {
      Object.assign(a, { x: 0, z: -22, hp: 2, down: 0, panic: 0 })
      s.pitch = 0.21
      tick()
    }
    stage(targets[0])
    shoot()
    if (s.heat !== 1 || targets[0].hp !== 1) throw Error('First civilian assault')
    // Keep the officer in view but beyond reach while checking for decay.
    const observed = (ticks) => {
      for (let n = 0; n < ticks; n++) {
        cop.x = 12
        cop.z = -25
        cop.m.rotation.y = -Math.PI / 2
        tick()
      }
    }
    observed(160)
    if (s.heat !== 1 || !g.status.wanted.spotted || s.search.time) throw Error('Visible decay at one')
    stage(targets[1])
    shoot()
    if (s.heat !== 1 || targets[1].hp !== 1) throw Error('Repeated assault escalated')
    press('Digit4')
    tick(6)
    stage(targets[2])
    shoot()
    if (s.heat !== 2 || targets[2].m.isEnabled() || !g.status.fatalHit) throw Error('Ribbon rifle kill')
    observed(220)
    if (s.hp === 100) throw Error('Two-cane officer failed to fire')
    if (s.heat !== 2 || s.search.time || !g.status.wanted.spotted)
      throw Error('Armed or decay while observed')
    s.pitch = -0.72
    g.button(0, true)
    tick(24)
    g.button(0, false)
    if (s.heat !== 2) throw Error('Misses escalated')
    Object.assign(cop, { x: 0, z: -15 })
    cop.m.rotation.y = Math.PI
    // A solid wall breaks sight without changing the player position.
    w.walls.push({ x: 0, z: -22.5, w: 4, d: 0.2, h: 5 })
    tick(5)
    if (g.status.wanted.spotted || !s.search.time) throw Error('Wall did not hide player')
    w.walls.pop()
    tick(5)
    if (!g.status.wanted.spotted || s.search.time) throw Error('No reacquisition')
    cop.x = 9
    cop.m.rotation.y = -Math.PI / 2
    for (const [i, target] of [targets[3], targets[4], cop].entries()) {
      stage(target)
      shoot()
      if (s.heat !== [2, 3, 3][i] || target.down <= 0)
        throw Error('Escalation threshold ' + i + ' got ' + s.heat)
    }
    for (const target of [targets[0], targets[1]]) {
      stage(target)
      shoot()
    }
    if (s.heat !== 4) throw Error('Escalating pursuit did not call backup')
    for (const target of officers.slice(1, 4)) {
      stage(target)
      shoot()
    }
    if (s.heat !== 5) throw Error('No emergency')
    s.z = -125
    tick(38)
    if (g.status.wanted.spotted || !g.status.wanted.progress || s.search.z < -50)
      throw Error('Search memory')
    const time = g.status.wanted.remaining
    g.input('KeyC')
    tick(2)
    if (g.status.wanted.remaining >= time) throw Error('Hiding bonus')
    g.save('manual')
    if (read('manual').search.z !== s.search.z) throw Error('Search lost on save')
    tick(260)
    if (s.heat || s.search) throw Error('Failed escape')
    console.log(
      'Passed initial shot, sustained fire, assault, weighted kills, wall cover, sight, reacquisition and escape',
    )
    for (const a of w.people) a.down = 120
    g.stop()
    g.recall()
    Object.assign(s, fresh(), { x: 0, z: -25, bag: 4, weather: 1 })
    Object.assign(cop, { x: 0, z: -17, down: 0, hp: 2 })
    cop.m.rotation.y = Math.PI
    g.patrols.gunshot()
    tick(40)
    if (!g.status.wanted.arrest || s.hp !== 100 || cop.z > -23)
      throw Error('Failed approach at one cane')
    w.walls.push({ x: 0, z: -24.4, w: 2, d: 0.12, h: 4 })
    tick(4)
    if (g.status.wanted.arrest || g.status.wanted.spotted) throw Error('Arrest through a wall')
    w.walls.pop()
    tick(9)
    if (!g.status.wanted.arrest) throw Error('Failed restart after cover')
    g.input('KeyS')
    tick(16)
    if (g.status.wanted.arrest || !s.heat) throw Error('Failed to break arrest by moving')
    g.stop()
    tick(85)
    if (s.heat || s.search || s.z > -300 || s.bag !== 2 || !last.includes('Busted'))
      throw Error('No arrest or wrong penalty')
    console.log('Passed approach, arrest cancellation, escape and booking')
    cop.down = 120
    const victim = targets[0]
    mount(0, -30)
    Object.assign(victim, { x: 0, z: -18, hp: 2, down: 0, panic: 0 })
    tick(38)
    if (victim.down <= 0 || s.heat !== 2 || s.search.reason !== 'Vehicular manslaughter')
      throw Error('Snowmobile collision')
    tick(6)
    if (s.heat !== 2) throw Error('Double counted impact')
    g.stop()
    g.patrols.clear()
    mount(0, -30)
    Object.assign(victim, { x: 0, z: -28, hp: 2, down: 0, panic: 0 })
    tick(14)
    if (victim.hp !== 1 || victim.down > 0 || s.heat !== 1) throw Error('Low-speed impact')
    const { surface } = await import('/src/valley.ts')
    for (let z = -300; z < -46; z++)
      if (surface(92 + 49 * Math.sin((z + 42) * 0.037), z) === 'Road')
        throw Error('Road across mountain')
    console.log('Passed low and high-speed snowmobile impacts and road removal')
    g.stop()
    g.patrols.clear()
    g.recall()
    tick(8)
    const dogDistance = () => Math.hypot(s.x - g.jax.pos.x, s.z - g.jax.pos.z)
    if (dogDistance() > 4) throw Error('Jax lost on recall')
    s.yaw = 0
    g.input('KeyW')
    tick(65)
    g.stop()
    if (dogDistance() > 5) throw Error('Jax lost during walk')
    press('KeyJ')
    tick(4)
    if (s.jaxFollowing || g.jax.pos.z !== -323.4 || read().jaxFollowing) throw Error('Dismiss to lair')
    press('KeyJ')
    tick()
    if (!s.jaxFollowing || dogDistance() > 4 || !read().jaxFollowing) throw Error('Call Jax')
    g.start(7)
    g.input('KeyW')
    tick(125)
    if (dogDistance() > 9) throw Error('Jax fell behind on ski run')
    console.log('Passed Jax walk, ski, lair, call and save checks')
    const oldSave = { ...fresh(), heat: 1.2, mode: 'Drive', ride: 3 }
    oldSave.cars[3] = { ...oldSave.cars[3], type: 3, load: 7, hp: 71 }
    delete oldSave.lastWeapon
    delete oldSave.search
    localStorage.setItem('frostfall-v1legacy', JSON.stringify(oldSave))
    const updated = read('legacy')
    if (
      updated.heat !== 2 ||
      updated.lastWeapon !== 0 ||
      updated.ride !== 3 ||
      updated.cars[3].load !== 7 ||
      updated.cars[3].hp !== 71 ||
      'type' in updated.cars[3]
    )
      throw Error('Vehicle conversion')
    console.log('Passed legacy pickup save conversion')
    return { results, descent }
  })
  assert.equal(report.descent, true)
  assert.deepEqual(report.results, [])
} finally {
  await browser.close()
}
