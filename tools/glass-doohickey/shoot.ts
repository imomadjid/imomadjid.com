// 3x headless Chrome captures of the homepage's Doohickeys row, to compare with capture.sh's.
// Usage: bun tools/glass-doohickey/shoot.ts <out-dir> [frames]
//   writes <out-dir>/web/<scheme>-<n>.png and prints each card's rect and computed colors.
// The Sunlit leaves move, so it takes `frames` shots (default 3) a second apart.
// Env: URL (default http://localhost:3000), CHROME (default Google Chrome), SCHEMES (dark,light),
// UNLIT=1 hides the Sunlit canvas, leaving the CSS glass on the plain wall.
import { mkdirSync } from 'node:fs'

import { chromium } from 'playwright-core'

const [out, frames = '3'] = process.argv.slice(2)
if (!out) throw new Error('Usage: shoot.ts <out-dir> [frames]')
const base = process.env.URL ?? 'http://localhost:3000'
const schemes = (process.env.SCHEMES ?? 'dark,light')
  .split(',')
  .filter((scheme): scheme is 'dark' | 'light' => scheme === 'dark' || scheme === 'light')

mkdirSync(`${out}/web`, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--enable-unsafe-webgpu', '--hide-scrollbars'],
})
for (const scheme of schemes) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 3,
    colorScheme: scheme,
  })
  await page.goto(`${base}/`, { waitUntil: 'load' })
  await page.waitForSelector('[data-glass-pane]', { timeout: 20_000 })
  // The entrance, the lazy section and the light's first frames, then the row in the middle.
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    const pane = document.querySelector('[data-glass-pane]')!
    const r = pane.getBoundingClientRect()
    window.scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: 'instant' })
  })
  if (process.env.UNLIT === '1')
    await page.addStyleTag({ content: 'canvas { visibility: hidden !important }' })
  await page.waitForTimeout(2000)
  const cards = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-glass-pane]')].map((pane) => {
      const r = pane.getBoundingClientRect()
      const style = getComputedStyle(pane)
      return {
        rect: [r.x, r.y, r.width, r.height].map(Math.round),
        background: style.backgroundColor,
        shadow: style.boxShadow.slice(0, 80),
      }
    }),
  )
  console.log(scheme, JSON.stringify(cards.slice(0, 3)))
  const first = cards[0].rect
  const clip = { x: 0, y: first[1] - 60, width: 1280, height: first[3] + 140 }
  for (let n = 0; n < Number(frames); n++) {
    const path = `${out}/web/${scheme}${process.env.UNLIT === '1' ? '-unlit' : ''}-${n}.png`
    await page.screenshot({ path, clip })
    console.log(path)
    await page.waitForTimeout(1000)
  }
  await page.close()
}
await browser.close()
