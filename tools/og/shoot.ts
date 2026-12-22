// Captures /dev/og from the running dev server (bun run dev) as the 1200 x 630 social card.
// Usage: bun tools/og/shoot.ts [out]   (default public/og.jpg)
// Env: URL (default http://localhost:3000), CHROME (default Google Chrome; any Chromium for a
// doohickey's card, which needs no WebGPU), PAGE (the fixture,
// default /dev/og; a doohickey's is /dev/og-doohickey?id=<id>), QUERY (/dev/og's tuning overrides,
// such as ?logo=72), AIM (the beam's aim as x,y fractions of the card).
import { chromium } from 'playwright-core'

const out = process.argv[2] ?? 'public/og.jpg'
const base = process.env.URL ?? 'http://localhost:3000'

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--enable-unsafe-webgpu', '--hide-scrollbars'],
})
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
})
await page.goto(`${base}${process.env.PAGE ?? '/dev/og'}${process.env.QUERY ?? ''}`, {
  waitUntil: 'load',
})
// A doohickey's card draws its light as a gradient; the homepage's card is the Sunlit scene, which
// needs WebGPU and moves, so it waits for the scene and aims its beam.
if (await page.locator('canvas[data-entrance]').count()) {
  await page.waitForSelector('canvas[data-renderer="webgpu"]', { timeout: 15_000 })
  // Let the dawn entrance settle, so the card shows the resting light. A scene with nothing moving
  // (no leaves) stops drawing a hair short of 0, so near enough is settled.
  await page.waitForFunction(
    () =>
      Number(
        document.querySelector<HTMLCanvasElement>('canvas[data-entrance]')?.dataset.entrance ?? 1,
      ) < 0.01,
    undefined,
    { timeout: 15_000 },
  )
  // The beam follows the pointer: aim it right of the logo (AIM=x,y overrides), and let it settle.
  // The leaves keep moving, so each capture differs; rerun for another frame.
  const [aimX = 0.9, aimY = 0.4] = (process.env.AIM ?? '').split(',').filter(Boolean).map(Number)
  await page.mouse.move(aimX * 1200, aimY * 630)
  await page.waitForTimeout(2800)
} else {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1000)
}
// Leave out the devtools and anything else beside the card.
await page.screenshot({
  path: out,
  style: 'body > :not([data-og], :has([data-og])) { display: none !important }',
})
await browser.close()
console.log(out)
