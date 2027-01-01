import { chromium } from 'playwright'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1200, height: 750 } })
page.on('pageerror', (error) => console.log(error.stack))
page.on('console', (message) => {
  if (message.type() === 'error') console.log(message.text().slice(0, 500))
})
const gameUrl = 'http://127.0.0.1:5173/'
const timing = { actionMs: 13000, loadMs: 2200, settleMs: 530, screenshotMs: 10000 }
page.setDefaultTimeout(timing.actionMs)

const views = [
  { name: 'park-kicker', x: -23, z: -282, yaw: -0.68, pitch: 0.4 },
  { name: 'park-rail', x: -43, z: -271, yaw: 0.78, pitch: 0.24 },
  { name: 'street-lights', x: 48.5, z: 182, yaw: Math.PI, pitch: -0.13 },
  { name: 'lodge-lights', x: 0, z: -304, yaw: Math.PI, pitch: -0.21 },
  { name: 'town', x: 0, z: 7, yaw: 0, pitch: -0.22 },
  { name: 'square', x: -8, z: 21, yaw: 0.42, pitch: -0.08 },
  { name: 'market', x: -45, z: 9, yaw: -0.48, pitch: -0.09, bag: 1 },
  { name: 'shop', x: 44, z: 6, yaw: 0.4, pitch: -0.11 },
  { name: 'shelves', x: 58.5, z: 98, yaw: Math.PI / 2, pitch: -0.12 },
  { name: 'hq', x: 0, z: -322, yaw: 3.14, pitch: 0 },
  { name: 'gift', x: -45, z: 11, yaw: -0.3, pitch: 0.06, bag: 1 },
  { name: 'peak', x: 0, z: -305, yaw: 0, pitch: 0.22 },
]

const square = { x: -6, z: -9, yaw: 0.38, pitch: -0.21, weather: 1 }
const districtViews = [
  { name: 'festive', ...square },
  { name: 'fading', ...square, cheer: [100, 100, 50, 100, 100, 100] },
  { name: 'blackout', ...square, cheer: [0, 0, 0, 0, 0, 0], christmasStolen: true },
  { name: 'heights', x: -94, z: -1, yaw: 0, pitch: -0.2 },
  { name: 'huts', x: -153, z: 109, yaw: 0.03, pitch: -0.07 },
  { name: 'wrap-mall', x: 45, z: 67, yaw: 0.17, pitch: -0.2 },
  { name: 'depot', x: 143, z: -11, yaw: 0.05, pitch: -0.3 },
  { name: 'summit', x: 0, z: -305, yaw: 0, pitch: 0.225 },
]

async function captureView({ name, ...pose }) {
  await page.evaluate(async (pose) => {
    const { fresh, holstered } = await import('/src/valley.ts')
    const state = Object.assign(fresh(), { weapon: holstered, bag: 0 }, pose)
    const { writeProgress } = await import('/src/saves.ts')
    writeProgress(state)
  }, pose)
  await page.reload()
  await page.click('.primary')
  await page.waitForTimeout(timing.loadMs)
  await page.waitForTimeout(timing.settleMs)
  await page.screenshot({ path: 'test-' + name + '.png', timeout: timing.screenshotMs })
  await page.keyboard.press('p')
  await page.click('[data-do=quit]')
  await page.goto('about:blank')
  await page.goto(gameUrl)
}
try {
  await page.goto(gameUrl)
  await page.waitForSelector('nav')
  for (const view of process.argv.includes('--districts') ? districtViews : views) await captureView(view)
} finally {
  await browser.close()
}
