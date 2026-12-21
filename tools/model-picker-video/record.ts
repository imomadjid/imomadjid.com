// Records /dev/model-picker-video from the running dev server (bun run dev) as a seamless loop:
// a 1080 x 1080, 60 fps H.264 video of the model picker played by a macOS pointer. The page's
// clock (`performance.now` and `requestAnimationFrame`) is stepped a frame at a time, so the video
// plays at full rate however long each frame takes to capture, and every run makes the same frames.
// The loop's last frame runs into its first: frame N, one past the last, is frame 0 again.
// Usage: bun tools/model-picker-video/record.ts <out.mp4>
// Env: URL (default http://localhost:3000), CHROME (default Google Chrome; any Chromium works, as
// the picker needs no WebGPU), THEME (light or dark, default light), QUERY (the page's overrides,
// such as ?pt=1.3), FPS (default 60), LOOPS (how many times the loop repeats in the file, default
// 1), SEAM (a folder to write frame 0 and frame N into, to check the seam). Needs ffmpeg.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { chromium } from 'playwright-core'

declare global {
  interface Window {
    /** The page's clock, real until frozen, then stepped (`step`) a frame at a time. */
    videoClock?: { freeze: () => void; step: (ms: number) => Promise<void> }
  }
}

const out = process.argv[2]
if (!out) throw new Error('Usage: record.ts <out.mp4>')
const base = process.env.URL ?? 'http://localhost:3000'
const fps = Number(process.env.FPS ?? 60)
const loops = Number(process.env.LOOPS ?? 1)
const theme = process.env.THEME === 'dark' ? 'dark' : 'light'
const seam = process.env.SEAM

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--hide-scrollbars'],
})
// The stage is 540 CSS px square, captured at 2x.
const page = await browser.newPage({
  viewport: { width: 540, height: 540 },
  deviceScaleFactor: 2,
  colorScheme: theme,
})

// Before the page's own scripts: a clock that runs real time while the page loads and, frozen,
// moves only when stepped, running the frames that were waiting on it.
await page.addInitScript(() => {
  const realNow = performance.now.bind(performance)
  const realFrame = window.requestAnimationFrame.bind(window)
  const realCancel = window.cancelAnimationFrame.bind(window)
  let frozen = false
  let now = 0
  let next = 0
  const waiting = new Map<number, FrameRequestCallback>()
  performance.now = () => (frozen ? now : realNow())
  window.requestAnimationFrame = (callback) => {
    // A frame asked for on the real clock that runs once it's frozen gets the frozen time.
    if (!frozen) return realFrame((time) => callback(frozen ? now : time))
    next += 1
    waiting.set(next, callback)
    return next
  }
  window.cancelAnimationFrame = (id) => {
    if (!waiting.delete(id)) realCancel(id)
  }
  // A task's turn for React to render and run its effects after a frame, as it would between two.
  const settle = () => new Promise<void>((done) => setTimeout(done, 0))
  window.videoClock = {
    freeze: () => {
      // Frames already asked for on the real clock come over to the stepped one.
      now = realNow() + 1000
      frozen = true
    },
    step: async (ms) => {
      now += ms
      const callbacks = [...waiting.values()]
      waiting.clear()
      for (const callback of callbacks) callback(now)
      await settle()
      await settle()
    },
  }
})

await page.goto(`${base}/dev/model-picker-video${process.env.QUERY ?? ''}`, { waitUntil: 'load' })
await page.waitForFunction(() => window.modelPickerVideo?.ready === true, undefined, {
  timeout: 20_000,
})
await page.waitForFunction(() => [...document.images].every((image) => image.complete))
// Let the fonts, the marks and the first layout settle on the real clock.
await page.waitForTimeout(800)
const length = await page.evaluate(() => {
  window.videoClock?.freeze()
  window.modelPickerVideo?.restart()
  return window.modelPickerVideo?.length ?? 0
})
// Frames still asked for on the real clock (React's, Motion's) come in now on the stepped one.
await page.evaluate(() => window.videoClock?.step(0))

const ffmpeg = spawn(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-i',
    '-',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-profile:v',
    'high',
    '-movflags',
    '+faststart',
    out,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)

// Leave out the devtools and anything else beside the stage.
const shoot = () =>
  page.screenshot({
    style: 'body > :not(:has([data-model-picker-video])) { display: none !important }',
  })
const frames = Math.round((length / 1000) * fps)
const step = length / frames
console.log(`${frames} frames a loop, ${(length / 1000).toFixed(2)} s`)
if (seam) mkdirSync(seam, { recursive: true })
for (let index = 0; index < frames * loops; index += 1) {
  // The first step starts the loop at its 0 ms.
  await page.evaluate((ms) => window.videoClock?.step(ms), index === 0 ? 0 : step)
  const shot = await shoot()
  if (seam && index === 0) writeFileSync(join(seam, 'first.png'), shot)
  ffmpeg.stdin.write(shot)
  if (index % fps === 0) console.log(`${index / fps}s`)
}
if (seam) {
  await page.evaluate((ms) => window.videoClock?.step(ms), step)
  writeFileSync(join(seam, 'next.png'), await shoot())
}
ffmpeg.stdin.end()
const [code] = await once(ffmpeg, 'exit')
if (code !== 0) throw new Error(`ffmpeg exited with ${code}`)
await browser.close()
console.log(out)
