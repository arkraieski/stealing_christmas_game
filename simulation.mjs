// Integration test on the real Babylon world with drawing disabled for deterministic simulation.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('console', (message) => console.log(message.text()))
  await page.route('**/sim.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="/icon.svg"><body></body>',
    }),
  )
  await page.goto('http://127.0.0.1:5173/sim.html')
  const report = await page.evaluate(async () => {
    const {
      fresh, run, ops, chairlift, liftTowerZ, skiCourses, surface, ground, district, pt, Mission, Upgrade, Weapon, Weather, parkPosition,
      guns, scopeMagnification, jumps,
    } = await import('/src/valley.ts')
    const { renderer } = await import('/src/render.ts')
    const { build } = await import('/src/world.ts')
    const { rail, railPosition, railSurface } = await import('/src/parkRail.ts')
    const { read, saveSlots } = await import('/src/saves.ts')
    const { createCollisionMap } = await import('/src/collision.ts')
    const { createGame, giftRespawnSeconds, snowmobileReturnSeconds, theft, missionPay } =
      await import('/src/game.ts')
    const render = renderer(document.createElement('canvas'))
    render.draw = () => {}
    const world = build(),
      player = fresh()
    let lastNotice = ''
    let victoryScreens = 0
    const game = createGame(
      world,
      render,
      player,
      (screen) => {
        if (screen === 'Victory') victoryScreens++
      },
      (message, outcome) => (lastNotice = outcome ? outcome + ' · ' + message : message),
    )
    const secondsPerTick = 0.05
    const tick = (count = 1) => {
      for (let frame = 0; frame < count; frame++) game.frame(secondsPerTick)
    }
    const press = (keyCode) => {
      game.input(keyCode)
      game.keys.delete(keyCode)
    }
    // Recorded from 13cafd0. Frame-rate comparisons alone miss a handling
    // change that affects every run equally.
    const baseline = {
      fourSecondsOnSkis: { z: -264.509728, speed: 17.330272 },
      twoSecondsOnThrottle: { z: -14.622399, speed: 16.157034 },
      coastingSpeed: 13.603894,
      tolerance: 0.001,
    }
    function checkMotion(label, actual, expected) {
      if (!Number.isFinite(actual) || Math.abs(actual - expected) > baseline.tolerance)
        throw Error(label + ' changed from ' + expected + ' to ' + actual)
    }

    const mount = (x, z, load = 0, yaw = 0) => {
      game.recall()
      Object.assign(player, fresh(), { x, z })
      Object.assign(player.cars[0], { x, z, yaw, load })
      tick()
      press('KeyE')
      if (!game.status.engine) throw Error('Could not mount at ' + [x, z, game.status.prompt])
      game.input('KeyW')
    }
    const frameRates = [30, 60, 144]
    const officers = world.people.filter((agent) => agent.kind === 'Patrol')
    const officer = officers[0]
    const targets = world.people.filter((agent) => agent.kind === 'Shopkeeper')
    const { clearSight, Patrol, maxHeat } = await import('/src/patrol.ts')

    // The scenarios use one running game. Keep the transitions between them in order.
    checkHorizon()
    checkLodgeAndSave()
    checkPosts()
    checkSkiing()
    const completedDescent = checkDownhillDash()
    const failedMissions = checkRemainingMissions()
    checkTransport()
    checkSnowmobile()
    checkDismount()
    checkWeaponSwitching()
    checkHolsterAndArmory()
    checkSleighbucks()
    checkEscapeTimers()
    checkLineOfSight()
    checkEscalationAndEscape()
    checkArrest()
    checkLethalPatrolHit()
    checkImpactsAndRoads()
    checkCompanion()
    checkGiftRespawns()
    checkVictory()
    checkLocalDialogue()
    checkWantedMissionLock()
    checkTheftReports()
    checkCouriersAndEscape()
    checkParking()
    checkGarageBanking()
    checkPatrolSnowmobiles()
    checkNorthStar()
    checkSnowmanImpacts()
    checkTreeHeist()
    checkSkiSpins()
    checkParkRail()
    checkParkSession()
    checkRaceRecords()
    checkSavedTargets()
    checkReplayPayouts()
    checkSnowfall()
    checkDistrictCheer()
    return { failedMissions, completedDescent }

    function checkDistrictCheer() {
      stageQuietTown()
      for (const keeper of targets) keeper.down = 0
      const enabled = (meshes) => meshes.filter((mesh) => mesh.isEnabled()).length
      for (const [amount, layers, closed, keepers] of [
        [100, 4, 0, 5], [76, 4, 0, 5], [75, 3, 1, 4], [50, 2, 2, 2],
        [25, 1, 3, 0], [1, 1, 3, 0], [0, 0, 3, 0], [80, 4, 0, 5],
      ]) {
        player.cheer[2] = amount
        tick()
        if (enabled(world.decor[2]) !== layers || enabled(world.bulbs[2]) !== layers ||
            enabled(world.shutters) !== closed || enabled(targets.map((agent) => agent.mesh)) !== keepers)
          throw Error('Wrong market state at ' + amount)
        if (world.topper.isEnabled() !== !!amount || world.starGlow.isEnabled() !== !!amount ||
            !!world.clock.hour.rotation.z !== !!amount)
          throw Error('Wrong star or clock state at ' + amount)
        if (world.decor.some((group, area) => area !== 2 && enabled(group) !== 4))
          throw Error('Local blackout affected another district')
      }
      player.cheer.fill(0)
      player.christmasStolen = true
      player.found.push('star')
      tick()
      if (enabled(world.decor.flat()) || enabled(world.bulbs.flat()) || !world.coal.isEnabled())
        throw Error('Incorrect valley blackout')
      game.start(Mission.LostAndFound)
      for (const id of ['sock5', 'market']) {
        const goal = game.goals()[0]
        if (goal.id !== id) throw Error('Lost and Found target missing')
        Object.assign(player, { x: goal.x, z: goal.z })
        tick()
        press('KeyE')
        tick()
      }
      if (!world.topper.isEnabled() || world.coal.isEnabled() ||
          world.decor.some((group) => enabled(group) !== 1) || player.cheer.some((value) => value !== 20))
        throw Error('Restoring cheer did not relight each district')
      for (const item of world.things.filter((thing) => thing.kind === 'gift')) {
        if (world.walls.some((wall) =>
          Math.abs(wall.x - item.x) < wall.halfWidth + 0.45 &&
          Math.abs(wall.z - item.z) < wall.halfDepth + 0.45))
          throw Error('Inaccessible gift ' + item.id)
      }
      console.log('Passed local lighting, market closures, blackout, restoration and parcel clearance')
    }

    function checkSnowfall() {
      stageQuietTown()
      const flakes = render.scene.getMeshByName('snowfall')
      const visibleCount = () => flakes.isEnabled() ? flakes.subMeshes[0].verticesCount : 0
      player.weather = Weather.LightSnow
      tick(60)
      const light = visibleCount()
      player.weather = Weather.Blizzard
      tick()
      const rising = visibleCount()
      tick(60)
      if (!(light > 0 && light < rising && rising < visibleCount()))
        throw Error('Snowfall did not build gradually into a blizzard')
      player.settings.reduced = true
      tick()
      if (visibleCount()) throw Error('Reduced motion kept snowfall enabled')
      stageQuietTown()
      if (visibleCount()) throw Error('Clear weather inherited snow after clock reset')
      console.log('Passed snowfall transitions, reduced motion and clock reset')
    }

    function checkReplayPayouts() {
      for (const [id, expected] of [
        [Mission.GrumpyNeighbor, 1],
        [Mission.SilentNight, 2],
        [Mission.Evergreen, 3],
        [Mission.IceBreaker, 2],
        [Mission.ParkSession, 2],
        [Mission.ChristmasEve, 8],
        [Mission.HomeForTheHolidays, 6],
        [Mission.DownhillDash, 4],
        [Mission.SlalomSpecial, 3],
      ]) {
        const save = fresh()
        const offer = missionPay(save, id)
        if (offer.replay || offer.base !== ops[id].reward)
          throw Error('Incorrect first payout for ' + ops[id].name)
        save.history.push(id)
        const replay = missionPay(save, id)
        if (!replay.replay || replay.base !== expected)
          throw Error('Incorrect replay payout for ' + ops[id].name)
        save.history.push(id)
        if (missionPay(save, id).base !== expected)
          throw Error('Incorrect repeat payout for ' + ops[id].name)
      }
      stageQuietTown()
      Object.assign(player, pt('stash'))
      const mission = Mission.YuletideRedistribution
      for (const expectedBase of [4, 2, 2]) {
        game.start(mission)
        player.job.step = ops[mission].steps - 1
        player.bag = 3
        const credits = player.credits
        press('KeyG')
        const expected = credits + expectedBase + 1 + 3
        if (player.job || player.credits !== expected || read().credits !== expected)
          throw Error('Replay adjusted the clean bonus or gift payout')
      }
      console.log('Passed first and replay pay, rounding, banked gifts and clean bonuses')
    }

    function checkGarageBanking() {
      for (const index of [0, 1]) {
        stageQuietTown()
        const ride = player.cars[index]
        const other = player.cars[1 - index]
        Object.assign(player, {
          x: ride.x, z: ride.z, mode: 'Drive', ride: index, lastRide: index,
          bag: 2, credits: 5, stored: 39,
        })
        ride.load = 3
        other.load = 1
        tick()
        if (index === 1) {
          if (game.status.bankableCargo || game.canBankCargo(ride) || game.canBankCargo(other))
            throw Error('Town garage offered cargo banking')
          game.bankCargo(ride)
          game.bankCargo(other)
          press('KeyG')
          if (ride.load || other.load !== 1 || player.bag !== 5 || player.credits !== 5 || player.stored !== 39)
            throw Error('Town garage must transfer cargo without banking')
          press('KeyE')
          press('KeyG')
          if (ride.load !== 3 || player.bag !== 2 || player.credits !== 5)
            throw Error('Parked town snowmobile must still accept gifts')
          continue
        }
        if (game.status.bankableCargo !== 3 || game.canBankCargo(other)) throw Error('Lodge garage range')
        press('KeyG')
        const saved = read()
        if (player.credits !== 8 || player.stored !== 40 || player.bag !== 2 || other.load !== 1 ||
            ride.load || game.status.bankableCargo || saved.cars[index].load || saved.credits !== 8 ||
            saved.stored !== 40 || saved.ride !== index)
          throw Error('Garage banking must only cash out local cargo and save the payout')
        game.bankCargo(ride)
        if (player.credits !== 8) throw Error('Duplicate payout')
        press('KeyE')
        ride.load = 1
        press('KeyG')
        if (game.car() || ride.load || player.credits !== 9 || player.bag !== 2) throw Error('Parked cargo')
      }
      stageQuietTown()
      Object.assign(player, { x: 14, z: -312 })
      const vehicle = player.cars[0]
      vehicle.load = 3
      player.job = { id: Mission.SleighRide, step: 3, done: [], pristine: true, time: 60 }
      game.bankCargo(vehicle)
      if (game.status.bankableCargo || player.credits || vehicle.load !== 3) throw Error('Mission freight sold')
      player.job = { id: Mission.YuletideRedistribution, step: 3, done: [], pristine: true, time: 60 }
      player.bag = 3
      game.bankCargo(vehicle)
      if (player.credits !== 3 || player.bag !== 3 || player.job?.step !== 3)
        throw Error('Garage bypassed marked parcel delivery')
      console.log('Passed lodge-only banking, town transfers, overflow, saved payout and mission protection')
    }

    function checkPatrolSnowmobiles() {
      const models = render.scene.meshes.filter((mesh) => mesh.name === 'Patrol snowmobile')
      const sleds = game.patrols.sleds
      const stage = (z, tier) => {
        stageQuietTown()
        player.z = z
        for (const unit of officers) Object.assign(unit, unit.origin, { down: 0, hp: 2, panic: 0 })
        game.patrols.incident('Test pursuit', tier)
        tick()
      }
      stage(-218, maxHeat - 1)
      tick(40)
      if (sleds.length || models.some((mesh) => mesh.isEnabled())) throw Error('Early mounted patrol')
      stage(-25, maxHeat)
      if (!sleds[0]?.rider || !models[0]?.isEnabled()) throw Error('Missing town snowmobile')
      stage(-218, maxHeat)
      const garage = JSON.stringify(player.cars)
      const first = sleds[0]
      const rider = first.rider
      const start = first.z
      if (start > player.z || rider.mesh.isVisible) throw Error('Visible spawn or duplicate rider')
      tick(40)
      if (sleds.length !== 2 || !sleds[1].rider || !models.every((mesh) => mesh.isEnabled()))
        throw Error('Expected two mounted patrols')
      if (
        first.z <= start + 10 ||
        first.motion.speed <= 11.4 ||
        first.z !== rider.z ||
        !game.patrols.watching.has(rider) ||
        !game.status.coastingEngine?.gain
      )
        throw Error('Snowmobile pursuit, visibility or engine missing')
      tick(48)
      if (first.rider || !rider.mesh.isVisible || !rider.mesh.isEnabled() || sleds.length !== 2)
        throw Error('Expected close dismount and parked machine')
      tick(60)
      if (
        player.heat ||
        sleds.length ||
        models.some((mesh) => mesh.isEnabled()) ||
        JSON.stringify(player.cars) !== garage
      )
        throw Error('Patrol vehicles survived arrest or changed garage')

      // Let an officer dismount and reach the player, then actually ski away.
      // The same officer should run back, board and accelerate downhill.
      stage(-218, maxHeat)
      const parked = sleds[0]
      const driver = parked.rider
      tick(88)
      if (parked.rider || parked.assigned !== driver || parked.returning)
        throw Error('Officer lost assigned sled or abandoned close pursuit')
      press('KeyQ')
      game.input('KeyW')
      let walkedBack = false
      const distanceToSled = () => Math.hypot(driver.x - parked.x, driver.z - parked.z)
      for (let frame = 0; frame < 100 && !parked.rider; frame++) {
        const before = distanceToSled()
        tick()
        if (parked.returning && !parked.rider && distanceToSled() < before) walkedBack = true
        if (parked.rider && before > 2) throw Error('Officer teleported back to sled')
      }
      if (!walkedBack || parked.rider !== driver || driver.mesh.isVisible || !sleds.includes(parked))
        throw Error('Officer failed to recover original snowmobile')
      const remountZ = parked.z
      tick(34)
      game.stop()
      if (parked.z <= remountZ || parked.motion.speed <= 11.4 || !game.patrols.mountOf(driver))
        throw Error('Snowmobile failed to resume pursuit')

      stage(-218, maxHeat)
      const waiting = sleds[0]
      const onFoot = waiting.rider
      tick(88)
      // The player is visible downhill, but the path back to the sled is blocked.
      world.walls.push({
        x: waiting.x,
        z: (onFoot.z + waiting.z) / 2,
        halfWidth: 6,
        halfDepth: 0.1,
        topY: 200,
      })
      player.z += 34
      tick(2)
      world.walls.pop()
      if (waiting.returning || waiting.rider) throw Error('Officer returned through a wall')
      tick(2)
      if (!waiting.returning) throw Error('Officer ignored widening gap')
      player.z = onFoot.z + 3
      tick(2)
      if (waiting.rider || waiting.returning) throw Error('Officer ignored nearby player to remount')
      onFoot.down = 25
      tick()
      if (waiting.assigned) throw Error('Downed officer retained vehicle assignment')

      stage(-218, maxHeat)
      const mounted = sleds[0].rider
      player.z = -90
      tick(10)
      if (player.search.z !== -218 || game.status.wanted.spotted)
        throw Error('Mounted patrol tracked hidden player')
      player.search.time = 75 - secondsPerTick
      tick(2)
      if (
        player.heat ||
        sleds.length ||
        !mounted.mesh.isVisible ||
        models.some((mesh) => mesh.isEnabled())
      )
        throw Error('Mounted patrol failed to stand down')
      console.log(
        'Passed five-cane dispatch, pursuit, dismount, remount, arrest, search and fleet cleanup',
      )
    }

    function stageQuietTown() {
      game.patrols.clear()
      game.recall()
      Object.assign(player, fresh(), { x: 0, z: -25, weather: Weather.Clear })
      for (const agent of world.people) agent.down = 600
      tick()
    }

    function checkTheftReports() {
      const visit = (id) => {
        const thing = world.things.find((candidate) => candidate.id === id)
        Object.assign(player, { x: thing.x, z: thing.z })
        tick()
      }
      stageQuietTown()
      visit('gift15')
      const witness = targets[0]
      Object.assign(witness, { x: player.x + 4, z: player.z, down: 0, panic: 0 })
      const wall = { x: player.x + 2, z: player.z, halfWidth: 0.1, halfDepth: 2, topY: 200 }
      world.walls.push(wall)
      player.x += 2.5
      press('KeyE')
      if (player.bag || player.recentThefts.length) throw Error('Grabbed a present through a wall')
      player.x -= 2.5
      tick()
      press('KeyE')
      world.walls.pop()
      if (player.heat || player.bag !== 1) throw Error('Witness saw theft through wall')
      witness.down = 600
      visit('gift0')
      press('KeyE')
      if (player.heat) throw Error('Early parcel alarm')
      game.save()
      Object.assign(player, read())
      visit('gift1')
      if (!game.status.prompt.includes('Parcel alarm')) throw Error('Missing parcel warning')
      press('KeyE')
      if (player.heat !== 1 || player.search.reason !== 'Parcel alarm')
        throw Error('Missing parcel alarm')
      visit('gift2')
      press('KeyE')
      if (player.heat !== 1) throw Error('Repeated theft stacked canes')
      game.patrols.clear()
      player.elapsed += theft.windowSeconds + 1
      visit('gift4')
      press('KeyE')
      if (player.heat || player.recentThefts.length !== 1) throw Error('Expired thefts triggered an alarm')
      for (const observer of [witness, officer]) {
        stageQuietTown()
        visit('gift15')
        Object.assign(observer, { x: player.x + 4, z: player.z, down: 0, panic: 0 })
        tick()
        press('KeyE')
        if (player.heat !== 1 || !player.search.reason.includes('theft'))
          throw Error('Missing report from ' + observer.kind)
        game.patrols.clear()
        visit('man0')
        Object.assign(observer, { x: player.x + 1, z: player.z, panic: 0 })
        press('KeyE')
        if (player.heat !== 1 || !player.search.reason.includes('Vandalism'))
          throw Error('Missing vandalism report from ' + observer.kind)
      }
      stageQuietTown()
      game.start(Mission.NorthPoleLogistics)
      visit('switch0')
      press('KeyE')
      if (player.heat !== 2 || player.job.step !== 0) throw Error('Depot alarm did not start pursuit')
      console.log('Passed witnesses, wall cover, rapid theft, vandalism and depot response')
    }

    function checkCouriersAndEscape() {
      stageQuietTown()
      game.start(Mission.ExpressDelivery)
      const couriers = world.people.filter((agent) => agent.kind === 'Courier')
      const first = couriers[0]
      Object.assign(first, { x: player.x, z: player.z + 8, panic: 0 })
      first.mesh.rotation.y = Math.PI
      const before = first.z
      tick(3)
      if (first.z <= before || !first.panic) throw Error('Approached courier did not flee')
      first.z = player.z + 4
      press('KeyE')
      if (player.job.step) throw Error('Remote courier robbery')
      first.z = player.z + 1.5
      world.walls.push({ x: player.x, z: player.z + 0.75, halfDepth: 0.1, halfWidth: 2, topY: 5 })
      press('KeyE')
      world.walls.pop()
      if (player.job.step) throw Error('Courier robbery through a wall')
      for (const courier of couriers) {
        Object.assign(courier, { x: player.x, z: player.z + 1 })
        press('KeyE')
        if (player.heat !== 1) throw Error('Each robbery should report at one cane')
      }
      if (player.bag !== 3 || player.credits || player.history.length || game.goals().length)
        throw Error('Premature courier payout')
      Object.assign(player, read())
      const remaining = player.job.time
      tick(200)
      if (player.job?.time !== remaining || player.credits || !player.heat)
        throw Error('Job clock or payout changed during escape')
      tick(110)
      const expected = ops[Mission.ExpressDelivery].reward + 1
      if (
        player.job ||
        player.credits !== expected ||
        player.history.length !== 1 ||
        read().credits !== expected
      )
        throw Error('Courier reward not granted once on escape')
      console.log('Passed courier flight, reach, cover, reports, saved escape and delayed payout')
    }

    function checkParking() {
      stageQuietTown()
      const [first, second] = player.cars
      const home = { x: first.x, z: first.z }
      Object.assign(first, { x: 0, z: -25, hp: 73, load: 2 })
      press('KeyE')
      press('KeyE')
      player.elapsed += snowmobileReturnSeconds + 1
      tick(21)
      if (first.x !== 0 || player.lastRide !== 0) throw Error('Last ride was moved')
      Object.assign(second, { x: 0, z: 6 })
      Object.assign(player, { x: second.x, z: second.z })
      tick()
      press('KeyE')
      press('KeyE')
      if (player.lastRide !== 1 || !first.returnAt) throw Error('No return scheduled after switching')
      game.save()
      Object.assign(player, read())
      Object.assign(player, { x: 30, z: 50, elapsed: first.returnAt - 2 })
      tick(21)
      if (player.cars[0].x !== 0) throw Error('Old ride returned early')
      Object.assign(player, { x: 0, z: -25 })
      tick(42)
      if (player.cars[0].x !== 0) throw Error('Old ride vanished beside player')
      Object.assign(player, { x: 30, z: 50 })
      tick(21)
      const parked = player.cars[0]
      if (
        parked.x !== home.x ||
        parked.z !== home.z ||
        parked.hp !== 73 ||
        parked.load !== 2 ||
        player.lastRide !== 1 ||
        player.cars[1].z !== second.z
      )
        throw Error('Incorrect parking reset')
      console.log('Passed saved parking timer, proximity, protected last ride, cargo and damage')
    }

    function checkWantedMissionLock() {
      game.recall()
      Object.assign(player, fresh(), { history: [Mission.DownhillDash], x: 0, z: -25 })
      game.patrols.gunshot()
      if (game.start(Mission.DownhillDash) || player.job || player.z !== -25)
        throw Error('Wanted player started a job or teleported')
      game.patrols.clear()
      game.start(Mission.Whiteout)
      const activeJob = player.job
      if (!activeJob) throw Error('Could not start a job after escaping')
      game.patrols.gunshot()
      for (let tier = 1; tier <= maxHeat; tier++) {
        player.heat = tier
        const before = JSON.stringify(player)
        for (const id of ops.keys()) {
          if (game.start(id) || player.job !== activeJob || JSON.stringify(player) !== before)
            throw Error('Wanted job change at tier ' + tier + ' for ' + ops[id].name)
        }
      }
      game.patrols.clear()
      if (!game.start(Mission.DownhillDash)) throw Error('Replay blocked at zero heat')
      console.log('Passed mission start, restart and replay restrictions at all wanted levels')
    }

    function checkLocalDialogue() {
      game.recall()
      Object.assign(player, fresh(), { x: 0, z: -310 })
      Object.assign(targets[0], { x: player.x, z: player.z + 1, down: 0 })
      const formerRewardInterval = 67
      player.elapsed = formerRewardInterval - secondsPerTick / 2
      lastNotice = ''
      tick()
      if (lastNotice) throw Error('Unexpected timed notification: ' + lastNotice)
      press('KeyE')
      if (!lastNotice.startsWith('Shopkeeper · ') || player.credits !== 0)
        throw Error('Talking to a local should only show dialogue')
      console.log('Passed uninterrupted local dialogue without a currency reward')
    }

    function checkHorizon() {
      // A settled bank used to leave a stale up vector, flipping the horizon
      // on a half-turn at steep pitch. Inspect Babylon's actual camera basis.
      const camera = render.camera
      for (const pitch of [1.34, -1.34, 0.18]) {
        camera.rotation.set(pitch, 0, 0.09)
        camera.getViewMatrix(true)
        for (let frame = 0; frame <= 32; frame++) {
          camera.rotation.set(pitch, (frame * Math.PI) / 8, 0)
          const basis = camera.getViewMatrix(true).clone().invert().m
          if (Math.abs(basis[1]) > 0.0001 || Math.abs(basis[5] - Math.cos(pitch)) > 0.0001)
            throw Error('Camera up axis drift')
        }
      }
      console.log('Horizon stable through full turns after banking')
    }

    function checkParkRail() {
      stageQuietTown()
      function ride(hz, twinTips, exit = '', weather = Weather.Clear) {
        Object.assign(player, fresh(), { weather, twinTips, up: twinTips ? [Upgrade.TwinTips] : [] })
        game.start(Mission.ParkSession)
        game.input('KeyW')
        let launched = false
        let contactTime = 0
        let released = false
        let entrySpeed = 0
        let lastContact = 0
        for (let frame = 0; frame < 11 * hz; frame++) {
          const approach = parkPosition(player.x, player.z)
          if (exit === 'miss' && approach.along >= -10 && approach.along < -8) game.input('KeyD')
          if (exit === 'miss' && approach.along >= -8) game.keys.delete('KeyD')
          game.frame(1 / hz)
          const status = game.status
          const { along, across } = railPosition(player.x, player.z)
          if (status.air && player.job.step) throw Error('Awarded a trick before landing')
          if (status.grinding) {
            if (!launched || released || exit === 'miss') throw Error('Invalid rail attachment')
            const height = ground(player.x, player.z) + status.air
            if (Math.abs(height - railSurface(along).y) > 0.001) throw Error('Rail height drift')
            if (!contactTime) entrySpeed = status.speed
            lastContact = along
            contactTime += 1 / hz
            if (exit && contactTime >= 0.2) game.input(exit)
          } else if (contactTime) released = true
          else if (status.air) launched = true
          if (!launched || status.air) continue
          if (status.fallen || player.hp !== 100 || status.speed < 8) throw Error('Unstable rail exit')
          if (exit === 'miss') {
            if (player.job.step) throw Error('Missed rail counted as a trick')
            return
          }
          if (!released) throw Error('Could not grind from Park Session')
          if (!exit) {
            if (contactTime < 0.8 || lastContact < rail.end - 1 || status.speed <= entrySpeed ||
              Math.abs(across) > 0.1 || player.job.done.join() !== 'rail')
              throw Error('Incomplete or uncredited grind')
            // A centered slide should feed the first jump without a corrective carve.
            const lip = jumps[0]
            for (let i = 0; i < 3 * hz && player.z < lip; i++) game.frame(1 / hz)
            const offset = player.x - run(1, lip)
            if (Math.abs(offset) > 1 || player.z < lip || !game.status.air || game.status.fallen)
              throw Error('Rail missed first jump by ' + offset + 'm')
            for (let i = 0; i < 3 * hz && game.status.air; i++) game.frame(1 / hz)
            if (game.status.air || game.status.fallen || player.job.done.join() !== 'rail,jump')
              throw Error('Failed to link rail and first landing')
            press('KeyT')
            if (player.job.step !== 2 || read().job.step !== 2 || player.z !== fresh().z)
              throw Error('New lap lost park progress')
          } else {
            if (lastContact >= rail.end - 3) throw Error('Rail exit input ignored')
            if (exit === 'Space' && player.job.done.includes('rail')) throw Error('Brief tap counted as slide')
            if (exit === 'KeyA' && across > -1) throw Error('Did not slide off left')
            if (exit === 'KeyD' && across < 1) throw Error('Did not slide off right')
          }
          return
        }
        throw Error('Missing park jump or landing')
      }
      for (const hz of frameRates) {
        ride(hz, false)
        ride(hz, true)
      }
      for (const exit of ['KeyA', 'KeyD', 'Space', 'miss']) ride(120, true, exit)
      ride(120, false, 'Space', Weather.Blizzard)
      console.log('Passed rail-to-jump link, both ski pairs, side exits, pop-off and missed landing')
    }

    function steerToward(target) {
      const bearing = Math.atan2(target.x - player.x, target.z - player.z)
      const correction = bearing - game.status.heading
      if (Math.abs(correction) > 0.09) game.input(correction > 0 ? 'KeyD' : 'KeyA')
    }

    function checkRaceRecords() {
      for (const id of [Mission.DownhillDash, Mission.SlalomSpecial]) {
        stageQuietTown()
        const course = ops[id]
        function descend(delay) {
          const record = player.best[id]
          game.start(id)
          if (player.job.time !== (record ?? course.timeLimit) || player.job.timeToBeat !== record)
            throw Error('Wrong race deadline for ' + course.name)
          if (delay) tick(delay)
          const { splits, maxHeading } = driveCourse(id)
          if (id === Mission.DownhillDash && !delay) {
            // At full speed the turns should arrive evenly, without sharp corrections.
            if (splits.length !== course.steps - 1 || Math.min(...splits) < 0.95 ||
                Math.max(...splits) - Math.min(...splits) > 0.18 || maxHeading > Math.PI / 6)
              throw Error('Uneven Dash turns ' + JSON.stringify({ splits, maxHeading }))
            console.log('Dash turn intervals', JSON.stringify(splits), 'peak heading', maxHeading)
          }
          if (player.job || read().best[id] !== player.best[id]) throw Error('Unsaved race result')
        }
        descend(12)
        const first = player.best[id]
        const credits = player.credits
        if (!(first > 0 && first < course.timeLimit) || !lastNotice.includes('New best'))
          throw Error('Missing first finish time')
        descend(12)
        if (player.best[id] !== first || player.credits !== credits || player.history.length !== 1)
          throw Error('Exact tie earned a replay payout')
        descend(0)
        const faster = player.best[id]
        if (!(faster < first) || player.history.length !== 2 || player.credits !== credits + course.reward + 1)
          throw Error('Faster run failed to set a new record')
        descend(12)
        if (player.best[id] !== faster || player.history.length !== 2)
          throw Error('Slower run replaced the record')
        stageQuietTown()
        Object.assign(player, { weather: Weather.Blizzard, elapsed: 109, up: [Upgrade.RacingEdges] })
        game.start(id)
        driveCourse(id)
        if (!player.history.includes(id) || player.weather !== Weather.Blizzard)
          throw Error('Race conditions changed during ' + course.name)
      }
      stageQuietTown()
      player.best[Mission.ChristmasEve] = 90
      player.history = [0, 1, 2, 3, 4]
      game.start(Mission.ChristmasEve)
      if (player.job.time !== ops[Mission.ChristmasEve].timeLimit)
        throw Error('Mixed mission incorrectly used a race deadline')
      console.log('Passed both ski races, saved records, ties, faster and slower replays')
    }

    function checkParkSession() {
      stageQuietTown()
      Object.assign(player, fresh(), { weather: Weather.Clear })
      game.start(Mission.ParkSession)
      const credits = player.credits
      if (player.job.time) throw Error('Park session has a clock')
      game.input('KeyW')
      // Ride the entire rail, spin right toward the bend and line up the next jump.
      for (let frame = 0; frame < 60 * 25 && player.job; frame++) {
        // Open up after the spin so the skis are straight enough to land at rail speed.
        if (game.status.air && player.job.step && game.status.heading > 0.62) game.keys.delete('KeyD')
        const [target] = game.goals()
        if (target?.id === 'gate') throw Error('Race gate in the park')
        if (player.job.step && target && !game.status.air) {
          game.keys.delete('KeyA')
          game.keys.delete('KeyD')
          const toLip = target.z - player.z
          if (toLip < 2.2 && !player.job.done.includes('spin')) game.input('KeyD')
          else if (toLip > 4) {
            // Follow the bend between jumps before aiming at the next lip.
            const z = player.z + 18
            steerToward(toLip > 26 ? { x: run(1, z), z } : target)
          }
        }
        game.frame(1 / 60)
      }
      const session = Mission.ParkSession
      if (!player.history.includes(session) || player.credits !== credits + ops[session].reward + 1 ||
          game.status.air || player.best[session] !== undefined)
        throw Error('Failed untimed session or clean landing bonus')
      console.log('Passed full freestyle session on all-mountain skis')
    }

    function checkSkiSpins() {
      stageQuietTown()
      function jump(twinTips, carve, releaseAfter = Infinity) {
        game.start(Mission.ParkSession)
        press('KeyQ')
        Object.assign(player, {
          // Approach the original jump below the rail, clear of its downhill span.
          x: run(1, -225), z: -252, yaw: 0, hp: 100, twinTips,
          up: twinTips ? [Upgrade.TwinTips] : [],
        })
        press('KeyQ')
        const step = () => game.frame(1 / 120)
        game.input('KeyW')
        for (let frame = 0; frame < 750 && !game.status.air; frame++) {
          if (player.z >= -227) game.input(carve)
          step()
        }
        if (!game.status.air) throw Error('Missed park takeoff')
        const start = game.status.heading
        const lookOffset = player.yaw - start
        let frames = 0
        while (game.status.air && frames < 300) {
          if (++frames === releaseAfter) game.keys.delete(carve)
          step()
        }
        game.keys.delete(carve)
        if (game.status.air || Math.abs(player.yaw - game.status.heading - lookOffset) > 1e-6)
          throw Error('Spin disrupted free look or failed to land')
        return {
          degrees: (game.status.heading - start) * 180 / Math.PI,
          x: player.x, z: player.z, frames,
        }
      }
      const standard = jump(false, 'KeyD')
      const early = jump(true, 'KeyD', 4)
      if (game.status.fallen || game.status.ridingSwitch) throw Error('Failed to check spin on release')
      const held = jump(true, 'KeyD')
      if (!player.job.done.includes('spin') || !player.job.done.includes('jump'))
        throw Error('Landed switch spin did not count')
      if (held.degrees < 150 || held.degrees > 210 || standard.degrees < 30 ||
          held.degrees <= standard.degrees || early.degrees >= held.degrees / 2)
        throw Error('Ski rotation did not respond to equipment or release')
      for (const other of [early, standard])
        if (other.frames !== held.frames || other.x !== held.x || other.z !== held.z)
          throw Error('Air rotation changed momentum')
      tick(10)
      if (!game.status.ridingSwitch || player.z <= held.z || game.status.speed < 12)
        throw Error('Lost downhill momentum after switch landing')
      const left = jump(true, 'KeyA')
      if (left.degrees > -150 || !game.status.ridingSwitch) throw Error('Failed left spin')
      jump(true, 'KeyD', 26)
      if (!game.status.fallen || game.status.ridingSwitch) throw Error('Sideways landing escaped wipeout')
      if (player.job.step || player.job.pristine) throw Error('Wipeout earned a trick or kept the bonus')
      console.log('Passed park spins, release control, flight path, switch landing and edge catch')
    }

    function checkLodgeAndSave() {
      let wallHits = world.things
        .filter(
          (thing) =>
            !['door', 'facility'].includes(thing.kind) &&
            world.walls.some(
              (wall) =>
                Math.abs(wall.x - thing.x) < wall.halfWidth + 0.32 &&
                Math.abs(wall.z - thing.z) < wall.halfDepth + 0.32,
            ),
        )
        .map((thing) => thing.id)
      console.log('Embedded items:', wallHits.join(', '))
      tick()
      game.input('KeyW')
      tick(10)
      game.stop()
      press('KeyE')
      console.log('Pickup', player.bag, player.found)
      game.save('manual')
      if (read('manual').bag !== 1) throw Error('Save failed')
      press('KeyT')
      game.input('KeyW')
      tick(54)
      game.stop()
      console.log('Walk to HQ', player.z, game.status.prompt)
      if (game.status.prompt !== 'Operations console') throw Error('Lodge entry')
    }

    function checkSkiing() {
      // Same slope, same input, different display frame rates.
      const runs = []
      for (const hz of frameRates) {
        game.start(Mission.DownhillDash)
        game.input('KeyW')
        for (let frame = 0; frame < 4 * hz; frame++) {
          game.frame(1 / hz)
          if (game.status.air || game.status.fallen > 0) throw Error('Lost contact on groomed trail')
        }
        runs.push([player.z, game.status.speed])
      }
      checkMotion('Ski position', runs[0][0], baseline.fourSecondsOnSkis.z)
      checkMotion('Ski speed', runs[0][1], baseline.fourSecondsOnSkis.speed)
      console.log('Ski runs at 30, 60 and 144 Hz:', JSON.stringify(runs))
      for (const [z, speed] of runs)
        if (
          Math.abs(z - runs[0][0]) > baseline.tolerance ||
          Math.abs(speed - runs[0][1]) > baseline.tolerance
        )
          throw Error('Frame rate dependent skiing')
      game.mouse(500, 30)
      const oldX = player.x
      press('Space')
      let apex = 0
      for (let frame = 0; frame < 20; frame++) {
        tick()
        apex = Math.max(apex, game.status.air)
      }
      console.log('Jump height, drift, HP', apex, player.x - oldX, player.hp)
      if (
        game.status.air > 0 ||
        apex < 0.5 ||
        apex > 1.6 ||
        player.hp < 100 ||
        Math.abs(player.x - oldX) > 0.01
      )
        throw Error('Jump or free look instability')
      game.button(1, true)
      game.stop()
      game.input('KeyS')
      tick(50)
      const stopped = player.z
      tick(20)
      if (game.status.speed > 0.001 || Math.abs(stopped - player.z) > 0.01) throw Error('Brake creep')
      game.stop()
      game.input('KeyD')
      tick(5)
      game.stop()
      if (game.status.heading <= 0.05) throw Error('No steering')
      game.start(Mission.DownhillDash)
      player.x = run(1, -225)
      player.z = -241
      game.input('KeyW')
      let lipHeight = 0
      for (let frame = 0; frame < 65; frame++) {
        tick()
        lipHeight = Math.max(lipHeight, game.status.air)
      }
      console.log('Park jump', lipHeight, player.hp, player.z)
      if (lipHeight < 1 || game.status.air || player.hp < 100) throw Error('Unstable jump ramp')
    }

    function checkPosts() {
      const { blocked } = createCollisionMap(world.walls, () => true)
      function check(x, z, height) {
        if (!blocked(x, z, 0, ground(x, z) + height)) throw Error('Missing post at ' + [x, z])
      }
      const { centerX, spans } = chairlift
      for (let i = 0; i <= spans; i++) check(centerX, liftTowerZ(i), 7.9)
      for (const x of [-30, -18, 19, 31, 66])
        for (const z of [-38, 4, 41, 80, 121, 163]) if (x !== 66 || z !== 41) check(x, z, 5)
      for (const x of [-8.7, 8.7]) for (const z of [20, 66]) check(x, z, 7)
      stageQuietTown()
      Object.assign(player, { x: 19, z: 0, yaw: 0 })
      game.input('KeyW')
      tick(24)
      if (player.z < 3.3 || player.z > 3.45) throw Error('Walked through lamp at ' + player.z)
      game.start(Mission.DownhillDash)
      player.x = centerX
      game.input('KeyW')
      for (let i = 0; i < 80 && !game.status.fallen; i++) tick()
      if (!game.status.fallen || Math.abs(player.z - (liftTowerZ(1) - 0.66)) > 0.2)
        throw Error('Missed tower at ' + player.z)
      stageQuietTown()
      for (const [x, z, postZ] of [[19, -16, 4], [centerX, -305, liftTowerZ(1)]]) {
        mount(x, z)
        tick(55)
        if (player.z >= postZ || player.z < postZ - 3 || !(game.car()?.hp < 100))
          throw Error('Snowmobile missed post at ' + [x, postZ])
        game.stop()
      }
      stageQuietTown()
      console.log('Passed lift and light post collisions')
    }

    // Use only the normal movement controls. Set up each turn a fraction of a second early.
    function driveCourse(id) {
      const { gates, limit } = skiCourses[id]
      const sled = player.mode === 'Sled'
      const splits = []
      let previousGate, maxHeading = 0
      // Sled runners need an earlier turn and a slower entry than ski edges.
      const lead = sled ? 0.68 : id === Mission.DownhillDash ? 0.4 : 0.26
      const brakeAbove = sled ? 16 : id === Mission.SlalomSpecial ? 17 : Infinity
      for (let frame = 0; frame < limit / secondsPerTick && player.job; frame++) {
        const i = player.job.step, gate = gates[i], speed = game.status.speed
        const target = gate.z - player.z < speed * lead && gates[i + 1] ? gates[i + 1] : gate
        const error = Math.atan2(target.x - player.x, target.z - player.z) - game.status.heading
        for (const key of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) game.keys.delete(key)
        if (Math.abs(error) > 0.07) game.input(error > 0 ? 'KeyD' : 'KeyA')
        game.input(speed > brakeAbove ? 'KeyS' : 'KeyW')
        tick()
        maxHeading = Math.max(maxHeading, Math.abs(game.status.heading))
        if (player.job?.step !== i) {
          if (previousGate !== undefined) splits.push((frame - previousGate) * secondsPerTick)
          previousGate = frame
        }
        if (game.status.fallen) throw Error('Obstructed gate on ' + ops[id].name + ' at ' + [player.x, player.z])
      }
      game.stop()
      console.log(ops[id].name, player.mode, lastNotice)
      return { splits, maxHeading }
    }

    function checkDownhillDash() {
      const id = Mission.DownhillDash
      stageQuietTown()
      const legacy = { ...player, best: { [id]: 12, [Mission.IceBreaker]: 22 }, job: { id, step: 6 } }
      delete legacy.nineGateDashTime
      delete legacy.originalRaceTimes
      delete legacy.archRaceTimes
      localStorage.setItem(saveSlots.manual, JSON.stringify(legacy))
      const restored = read('manual')
      if (restored.job || restored.originalRaceTimes[id] !== 12 || restored.best[id] ||
          restored.best[Mission.IceBreaker] !== 22) throw Error('Old course record migration')
      legacy.originalRaceTimes = { [id]: 15 }
      localStorage.setItem(saveSlots.manual, JSON.stringify(legacy))
      const archived = read('manual')
      if (archived.job || archived.archRaceTimes[id] !== 12 || archived.originalRaceTimes[id] !== 15 ||
          archived.best[id]) throw Error('Arch course record migration')
      legacy.archRaceTimes = { [id]: 14 }
      legacy.best[Mission.SlalomSpecial] = 16
      legacy.job.step = 8
      localStorage.setItem(saveSlots.manual, JSON.stringify(legacy))
      const dashSave = read('manual')
      if (dashSave.job || dashSave.nineGateDashTime !== 12 || dashSave.best[id] ||
          dashSave.best[Mission.SlalomSpecial] !== 16) throw Error('Nine-gate Dash migration')
      localStorage.removeItem(saveSlots.manual)
      const { gates, halfWidth, penalty } = skiCourses[id]
      // Each opening stays on its own side, including the final crossing.
      for (const [index, gate] of gates.entries()) {
        if (gate.x * (index % 2 ? 1 : -1) <= halfWidth) throw Error('Dash gate failed to change sides')
      }
      // Check the outside edges of the fabric and poles as well as the scoring line.
      game.start(id)
      for (let step = 0; step < gates.length; step++) {
        player.job.step = step
        tick()
        const visible = render.scene.meshes.filter(m => m.name === 'ski gate' && m.isEnabled())
        if (visible.length !== Math.min(3, gates.length - step)) throw Error('Dash preview count')
        for (const mesh of visible) {
          const { minimum, maximum } = mesh.getBoundingInfo().boundingBox
          if (minimum.x <= -8 || maximum.x >= 8) throw Error('Dash panel outside the run')
        }
      }
      for (const delta of [-0.05, 0.05]) {
        game.start(id)
        player.z = gates[0].z - 0.03
        player.x = gates[0].x + halfWidth + delta
        game.input('KeyW')
        tick(5)
        if (player.job.done[0] !== (delta > 0 ? 'miss' : 'gate')) throw Error('Incorrect gate edge')
      }
      stageQuietTown()
      for (const race of [id, Mission.SlalomSpecial]) {
        game.start(race)
        game.input('KeyW')
        for (let frame = 0; frame < 180 && player.job; frame++) tick()
        if (player.job || player.history.length || player.best[race] || !lastNotice.includes('Missed gate'))
          throw Error('Straight descent accepted on ' + ops[race].name + ' ' + lastNotice)
        stageQuietTown()
      }
      game.start(id)
      const start = player.elapsed
      game.input('KeyW')
      for (let i = 0; i < 160 && player.job?.step < 2; i++) tick()
      if (player.job?.pristine || player.job?.done[1] !== 'miss' || !lastNotice.includes('+' + penalty + 's'))
        throw Error('Missed gate penalty missing')
      const credits = player.credits
      driveCourse(id)
      const expected = player.elapsed - start + penalty
      if (player.credits !== credits + ops[id].reward || Math.abs(player.best[id] - expected) > secondsPerTick)
        throw Error('Dash recovery or time penalty failed')
      stageQuietTown()
      game.start(id)
      press('KeyF')
      if (player.mode !== 'Sled') throw Error('Missing race sled')
      driveCourse(id)
      return player.history.includes(id)
    }

    function checkRemainingMissions() {
      const failedMissions = []
      for (let id of [
        Mission.SilentNight,
        Mission.YuletideRedistribution,
        Mission.Evergreen,
        Mission.ExpressDelivery,
        Mission.NorthPoleLogistics,
        Mission.GrumpyNeighbor,
        Mission.SleighRide,
        Mission.Whiteout,
        Mission.StockingStuffer,
        Mission.LostAndFound,
        Mission.IceBreaker,
        Mission.ChristmasEve,
        Mission.Snowball,
      ]) {
        game.recall()
        Object.assign(player, fresh(), { history: [0, 1, 2, 3, 4, 5], up: [Upgrade.CargoRack] })
        tick()
        if (id === Mission.YuletideRedistribution || id === Mission.ChristmasEve)
          player.stored = game.storeMax()
        game.start(id)
        if (id === Mission.Snowball) {
          if (player.weapon >= 0) throw Error('Mission drew a weapon')
          press('Digit1')
          tick(6)
        }
        tick()
        for (let attempt = 0; player.job && attempt < 10; attempt++) {
          let goals = game.goals(),
            target = goals[0]
          if (id === Mission.NorthPoleLogistics && player.job.step < 3)
            target = goals.find(
              (candidate) => candidate.id === ['switch1', 'switch2', 'switch0'][player.job.step],
            )
          if (!target) break
          if (id === Mission.ChristmasEve && player.job.step >= 5 && player.heat !== player.job.step - 3)
            throw Error('Missing finale escalation at step ' + player.job.step)
          if (id === Mission.ChristmasEve && player.job.step === 4) {
            Object.assign(player, { mode: 'Drive', ride: 3 })
          }
          if (id === Mission.ChristmasEve && player.job.step === 5) press('KeyE')
          player.x = target.x
          player.z = target.z
          if (id === Mission.Snowball) {
            player.z -= 4
            player.pitch = 0.16
            player.yaw = 0
            tick()
            game.button(0, true)
            tick(4)
            game.button(0, false)
            tick(5)
          } else if (target.auto) tick()
          else {
            tick()
            press('KeyE')
            tick()
          }
        }
        if (player.job?.step === ops[id].steps && player.heat) {
          if (
            !ops[id].requiresEscape ||
            game.goals().length ||
            !game.objective().includes('Lose the patrol')
          )
            throw Error('Missing escape objective ' + ops[id].name)
          if (player.history.length !== 6) throw Error('Recorded job before escape')
          if (id === Mission.ChristmasEve && (player.heat !== 4 || player.credits))
            throw Error('Finale escalated incorrectly or paid early')
          game.patrols.clear()
          tick()
        }
        console.log(ops[id].name, player.job?.step ?? 'complete', game.status.prompt, lastNotice)
        if (player.job || player.history.length !== 7) failedMissions.push(id)
      }
      return failedMissions
    }

    function checkTransport() {
      // Exercise the transport controls independently of mission staging.
      game.recall()
      Object.assign(player, fresh(), { x: 14, z: -308, bag: 2 })
      tick()
      press('KeyE')
      if (player.ride !== 0) throw Error('Snowmobile entry')
      press('KeyG')
      if (game.car().load !== 2 || player.bag !== 0) throw Error('Cargo loading')
      game.input('KeyW')
      tick(40)
      game.stop()
      console.log('Summit departure', player.x, player.z, game.status.speed)
      if (player.z <= -304) throw Error('Vehicle did not advance')
      press('KeyG')
      press('KeyE')
      if (game.car() || player.bag !== 2) throw Error('Exit and unload')
      game.recall()
      game.mouse(Math.PI / 0.0024, 0)
      press('KeyF')
      game.input('KeyW')
      tick(80)
      game.stop()
      if (player.z <= -290 || player.mode !== 'Sled') throw Error('Sled descent')
      press('KeyT')
      Object.assign(player, pt('lift'))
      tick()
      press('KeyE')
      tick(260)
      if (player.z > -300 || player.mode !== 'Boots') throw Error('Summit lift')
      Object.assign(player, pt('liftTop'))
      tick()
      press('KeyE')
      tick(260)
      if (player.z < -42 || player.mode !== 'Boots') throw Error('Valley lift')
      game.start(Mission.DownhillDash)
      player.job.time = 0.01
      tick()
      if (player.job !== null) throw Error('Timer failure')
      console.log('Passed cargo, vehicle, sled, lift and timeout checks')
    }

    function checkSnowmobile() {
      const trials = []
      for (const hz of frameRates) {
        mount(0, -30)
        for (let frame = 0; frame < hz * 2; frame++) game.frame(1 / hz)
        trials.push([game.status.speed, player.z])
      }
      checkMotion('Snowmobile speed', trials[0][0], baseline.twoSecondsOnThrottle.speed)
      checkMotion('Snowmobile position', trials[0][1], baseline.twoSecondsOnThrottle.z)
      console.log('Motor runs at 30,60,144 Hz', JSON.stringify(trials))
      if (
        trials.some(
          ([speed, z]) =>
            Math.abs(speed - trials[0][0]) > baseline.tolerance ||
            Math.abs(z - trials[0][1]) > baseline.tolerance,
        )
      )
        throw Error('Motor frame drift')
      const full = game.status.speed,
        rev = game.status.engine.rev
      game.stop()
      game.mouse(720, 370)
      tick(30)
      const coast = game.status.speed
      checkMotion('Snowmobile coasting', coast, baseline.coastingSpeed)
      console.log('Motor coasting', full, coast, rev, game.status.engine.rev)
      if (
        coast < full * 0.65 ||
        coast >= full ||
        game.status.engine.rev >= rev ||
        Math.abs(player.x) > 0.001 ||
        game.car().yaw !== 0
      )
        throw Error('Motor coasting or free look')
      game.button(1, true)
      game.input('Space')
      tick(36)
      if (game.status.speed > 0.01 || player.yaw !== 0) throw Error('Track brake or recenter')
      game.stop()
      game.input('KeyS')
      const stop = player.z
      tick(30)
      if (player.z >= stop - 1) throw Error('Motor reverse')
      mount(0, -30, 3)
      tick(40)
      if (game.status.speed >= full - 0.5) throw Error('Payload has no effect')
      mount(0, -100, 0, Math.PI)
      tick(40)
      if (game.status.speed >= full || player.z >= -100) throw Error('Climb resistance')
      mount(-151, 112)
      tick(40)
      if (game.status.speed >= full * 0.75) throw Error('Ice grip')
      mount(run(1, -225), -241)
      let peak = 0,
        compression = 0,
        flight = 0
      for (let frame = 0; frame < 480; frame++) {
        game.frame(1 / 120)
        if (game.status.air > 0) flight++
        peak = Math.max(peak, game.status.air)
        compression = Math.min(compression, game.status.engine.travel)
      }
      console.log('Snowmobile ramp clearance, airtime, compression', peak, flight / 120, compression)
      if (peak < 1 || flight < 30 || compression > -0.06 || game.status.air || game.car().hp !== 100)
        throw Error('Ramp flight or suspension failure')
    }

    function checkDismount() {
      // The same input release must give the same trajectory with or without the rider.
      const coast = (dismount) => {
        mount(0, -30, 2)
        tick(29)
        game.input('KeyD')
        tick(5)
        const vehicle = game.car()
        game.stop()
        if (dismount) press('KeyE')
        tick(10)
        return vehicle
      }
      const ridden = coast(false)
      const released = coast(true)
      for (const axis of ['x', 'z', 'yaw']) checkMotion('Released ' + axis, released[axis], ridden[axis])
      if (game.car() || game.status.speed || released.load !== 2) throw Error('Dismount state or cargo')

      mount(0, -30)
      tick(31)
      const rolling = game.car()
      const releaseSpeed = game.status.speed
      press('KeyE')
      const releaseVolume = game.status.coastingEngine?.gain
      tick(2)
      if (!(game.status.coastingEngine?.gain < releaseVolume))
        throw Error('Coasting engine did not fade')
      press('KeyE')
      if (game.car() !== rolling || game.status.speed < releaseSpeed * 0.9)
        throw Error('Lost speed on remount')
      press('KeyE')
      game.deliver(0)
      const bay = rolling.z
      tick(10)
      if (game.status.speed || rolling.z !== bay) throw Error('Garage retained old velocity')

      // Drive west toward the lodge side wall, then dismount several metres before impact.
      mount(30, -325, 1, -Math.PI / 2)
      tick(48)
      const runaway = game.car()
      const exitX = runaway.x
      press('KeyE')
      tick(24)
      if (runaway.hp >= 100 || runaway.x < 11.8 || runaway.x >= exitX - 2 || player.hp !== 100)
        throw Error('Unoccupied crash ' + JSON.stringify({ runaway, exitX, hp: player.hp }))
      const stopped = runaway.x
      tick(20)
      checkMotion('Resting after wall impact', runaway.x, stopped)
      if (game.status.coastingEngine) throw Error('Stopped machine kept its engine running')

      mount(run(1, -225), -241)
      for (let frame = 0; frame < 480 && game.status.air < 1; frame++) game.frame(1 / 120)
      const jumping = game.car()
      const takeoff = jumping.z
      if (!game.status.air) throw Error('Missed test jump')
      press('KeyE')
      tick()
      const model = render.scene.getMeshByName('snowmobile')
      if (
        !model.isEnabled() ||
        model.position.y <= ground(jumping.x, jumping.z) + 0.5 ||
        jumping.z <= takeoff
      )
        throw Error('Released machine snapped to ground')
      tick(24)
      if (Math.abs(model.position.y - ground(jumping.x, jumping.z)) > 0.3)
        throw Error('Released machine did not land')
      console.log('Passed riderless coast, steering, remount, garage, wall and jump checks')
    }

    function checkWeaponSwitching() {
      // Switching honours number order regardless of pickup order.
      game.stop()
      game.patrols.clear()
      game.recall()
      Object.assign(player, fresh(), {
        owned: [Weapon.SnowballLauncher, Weapon.PeppermintPistol, Weapon.CoalCannon, Weapon.RibbonRifle],
        pitch: -0.4,
      })
      tick()
      let wheelTime = 0
      function scrollSamples(deltas) {
        for (const delta of deltas) {
          game.wheel(delta, wheelTime)
          wheelTime += 10
        }
      }
      scrollSamples([-100])
      if (player.weapon !== 6) throw Error('Back scroll from holster')
      scrollSamples([126, 99, 83, 55, 31, 16, 8, 4])
      if (player.weapon !== 0) throw Error('Wheel wrap')
      wheelTime += 150
      scrollSamples(Array(34).fill(9))
      if (player.weapon !== 1) throw Error('Trackpad inertia skipped slots')
      // No pause between events. An ignored sample must not renew the delay.
      scrollSamples(Array(12).fill(9))
      if (player.weapon !== Weapon.RibbonRifle) throw Error('Forward scrolling stalled')
      scrollSamples(Array(4).fill(-9))
      if (player.weapon !== Weapon.PeppermintPistol) throw Error('Wheel reversal')
      scrollSamples(Array(42).fill(-9))
      if (player.weapon !== Weapon.SnowballLauncher) throw Error('Backward scrolling stalled')
      // Native input can cross two owned slots before the first draw finishes.
      wheelTime += 150
      game.wheel(100, wheelTime, false)
      game.wheel(100, wheelTime + 16, false)
      if (player.weapon !== Weapon.RibbonRifle) throw Error('Second wheel step blocked')
      game.wheel(200, wheelTime + 32, true)
      if (player.weapon !== Weapon.RibbonRifle) throw Error('Momentum changed slot')
      game.wheel(-200, wheelTime + 48, false)
      if (player.weapon !== Weapon.SnowballLauncher) throw Error('Combined wheel steps lost')
      game.wheel(35, wheelTime + 64, false)
      game.wheel(70, wheelTime + 80, true)
      game.wheel(35, wheelTime + 96, false)
      if (player.weapon !== Weapon.RibbonRifle) throw Error('Quick second swipe ignored')
      wheelTime += 250
      press('Digit2')
      scrollSamples([100])
      if (player.weapon !== 3) throw Error('Wheel not in slot order')
      tick()
      press('Digit2')
      game.button(0, true)
      game.button(0, false)
      if (!game.status.switching || player.ammo[1] !== 12) throw Error('No handoff delay')
      tick(7)
      if (player.ammo[1] !== 11 || player.ammo[3] !== 24 || game.status.switching)
        throw Error('Buffered shot')
      press('KeyR')
      tick(4)
      press('Digit2')
      press('Digit3')
      if (!game.status.reload || game.status.lockedSlot !== 2) throw Error('Reselect cancelled reload')
      press('Digit1')
      tick(27)
      if (player.ammo[1] !== 11 || player.reserve[1] !== 60 || game.status.reload)
        throw Error('Reload transferred ammo')
      press('Digit2')
      press('KeyR')
      tick(32)
      if (player.ammo[1] !== 12 || player.reserve[1] !== 59) throw Error('Queued reload')
      press('KeyH')
      tick(6)
      press('KeyH')
      tick(6)
      if (player.weapon !== 1) throw Error('Holster recall')
      console.log('Passed wheel order, retargeting, tap, reload and holster checks')
    }

    function checkHolsterAndArmory() {
      press('KeyH')
      game.patrols.clear()
      for (const button of [0, 2]) {
        game.button(button, true)
        tick(9)
        game.button(button, false)
      }
      if (player.weapon !== -1 || player.ammo[1] !== 12 || player.heat)
        throw Error('Mouse bypassed holster')
      press('KeyH')
      tick(6)
      if (player.weapon !== 1 || player.ammo[1] !== 12) throw Error('Unwanted queued shot')
      player.ammo[1] = 1
      player.reserve[1] = 0
      for (let count = 0; count < 2; count++) {
        game.button(0, true)
        game.button(0, false)
        tick(9)
        if (player.ammo[1] || game.status.trackedFacility) throw Error('Empty weapon pinned the Armory')
      }
      game.patrols.clear()
      game.trackFacility('locker')
      game.recall()
      if (!game.status.trackedFacility) throw Error('Lost requested marker')
      Object.assign(player, { x: -7, z: -319.15, hp: 55 })
      player.ammo[1] = 0
      player.reserve[1] = 0
      player.ammo[0] = 3
      press('KeyR')
      tick()
      const credits = player.credits
      if (game.status.trackedFacility || !game.status.prompt.includes('Refill'))
        throw Error('Missing Armory prompt')
      press('KeyE')
      tick()
      if (
        player.ammo[1] !== 12 ||
        player.reserve[1] !== 60 ||
        player.ammo[0] !== 8 ||
        player.hp !== 55 ||
        game.status.reload ||
        player.credits !== credits ||
        !lastNotice.includes('rounds')
      )
        throw Error('Armory refill')
      press('KeyE')
      if (!lastNotice.includes('already full')) throw Error('Full ammo notice')
      console.log('Passed explicit draw, holster lock and free resupply')
    }

    function checkSleighbucks() {
      tick(180)
      if (player.hp !== 55) throw Error('Health regenerated without buying a drink')
      const cafe = pt('sleighbucks')
      game.trackFacility('sleighbucks')
      Object.assign(player, { x: cafe.x, z: cafe.z - 2, credits: 0 })
      tick()
      press('KeyE')
      if (
        game.status.trackedFacility ||
        player.hp !== 55 ||
        player.credits ||
        !lastNotice.includes('Need')
      )
        throw Error('Cocoa without a bolt')
      player.credits = 2
      game.patrols.gunshot()
      press('KeyE')
      if (player.hp !== 55 || player.credits !== 2 || !lastNotice.includes('patrol'))
        throw Error('Drink sold during pursuit')
      press('KeyT')
      if (player.z !== cafe.z - 2 || !player.heat) throw Error('Lodge shortcut during pursuit')
      game.patrols.clear()
      press('KeyE')
      for (const state of [player, read()])
        if (state.hp !== 100 || state.credits !== 1) throw Error('Full heal and one-bolt charge')
      press('KeyE')
      if (player.credits !== 1 || !lastNotice.includes('already full'))
        throw Error('Charged at full health')
      press('KeyT')
      if (player.z > -300) throw Error('Lodge shortcut unavailable after escape')
      console.log('Passed no regeneration, cocoa pricing, wanted restrictions and purchase autosave')
    }

    function checkEscapeTimers() {
      // Isolate the timer from patrol movement. Visibility is exercised in the pursuit scenario.
      for (let tier = 1; tier <= maxHeat; tier++) {
        const state = Object.assign(fresh(), { heat: tier })
        const patrol = new Patrol(state, [], [], () => false)
        const duration = 15 * tier
        if (patrol.status.remaining !== duration) throw Error('Wrong escape time at tier ' + tier)
        for (let second = 1; second < duration; second++) {
          patrol.update(1, 0, false, 0, true)
          if (state.heat !== tier || patrol.status.remaining !== duration - second)
            throw Error('Lost a cane early at tier ' + tier)
        }
        patrol.update(1, 0, false, 0, true)
        if (state.heat || state.search || !patrol.status.cleared || patrol.status.progress !== 0)
          throw Error('Incomplete escape at tier ' + tier)
      }
      console.log('Passed all-or-nothing escape at all five tiers')
    }

    function checkLineOfSight() {
      const testWall = { x: 3, z: 4, halfWidth: 4, halfDepth: 0.18, topY: 5 }
      if (
        clearSight({ x: 0, z: 0 }, { x: 6, z: 12 }, 1.7, [testWall]) ||
        !clearSight({ x: 0, z: 0 }, { x: 6, z: 12 }, 1.7, [{ ...testWall, topY: 0.5 }])
      )
        throw Error('Box occlusion')
    }

    function checkEscalationAndEscape() {
      // Stage a single officer on flat snow with an unobstructed sightline.
      for (const agent of world.people) agent.down = 120
      game.patrols.clear()
      Object.assign(player, {
        x: 0,
        z: -25,
        yaw: 0,
        pitch: -0.6,
        weapon: Weapon.PeppermintPistol,
        weather: Weather.Clear,
      })
      tick()
      game.button(0, true)
      game.button(0, false)
      tick(2)
      if (player.heat !== 1 || player.search.reason !== 'Shots fired')
        throw Error('Opening shot should start suspicion')
      Object.assign(officer, { x: 6, z: -20, down: 0, fire: 1 })
      officer.mesh.rotation.y = Math.PI
      const shoot = () => {
        game.button(0, true)
        game.button(0, false)
        tick(6)
      }
      tick(5)
      shoot()
      if (player.heat !== 1) throw Error('Shot near officer raised heat')
      const stage = (agent) => {
        Object.assign(agent, { x: 0, z: -22, hp: 2, down: 0, panic: 0 })
        player.pitch = 0.21
        tick()
      }
      stage(targets[0])
      shoot()
      if (player.heat !== 1 || targets[0].hp !== 1) throw Error('First civilian assault')
      // Keep the officer in view but beyond reach while checking for decay.
      const observed = (ticks) => {
        for (let count = 0; count < ticks; count++) {
          officer.x = 12
          officer.z = -25
          officer.mesh.rotation.y = -Math.PI / 2
          tick()
        }
      }
      observed(160)
      if (player.heat !== 1 || !game.status.wanted.spotted || player.search.time)
        throw Error('Visible decay at one')
      stage(targets[1])
      shoot()
      if (player.heat !== 1 || targets[1].hp !== 1) throw Error('Repeated assault escalated')
      press('Digit4')
      tick(6)
      stage(targets[2])
      shoot()
      if (player.heat !== 2 || targets[2].mesh.isEnabled() || !game.status.fatalHit)
        throw Error('Ribbon rifle kill')
      observed(220)
      if (player.hp === 100) throw Error('Two-cane officer failed to fire')
      if (player.heat !== 2 || player.search.time || !game.status.wanted.spotted)
        throw Error('Armed or decay while observed')
      player.pitch = -0.72
      game.button(0, true)
      tick(24)
      game.button(0, false)
      if (player.heat !== 2) throw Error('Misses escalated')
      Object.assign(officer, { x: 0, z: -15 })
      officer.mesh.rotation.y = Math.PI
      // A solid wall breaks sight without changing the player position.
      world.walls.push({ x: 0, z: -22.5, halfWidth: 4, halfDepth: 0.2, topY: 5 })
      tick(5)
      if (game.status.wanted.spotted || !player.search.time) throw Error('Wall did not hide player')
      world.walls.pop()
      tick(5)
      if (!game.status.wanted.spotted || player.search.time) throw Error('No reacquisition')
      officer.x = 9
      officer.mesh.rotation.y = -Math.PI / 2
      for (const [killIndex, target] of [targets[3], targets[4], officer].entries()) {
        stage(target)
        shoot()
        if (player.heat !== [2, 3, 3][killIndex] || target.down <= 0)
          throw Error('Escalation threshold ' + killIndex + ' got ' + player.heat)
      }
      for (const target of [targets[0], targets[1]]) {
        stage(target)
        shoot()
      }
      if (player.heat !== 4) throw Error('Escalating pursuit did not call backup')
      for (const target of officers.slice(1, 4)) {
        stage(target)
        shoot()
      }
      if (player.heat !== 5) throw Error('No emergency')
      player.z = -125
      tick(38)
      if (game.status.wanted.spotted || !game.status.wanted.progress || player.search.z < -50)
        throw Error('Search memory')
      const time = game.status.wanted.remaining
      game.input('KeyC')
      tick(2)
      if (game.status.wanted.remaining >= time) throw Error('Hiding bonus')
      game.save('manual')
      if (read('manual').search.z !== player.search.z) throw Error('Search lost on save')
      const secondsLeft = game.status.wanted.remaining
      Object.assign(player, read('manual'))
      tick((secondsLeft - 1) / secondsPerTick)
      if (player.heat !== maxHeat || game.status.wanted.remaining !== 1)
        throw Error('Emergency lost strength before escape')
      tick(1 / secondsPerTick + 1)
      if (player.heat || player.search) throw Error('Failed escape')
      console.log(
        'Passed initial shot, sustained fire, assault, weighted kills, wall cover, sight, reacquisition and escape',
      )
    }

    function checkArrest() {
      for (const agent of world.people) agent.down = 120
      game.stop()
      game.recall()
      Object.assign(player, fresh(), { x: 0, z: -25, bag: 4, hp: 64, weather: Weather.Clear })
      Object.assign(officer, { x: 0, z: -17, down: 0, hp: 2 })
      officer.mesh.rotation.y = Math.PI
      game.patrols.gunshot()
      tick(40)
      if (!game.status.wanted.arrest || player.hp !== 64 || officer.z > -23)
        throw Error('Failed approach at one cane')
      world.walls.push({ x: 0, z: -24.4, halfWidth: 2, halfDepth: 0.12, topY: 4 })
      tick(4)
      if (game.status.wanted.arrest || game.status.wanted.spotted) throw Error('Arrest through a wall')
      world.walls.pop()
      tick(9)
      if (!game.status.wanted.arrest) throw Error('Failed restart after cover')
      game.input('KeyS')
      tick(16)
      if (game.status.wanted.arrest || !player.heat) throw Error('Failed to break arrest by moving')
      game.stop()
      tick(85)
      if (
        player.heat ||
        player.search ||
        player.z > -300 ||
        player.bag !== 0 ||
        player.hp !== 64 ||
        !lastNotice.includes('Busted · Lost 4 gifts')
      )
        throw Error('No arrest or wrong penalty')
      console.log('Passed approach, arrest cancellation, escape and booking')
    }

    function checkLethalPatrolHit() {
      // Force one lethal hit from outside arrest range.
      Object.assign(player, fresh(), {
        x: 0, z: -25, hp: 1, bag: 5, stored: 7, credits: 9, heat: 2, weather: Weather.Clear,
      })
      player.cars[0].load = 3
      Object.assign(officer, { x: 0, z: -17, down: 0, fire: 0.1 })
      officer.mesh.rotation.y = Math.PI
      tick(20)
      if (player.hp !== 100 || player.z > -300 || !lastNotice.includes('Wasted · Lost 5 gifts'))
        throw Error('Lethal hit did not return the player to the lodge with the correct loss notice')
      for (const state of [player, read()]) {
        if (state.bag !== 0 || state.stored !== 7 || state.cars[0].load !== 3 || state.credits !== 9)
          throw Error('Defeat should empty only the sack, including in the autosave')
      }
      console.log('Passed lethal hit, sack loss and protected storage checks')
    }

    function checkImpactsAndRoads() {
      officer.down = 120
      const victim = targets[0]
      mount(0, -30)
      Object.assign(victim, { x: 0, z: -18, hp: 2, down: 0, panic: 0 })
      tick(38)
      if (victim.down <= 0 || player.heat !== 2 || player.search.reason !== 'Vehicular manslaughter')
        throw Error('Snowmobile collision')
      tick(6)
      if (player.heat !== 2) throw Error('Double counted impact')
      game.stop()
      game.patrols.clear()
      mount(0, -30)
      Object.assign(victim, { x: 0, z: -28, hp: 2, down: 0, panic: 0 })
      tick(14)
      if (victim.hp !== 1 || victim.down > 0 || player.heat !== 1) throw Error('Low-speed impact')
      game.patrols.clear()
      mount(0, -30)
      tick(32)
      const runaway = game.car()
      const exitZ = runaway.z
      press('KeyE')
      Object.assign(victim, { x: runaway.x, z: exitZ + 5, hp: 2, down: 0, panic: 0 })
      tick(9)
      if (victim.down <= 0 || player.heat !== 2 || player.search.reason !== 'Vehicular manslaughter')
        throw Error('Unoccupied snowmobile contact')
      tick(4)
      if (player.heat !== 2 || player.hp !== 100 || game.status.speed || runaway.z <= exitZ + 5)
        throw Error('Double impact or player still attached to released machine')
      for (let z = -300; z < -46; z++)
        if (surface(92 + 49 * Math.sin((z + 42) * 0.037), z) === 'Road')
          throw Error('Road across mountain')
      console.log('Passed low and high-speed snowmobile impacts and road removal')
    }

    function checkTreeHeist() {
      const mission = Mission.HomeForTheHolidays
      const parked = 2
      function extractTree() {
        stageQuietTown()
        Object.assign(player, { x: -94, z: 14, yaw: 0 })
        Object.assign(player.cars[parked], { x: -91, z: 14, yaw: Math.PI, load: 2 })
        if (!game.start(mission)) throw Error('Tree heist unavailable')
        game.input('KeyW')
        tick(40)
        game.stop()
        tick(8)
        press('KeyE')
        tick()
        if (player.heat || player.job.step !== 1) throw Error('Tree pickup or premature alarm')
        press('Digit1')
        press('KeyQ')
        game.recall()
        if (player.weapon !== -1 || player.mode !== 'Boots' || player.z < 17)
          throw Error('Bypassed tree carry restrictions')
        game.input('KeyS')
        tick(60)
        game.stop()
        tick(7)
        if (player.job.step !== 2 || player.heat !== 3 || player.search.reason !== 'Home invasion')
          throw Error('Missing three-cane doorstep alarm')
      }
      function loadAndRide() {
        press('KeyE')
        tick()
        if (player.job.treeRide !== parked || player.ride !== -1 || player.job.backupAt !== undefined)
          throw Error('Tree was not strapped to the parked machine')
        if (game.deliver(parked)) throw Error('Garage teleported the tree')
        press('KeyE')
        tick()
        if (player.ride !== parked || game.car().load !== 2) throw Error('Lost ride or gift cargo')
      }

      extractTree()
      loadAndRide()
      Object.assign(player, read())
      if (player.job.treeRide !== parked || player.heat !== 3) throw Error('Rack checkpoint')
      Object.assign(player, pt('garage'))
      tick()
      if (player.job.step !== 3 || game.goals()[0].id !== 'loadedRide')
        throw Error('Delivered on foot without the tree')
      Object.assign(player, { x: -93, z: 14 })
      press('KeyE')
      Object.assign(player, pt('garage'))
      tick()
      if (player.job?.step !== 4 || player.credits || player.job.treeRide !== undefined)
        throw Error('Tree delivery should require a getaway')
      game.patrols.clear()
      tick()
      if (player.job || player.credits !== ops[mission].reward || !read().history.includes(mission))
        throw Error('Tree heist payout or completion')

      extractTree()
      game.save()
      Object.assign(player, read())
      player.elapsed = player.job.backupAt
      tick()
      if (player.heat !== 4) throw Error('No reinforcements after delayed loading')
      loadAndRide()
      // Drive straight into the next house. Recover with the same ride after the crash.
      game.input('KeyW')
      for (let frame = 0; frame < 60 && !player.job.looseTree; frame++) tick()
      game.stop()
      if (!player.job.looseTree || player.heat !== 5 || player.job.treeRide !== undefined)
        throw Error('Hard crash did not dislodge the tree and escalate pursuit')
      game.save()
      Object.assign(player, read())
      press('KeyE')
      tick()
      press('KeyE')
      tick()
      if (player.job.looseTree || game.goals()[0].id !== 'rack') throw Error('Tree recovery failed')
      loadAndRide()
      game.fail('Abandoned')
      tick()
      if (game.car().load !== 2 || player.credits) throw Error('Abandoning tree affected ordinary cargo')
      console.log('Passed tree extraction, alarm, backup, cargo, crash recovery and escape payout')
    }

    function checkSnowmanImpacts() {
      stageQuietTown()
      const [first, second, third] = world.things.filter((thing) => thing.kind === 'man')
      const neighborhood = district(first.x, first.z)
      const checkHit = (snowman, expectedCheer) => {
        if (snowman.mesh.isEnabled() || !player.found.includes(snowman.id))
          throw Error('Missed snowman ' + snowman.id)
        if (player.heat !== 1 || player.search?.reason !== 'Snowman vandalism')
          throw Error('Unreported snowman impact')
        if (player.cheer[neighborhood] !== expectedCheer)
          throw Error('Incorrect cheer after hitting ' + snowman.id)
        game.patrols.clear()
      }

      mount(first.x, first.z - 5)
      tick(23)
      checkHit(first, 94)
      const readyAt = player.snowmanCheerReadyAt
      if (Math.abs(readyAt - player.elapsed - 300) > 1) throw Error('Wrong snowman cooldown')
      game.save()
      Object.assign(player, read())

      player.elapsed = readyAt - 3
      Object.assign(player, { x: second.x, z: second.z - 5 })
      tick(12)
      checkHit(second, 94)
      if (first.mesh.isEnabled() || player.snowmanCheerReadyAt !== readyAt)
        throw Error('Early rebuild or extended cooldown')
      player.elapsed = readyAt
      tick()
      if (!first.mesh.isEnabled() || second.mesh.isEnabled())
        throw Error('Crushed snowmen should rebuild independently')

      game.start(Mission.GrumpyNeighbor)
      Object.assign(player, { x: third.x, z: third.z - 5 })
      for (let frame = 0; frame < 12 && third.mesh.isEnabled(); frame++) tick()
      checkHit(third, 88)
      Object.assign(player, { x: first.x, z: first.z - 5 })
      tick()
      press('KeyE')
      tick(12)
      checkHit(first, 88)
      if (game.car() || player.job.done.join() !== [third.id, first.id].join())
        throw Error('Coasting snowmobile should advance Grumpy Neighbor once')
      console.log('Passed snowman vandalism, shared cooldown, rebuilding and coasting mission credit')
    }

    function checkCompanion() {
      game.stop()
      game.patrols.clear()
      game.recall()
      tick(8)
      const dogDistance = () => Math.hypot(player.x - game.jax.pos.x, player.z - game.jax.pos.z)
      if (dogDistance() > 4) throw Error('Jax lost on recall')
      player.yaw = 0
      game.input('KeyW')
      tick(65)
      game.stop()
      if (dogDistance() > 5) throw Error('Jax lost during walk')
      press('KeyJ')
      tick(4)
      if (player.jaxFollowing || game.jax.pos.z !== -323.4 || read().jaxFollowing)
        throw Error('Dismiss to lair')
      press('KeyJ')
      tick()
      if (!player.jaxFollowing || dogDistance() > 4 || !read().jaxFollowing) throw Error('Call Jax')
      game.start(Mission.DownhillDash)
      game.input('KeyW')
      tick(125)
      if (dogDistance() > 9) throw Error('Jax fell behind on ski run')
      console.log('Passed Jax walk, ski, lair, call and save checks')
    }

    function checkGiftRespawns() {
      game.recall()
      Object.assign(player, fresh(), { found: ['sock0'] })
      player.cheer.fill(10)
      const first = world.things.find((thing) => thing.id === 'gift15')
      const second = world.things.find((thing) => thing.id === 'gift0')
      const collect = (gift) => {
        Object.assign(player, { x: gift.x, z: gift.z })
        tick()
        press('KeyE')
        tick()
        if (gift.mesh.isEnabled() || !player.giftRespawns[gift.id]) throw Error('Pickup failed ' + gift.id)
      }
      collect(first)
      const firstDue = player.giftRespawns[first.id]
      press('KeyX')
      if (player.bag !== 1) throw Error('Retired return binding still active')
      player.elapsed += giftRespawnSeconds / 2
      collect(second)
      game.save()
      Object.assign(player, read())
      player.elapsed = firstDue - 1
      tick()
      if (first.mesh.isEnabled()) throw Error('Gift respawned early')
      player.elapsed = firstDue
      tick()
      if (!first.mesh.isEnabled() || second.mesh.isEnabled() || !player.found.includes('sock0'))
        throw Error('Independent gift respawn failed')
      collect(first)
      if (player.bag !== 3) throw Error('Respawned present could not be collected')
      game.patrols.clear()
      game.start(Mission.YuletideRedistribution)
      tick()
      if (second.id in player.giftRespawns || !second.mesh.isEnabled())
        throw Error('Mission did not refresh tagged parcel')
      collect(second)
      player.elapsed = player.giftRespawns[second.id]
      tick()
      if (second.mesh.isEnabled()) throw Error('Duplicate mission parcel')
      game.fail('End test job')
      tick()
      if (!second.mesh.isEnabled()) throw Error('Expired parcel unavailable after job')
      console.log('Passed independent present timers, save/load, low cheer and mission parcels')
    }

    function checkVictory() {
      game.stop()
      game.recall()
      Object.assign(player, fresh())
      for (const agent of world.people) agent.down = 120
      // Replay actual jobs from full cheer. Only skip the walks between relays.
      const expectedJobs = Math.ceil(100 / 3)
      for (let completed = 0; completed < expectedJobs; completed++) {
        if (victoryScreens) throw Error('Victory before every district reached zero')
        game.start(Mission.SilentNight)
        tick()
        for (const relay of game.goals()) {
          player.x = relay.x
          player.z = relay.z
          tick()
          press('KeyE')
          tick()
        }
        if (player.job) throw Error('Could not replay Silent Night')
      }
      const saved = read()
      if (!saved.christmasStolen || saved.cheer.some(Boolean) || saved.history.length !== expectedJobs)
        throw Error('Victory did not save the final job and cheer totals')
      Object.assign(player, saved)
      tick()
      if (victoryScreens !== 1) throw Error('Missing or repeated victory screen')
      console.log('Passed full cheer to zero, victory and continued play')
    }

    function checkNorthStar() {
      stageQuietTown()
      const slot = Weapon.NorthStar
      press('Digit8')
      tick()
      if (game.status.lockedSlot !== slot || player.weapon !== -1) throw Error('North Star lock')
      const pickup = world.things.find((thing) => thing.id === 'gun' + slot)
      Object.assign(player, { x: pickup.x, z: pickup.z, pitch: 0 })
      tick()
      press('KeyE')
      tick()
      if (!player.owned.includes(slot) || player.weapon !== -1 || pickup.mesh.isEnabled())
        throw Error('North Star pickup should leave hands empty')
      press('Digit8')
      tick(8)
      const normal = game.status.fov
      const hands = render.scene.meshes.find((mesh) => mesh.name === 'hands')
      if (player.weapon !== slot || !hands.isVisible) throw Error('Draw slot eight')
      game.button(2, true)
      tick(12)
      const magnification = Math.tan(normal / 2) / Math.tan(game.status.fov / 2)
      if (!game.status.scoped || hands.isVisible || Math.abs(magnification - scopeMagnification) > 0.01)
        throw Error('Scope magnification')
      game.button(0, true)
      tick(8)
      game.button(0, false)
      if (player.ammo[slot] !== guns[slot].clip - 1 || !player.heat) throw Error('North Star cadence')
      press('KeyR')
      tick()
      if (game.status.scoped || !hands.isVisible) throw Error('Scope during reload')
      tick(28)
      if (!game.status.scoped || player.ammo[slot] !== guns[slot].clip) throw Error('Resume scope')
      press('Digit1')
      tick(8)
      if (game.status.scoped || game.status.fov <= normal / 2) throw Error('Scope stuck after switching')
      game.button(2, false)
      tick(12)
      if (Math.abs(normal - game.status.fov) > 0.001) throw Error('FOV after scope')
      const rightClick = () => {
        game.button(2, true)
        game.button(2, false)
        tick(12)
      }
      player.settings.aimMode = 'toggle'
      rightClick()
      if (game.status.fov >= normal) throw Error('Toggle aim did not hold on mouseup')
      rightClick()
      if (Math.abs(normal - game.status.fov) > 0.001) throw Error('Second click did not cancel aim')
      rightClick()
      press('Digit8')
      tick(8)
      if (game.status.scoped) throw Error('Toggle leaked across a slot change')
      rightClick()
      if (!game.status.scoped) throw Error('Scope toggle')
      press('Digit7')
      tick()
      if (!game.status.scoped) throw Error('Locked slot cancelled aim')
      game.wheel(100, 5000, false)
      tick(12)
      if (player.weapon !== 0 || Math.abs(normal - game.status.fov) > 0.001) throw Error('Wheel kept aim')
      press('Digit8')
      tick(8)
      rightClick()
      game.stop()
      tick()
      if (game.status.scoped) throw Error('Menu kept aim')
      rightClick()
      press('KeyH')
      rightClick()
      press('KeyH')
      tick(8)
      if (game.status.scoped) throw Error('Aim survived holstering')
      console.log('Passed North Star pickup, hold and toggle aim, reload and switching')
    }

    function checkSavedTargets() {
      const ids = world.people.map((agent) => agent.id)
      if (new Set(ids).size !== ids.length) throw Error('Duplicate character ID')
      for (const id of [Mission.ExpressDelivery, Mission.Snowball]) {
        stageQuietTown()
        game.start(id)
        tick()
        const [first, second] = game.goals()
        const target = world.people.find((agent) => agent.id === first.id)
        const other = world.people.find((agent) => agent.id === second.id)
        if (!target || !other) throw Error('Missing character ID on mission goal')
        player.job.done.push(first.id)
        player.job.step++
        game.save('manual')
        // Reproduce a different spawn order without changing either character's identity.
        const phase = target.phase
        target.phase = other.phase
        other.phase = phase
        Object.assign(player, read('manual'))
        const remaining = game.goals().map((goal) => goal.id)
        other.phase = target.phase
        target.phase = phase
        if (remaining.includes(first.id) || !remaining.includes(second.id))
          throw Error('Checkpoint reassigned a completed target')
      }
      console.log('Passed saved courier and patrol identities across spawn order changes')
    }
  })
  assert.equal(report.completedDescent, true)
  assert.deepEqual(report.failedMissions, [])
} finally {
  await browser.close()
}
