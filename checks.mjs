import { chromium } from 'playwright'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1200, height: 750 } })
p.on('pageerror', (e) => console.log(e.stack))
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 500))
})
p.setDefaultTimeout(13000)
const wait = (t) => p.waitForTimeout(t)
const shot = async (n) => {
  await wait(530)
  await p.screenshot({ path: 'test-' + n + '.png', timeout: 10000 })
}
try {
  await p.goto('http://127.0.0.1:5173/')
  await p.waitForSelector('nav')
  for (let [name, x, z, yaw, pitch, weapon] of [
    ['town', 0, 7, 0, -0.22, -1],
    ['square', -8, 21, 0.42, -0.08, -1],
    ['market', -45, 9, -0.48, -0.09, -1],
    ['shop', 44, 6, 0.4, -0.11, -1],
    ['hq', 0, -322, 3.14, 0, -1],
    ['gift', -45, 11, -0.3, 0.06, -1],
    ['peak', 0, -305, 0, 0.22, -1],
  ]) {
    await p.evaluate(
      async ([x, z, yaw, pitch, weapon]) => {
        let { fresh } = await import('/src/valley.ts')
        let s = Object.assign(fresh(), { x, z, yaw, pitch, weapon, bag: x === -45 ? 1 : 0 })
        localStorage.setItem('frostfall-v1auto', JSON.stringify(s))
      },
      [x, z, yaw, pitch, weapon],
    )
    await p.reload()
    await p.click('.primary')
    await wait(2200)
    await shot(name)
    await p.keyboard.press('p')
    await p.click('[data-do=quit]')
    await p.goto('about:blank')
    await p.goto('http://127.0.0.1:5173/')
  }
} finally {
  await browser.close()
}
