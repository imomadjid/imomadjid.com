// Draws a photo's mip chain off the main thread, as uploadMips in gallery-gpu.ts draws it: the
// first level filtered from the photo with high-quality smoothing, each next one from the level
// before. The same 2D canvas filtering gives the same pixels, checked level by level against the
// main thread's in Chrome.

import type { MipRequest, MipResponse } from '#/lib/photo-mips'

const scratch = [new OffscreenCanvas(1, 1), new OffscreenCanvas(1, 1)]

function drawMips({ bitmap, source, width, height, levels }: MipRequest) {
  // createImageBitmap copies the canvas as it is called, so a level's canvas can be drawn over
  // again before its bitmap resolves.
  const mips: Promise<ImageBitmap>[] = []
  let previous: { canvas: OffscreenCanvas; width: number; height: number } | null = null
  for (let level = 0; level < levels; level += 1) {
    const levelWidth = Math.max(1, width >> level)
    const levelHeight = Math.max(1, height >> level)
    const canvas = scratch[level % 2]
    canvas.width = levelWidth
    canvas.height = levelHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No 2D canvas in this worker')
    context.imageSmoothingQuality = 'high'
    if (previous)
      context.drawImage(
        previous.canvas,
        0,
        0,
        previous.width,
        previous.height,
        0,
        0,
        levelWidth,
        levelHeight,
      )
    else
      context.drawImage(
        bitmap,
        source.x,
        source.y,
        source.width,
        source.height,
        0,
        0,
        levelWidth,
        levelHeight,
      )
    mips.push(createImageBitmap(canvas))
    previous = { canvas, width: levelWidth, height: levelHeight }
  }
  return Promise.all(mips)
}

// One chain at a time: they share the scratch canvases.
let queue = Promise.resolve()

addEventListener('message', (event: MessageEvent<MipRequest>) => {
  const request = event.data
  queue = queue
    .then(() => drawMips(request))
    .then((mips) => postMessage({ id: request.id, mips } satisfies MipResponse, { transfer: mips }))
    .catch(() => postMessage({ id: request.id, mips: null } satisfies MipResponse))
    .finally(() => request.bitmap.close())
})
