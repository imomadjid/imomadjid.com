// Photo mip chains drawn ahead of time in a worker (photo-mips-worker.ts), so uploading a photo
// to the GPU at the moment it is needed (an open, a hover) only copies finished levels. Drawing
// the chain into a 2D canvas on the main thread cost 5 to 26 ms a photo, four times that on a slow
// phone. A renderer that can wait for its photos calls prepareMips first; uploadMips in
// gallery-gpu.ts takes the chain if it is ready and draws it itself if not.

import { drawable } from '#/lib/gallery-images'

/** A region of a photo, in its <img>'s natural pixels. */
export type Region = { x: number; y: number; width: number; height: number }

/** The texture a photo is uploaded into: the region it shows, and its size and mip levels. */
export type MipPlan = { source: Region; width: number; height: number; levels: number }

export type MipRequest = {
  id: number
  bitmap: ImageBitmap
  source: Region
  width: number
  height: number
  levels: number
}
export type MipResponse = { id: number; mips: ImageBitmap[] | null }

/** The longest side of the photo a flight carries, at most. */
export const FLIGHT_PHOTO_SIZE = 2048

/** Mip levels down to about `smallest` texels on the longer side. */
export function mipLevels(width: number, height: number, smallest = 16) {
  return Math.max(1, Math.floor(Math.log2(Math.max(width, height) / smallest)) + 1)
}

/** A whole photo, at most `maxSize` on its longer side: photoTexture's texture. */
export function wholePhotoPlan(image: HTMLImageElement, maxSize: number): MipPlan {
  const { naturalWidth, naturalHeight } = image
  const scale = Math.min(1, maxSize / Math.max(naturalWidth, naturalHeight))
  const width = Math.max(1, Math.round(naturalWidth * scale))
  const height = Math.max(1, Math.round(naturalHeight * scale))
  return {
    source: { x: 0, y: 0, width: naturalWidth, height: naturalHeight },
    width,
    height,
    levels: mipLevels(width, height),
  }
}

/** A whole photo squeezed into a `size` square: a photoLayerPool layer. */
export function squeezedPlan(image: HTMLImageElement, size: number): MipPlan {
  const { naturalWidth: width, naturalHeight: height } = image
  return {
    source: { x: 0, y: 0, width, height },
    width: size,
    height: size,
    levels: mipLevels(size, size),
  }
}

/**
 * Each photo's middle square, all at the size of the smallest, up to `maxSize`: the layers of
 * squarePhotoLayers. The squares start on whole pixels, as the worker's canvas draws them.
 */
export function middleSquarePlans(images: readonly HTMLImageElement[], maxSize: number): MipPlan[] {
  const sides = images.map(({ naturalWidth, naturalHeight }) =>
    Math.min(naturalWidth, naturalHeight),
  )
  const size = Math.max(1, Math.min(maxSize, ...sides.map(Math.floor)))
  return images.map(({ naturalWidth, naturalHeight }, index) => ({
    source: {
      x: Math.floor((naturalWidth - sides[index]) / 2),
      y: Math.floor((naturalHeight - sides[index]) / 2),
      width: sides[index],
      height: sides[index],
    },
    width: size,
    height: size,
    levels: mipLevels(size, size),
  }))
}

// Chains drawn and not yet uploaded, most recently drawn last. A hover that never opens leaves one
// behind, so they are capped; an upload takes its chain out.
const MIP_BUDGET = 32 * 1024 * 1024
const ready = new Map<string, { mips: ImageBitmap[]; bytes: number }>()
const drawing = new Map<string, Promise<void>>()
let readyBytes = 0

const keyOf = (image: HTMLImageElement, { source, width, height, levels }: MipPlan) =>
  `${image.currentSrc || image.src}|${source.x},${source.y},${source.width},${source.height}|${width}x${height}x${levels}`

let worker: Worker | null | undefined
let nextId = 0
const replies = new Map<number, (mips: ImageBitmap[] | null) => void>()

function mipWorker(): Worker | null {
  if (worker !== undefined) return worker
  worker = null
  if (!('OffscreenCanvas' in globalThis) || !('Worker' in globalThis)) return null
  try {
    const started = new Worker(new URL('./photo-mips-worker.ts', import.meta.url), {
      type: 'module',
      name: 'photo-mips',
    })
    started.addEventListener('message', ({ data }: MessageEvent<MipResponse>) => {
      replies.get(data.id)?.(data.mips)
      replies.delete(data.id)
    })
    // A worker that fails to start or breaks leaves every photo to the main thread.
    started.addEventListener('error', () => {
      worker = null
      for (const reply of replies.values()) reply(null)
      replies.clear()
    })
    worker = started
  } catch {
    worker = null
  }
  return worker
}

function keep(key: string, mips: ImageBitmap[]) {
  const bytes = mips.reduce((sum, mip) => sum + mip.width * mip.height * 4, 0)
  if (bytes > MIP_BUDGET) {
    for (const mip of mips) mip.close()
    return
  }
  ready.set(key, { mips, bytes })
  readyBytes += bytes
  for (const [oldest, entry] of ready) {
    if (readyBytes <= MIP_BUDGET) break
    ready.delete(oldest)
    readyBytes -= entry.bytes
    for (const mip of entry.mips) mip.close()
  }
}

/**
 * Draws `image`'s chain for `plan` in the worker, resolving once uploadMips can take it. Resolves
 * all the same, with nothing drawn, where the photo has no decoded bitmap (`decoded`, or the one
 * gallery-images keeps) or there is no worker: uploadMips then draws it on the main thread.
 * Never rejects.
 */
export function prepareMips(
  image: HTMLImageElement,
  plan: MipPlan,
  decoded?: ImageBitmap,
): Promise<void> {
  const key = keyOf(image, plan)
  if (ready.has(key)) return Promise.resolve()
  const pending = drawing.get(key)
  if (pending) return pending
  const { source, scale } = drawable(image, decoded)
  const target = mipWorker()
  if (!target || !(source instanceof ImageBitmap)) return Promise.resolve()
  const job = createImageBitmap(source)
    .then(
      (copy) =>
        new Promise<ImageBitmap[] | null>((reply) => {
          const id = nextId
          nextId += 1
          replies.set(id, reply)
          const request: MipRequest = {
            id,
            // A copy goes to the worker, which closes it; the cached bitmap stays here.
            bitmap: copy,
            source: {
              x: plan.source.x * scale,
              y: plan.source.y * scale,
              width: plan.source.width * scale,
              height: plan.source.height * scale,
            },
            width: plan.width,
            height: plan.height,
            levels: plan.levels,
          }
          target.postMessage(request, { transfer: [copy] })
        }),
    )
    .then((mips) => {
      if (mips) keep(key, mips)
    })
    .catch(() => {})
    .finally(() => drawing.delete(key))
  drawing.set(key, job)
  return job
}

/** The chain prepareMips drew for `image` and `plan`, handed over once; the caller closes it. */
export function takeMips(image: HTMLImageElement, plan: MipPlan): ImageBitmap[] | undefined {
  const key = keyOf(image, plan)
  const entry = ready.get(key)
  if (!entry) return undefined
  ready.delete(key)
  readyBytes -= entry.bytes
  return entry.mips
}
