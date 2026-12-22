import { draw } from 'vgpu'

import { watchCanvasPixels } from '#/lib/canvas-pixels'
import {
  CELL_GRID,
  FLIGHT_GRID,
  farthestPoint,
  headings,
  meshLength,
  meshMotion,
  meshPoints,
  meshValues,
  stepDelayed,
} from '#/lib/flight-mesh'
import type { DelayedLeg } from '#/lib/flight-mesh'
import { springOf, springStep } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'
import { imageAspect } from '#/lib/gallery-flight-geometry'
import type { Quad, Rect } from '#/lib/gallery-flight-geometry'
import {
  acquireGalleryGpu,
  drawPass,
  gallerySurface,
  photoSampler,
  photoLayerPool,
  photoTexture,
  rendererLife,
} from '#/lib/gallery-gpu'
import { FLIGHT_PHOTO_SIZE, prepareMips, squeezedPlan } from '#/lib/photo-mips'
import type { TransitionConfig } from '#/lib/transition'
import cellsFlightSource from '#/shaders/gallery-cells-flight.wgsl'
import flightSource from '#/shaders/gallery-flight.wgsl'

// The See more hero flies the 640px files into masonry cells about a quarter of the viewport wide.
const CELL_TEXTURE_SIZE = 512
// The most cells one flight draws; the cells shader's uniform arrays hold this many.
const MAX_CELLS = 16

export type FlightTuning = {
  /** The spring out of a tile, at the corners' average pace. */
  open: TransitionConfig
  /** The spring back into a tile, quicker than the open. */
  close: TransitionConfig
  /**
   * How far the corners' springs spread either side of the response, as a fraction of it, for
   * the most lopsided move: the leading corner's that much quicker, the last one's that much
   * slower. A move with every corner as far to go stays together on the response itself.
   */
  spread: number
  /**
   * How late a photo's far corner sets off, in responses of its spring, for a corner that lags
   * by the viewport's whole diagonal (cornerLags), and every point between in proportion, so its
   * edges bend on the way (meshMotion). 0 keeps them straight.
   */
  bend: number
  /**
   * `bend` for the See more cells, led across all of them so they bend as one sheet. That sheet
   * spans the screen, so its far side would wait on its leader for far longer than a photo's.
   */
  cellsBend: number
  /** How long each of its points eases into its spring, in responses (meshMotion). */
  ease: number
  /** Seconds a photo landed back in its tile takes to fade into the lit tile beneath. */
  relight: number
}

/**
 * Where a photo is: its corners on screen, the texture coordinate at each, its corner radius, and
 * for a cell, how far it has turned into the photo it becomes (0 when left out; see flyCells).
 */
export type FlightPose = {
  corners: Quad
  texels: Quad
  radius: number
  blend?: number
}

type Direction = 'open' | 'close'

export type Flight = {
  /**
   * Moves `photo` from `from` to `to` on the open or the close spring as a mesh of points, each on
   * its own spring spread about the response by its lag (see cornerLags and `spread`), as Apple
   * spreads the rows of its app-open mesh, and setting off later the more it lags (`bend`), so
   * the photo bends on the way. A flight that interrupts another of the same kind turns its
   * points around from where they are, keeping their speed, and ignores `from`. Resolves true
   * when it lands, holding the last frame until `clear`, or false when a newer flight or a
   * failure ends it first.
   */
  fly: (options: {
    photo: HTMLImageElement
    from: FlightPose
    to: FlightPose
    lags: readonly number[]
    direction: Direction
  }) => Promise<boolean>
  /**
   * Moves up to 16 photos at once, as `fly` moves one, each a smaller mesh: photo i from `from[i]`
   * to `to[i]` with `lags[i]`, led across all of them (meshMotion's `across`). Their texels are
   * each photo's own coordinates, whole photo 0 to 1. Each is clipped to `clip` (a rounded box)
   * grown by how far its farthest point still is from its pose at its end (`from` opening, `to`
   * closing): a cell whose place is inside the box is never cut in flight, and one home is cut
   * by the box's own edge.
   * Cell i crossfades into `into[i]`, if given and another photo, as its pose's blend goes from 0
   * to 1, shown as object-fit: cover shows it in the cell's shape at the time.
   *
   * With `settle`, the cells go on from `to` to `settle.to` on `settle.motion`'s spring, let go
   * once every point has made `settle.start` of its way, so every cell has nearly made `to`. It is
   * laid over the flight rather than after it, so the two make one motion: the See more close
   * lands in the whole grid a little small and springs on into the tile's 2x crop. It must zoom the grid `to` lays out about `clip`'s
   * middle. Then each cell is clipped where its place in `to` shows, zoomed as far as the settle
   * has gone, rather than where it flies: nothing is cut on the way, and once home the box's own
   * edge cuts the grid, as the tile's cuts it.
   */
  flyCells: (options: {
    photos: readonly HTMLImageElement[]
    into?: readonly HTMLImageElement[]
    from: readonly FlightPose[]
    to: readonly FlightPose[]
    lags: readonly (readonly number[])[]
    direction: Direction
    clip: { rect: Rect; radius: number }
    settle?: { to: readonly FlightPose[]; motion: TransitionConfig; start: number }
    /** Tuning laid over the flight's own for this leg only, such as its spring and spread. */
    tuning?: Partial<FlightTuning>
  }) => Promise<boolean>
  /**
   * Swaps the photo being flown, `from`, for a sharper copy of it, `to`, mid-flight or landed, so
   * the full-size file can take over as soon as it decodes. Does nothing once `from` is gone.
   */
  sharpen: (from: HTMLImageElement, to: HTMLImageElement) => void
  /**
   * Uploads photos `flyCells` is about to fly, one a frame once the worker has drawn its mips
   * (prepareMips), so its first frame doesn't upload them all at once. Decoded photos only:
   * drawing one that isn't decodes it there and then.
   */
  prepareCells: (photos: readonly HTMLImageElement[]) => void
  clear: () => void
  update: (tuning: FlightTuning) => void
  dispose: () => void
}

type Kind = 'photo' | 'cells'

type Leg = DelayedLeg & {
  /** When the last frame stepped the springs. */
  last: number
  land: (landed: boolean) => void
  /**
   * A move laid over the leg's (flyCells' `settle`): each value goes on by its offset as
   * `spring` takes a step from 0 to 1, let go `at` seconds into the leg.
   */
  settle?: Settle
}

type Settle = {
  offsets: readonly number[]
  spring: Spring
  /** When the settle sets off, once every value has made `share` of its way from `from`. */
  at: number
  share: number
  from: readonly number[]
  /** How near 1 the step must be to count as settled: a tenth of a pixel of the longest offset. */
  tolerance: number
}

/** Whether every value has made `share` of its way from `from` to `targets`. */
const madeShare = (
  values: readonly number[],
  from: readonly number[],
  targets: readonly number[],
  share: number,
) =>
  targets.every(
    (target, index) =>
      Math.abs(target - values[index]) <= (1 - share) * Math.abs(target - from[index]),
  )

/** How far `settle` has stepped `elapsed` seconds into its leg, and how fast it moves. */
function settleStep(settle: Settle, elapsed: number) {
  return springStep(settle.spring, elapsed - settle.at)
}

/** `values` carried on by `settle` `step` of the way. */
const settled = (values: readonly number[], settle: Settle | undefined, step: number) =>
  settle ? values.map((value, index) => value + settle.offsets[index] * step) : [...values]

// How much faster than its own way a cell's clip makes room for how far its place reaches past
// the box: all of it by the time the cell has gone half as far.
const OVERHANG_LEAD = 2

/** How far past `clip`'s rounded box a pose's farthest corner reaches, or 0 if inside. */
function overhang({ corners }: FlightPose, clip: { rect: Rect; radius: number }) {
  const { x, y, width, height } = clip.rect
  const half = [width / 2, height / 2]
  const radius = Math.min(clip.radius, half[0], half[1])
  const outside = corners.map(([px, py]) => {
    // The rounded box's signed distance, as rings.wgsl's roundedBox.
    const qx = Math.abs(px - x - half[0]) - half[0] + radius
    const qy = Math.abs(py - y - half[1]) - half[1] + radius
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius
  })
  return Math.max(0, ...outside)
}

// A cell's values: its mesh's (meshValues), then how far it has turned into the photo it becomes.
const CELL_VALUES = meshLength(CELL_GRID) + 1
const CELL_POINTS = CELL_GRID * CELL_GRID

function cellValues(pose: FlightPose): number[] {
  return [...meshValues(pose, CELL_GRID), pose.blend ?? 0]
}

/**
 * The cells' springs, delays and ramps, each cell's mesh led across all of them, so the cells
 * bend as one sheet would; each one's turn into another photo keeps the response itself.
 */
function cellsMotion(
  config: TransitionConfig,
  lags: readonly (readonly number[])[],
  tuning: FlightTuning,
) {
  const across = lags.flat()
  const blend = springOf(config)
  const parts = lags.map((cellLags) =>
    meshMotion(
      config,
      cellLags,
      { ...tuning, bend: tuning.cellsBend },
      { grid: CELL_GRID, across },
    ),
  )
  return {
    springs: parts.flatMap((part) => [...part.springs, blend]),
    delays: parts.flatMap((part) => [...part.delays, 0]),
    ramps: parts.flatMap((part) => [...part.ramps, 0]),
    tolerances: parts.flatMap((part) => [...part.tolerances, 1e-3]),
  }
}

/**
 * Draws photos flying between their tiles and the full-screen view or the See more overlay on a
 * canvas that covers the viewport. A single photo is a mesh that bends as its points set off one
 * after another (src/lib/flight-mesh.ts); the See more cells are smaller meshes, led across all
 * of them. Either way each point moves on its own spring, its response spread about the tuning's
 * by the caller's lags.
 */
export async function startGalleryFlight(
  canvas: HTMLCanvasElement,
  initialTuning: FlightTuning,
  signal: AbortSignal,
  onFail: (error: Error) => void,
): Promise<Flight> {
  const handle = await acquireGalleryGpu()
  const { gpu } = handle
  const life = rendererLife(handle, signal, onFail)
  try {
    life.assertLive()
    const output = gallerySurface(gpu, canvas, life)
    const sampler = photoSampler(gpu)
    const photoFlight = draw(gpu, {
      shader: flightSource,
      label: 'gallery-flight',
      blend: 'premultiplied',
      // Two triangles per cell of the mesh.
      vertices: (FLIGHT_GRID - 1) ** 2 * 6,
    })
    life.onDispose(() => photoFlight.dispose())
    const cellsFlight = draw(gpu, {
      shader: cellsFlightSource,
      label: 'gallery-cells-flight',
      blend: 'premultiplied',
      // Two triangles per square of a cell's mesh, and an instance per cell; those past the
      // count collapse.
      vertices: (CELL_GRID - 1) ** 2 * 6,
      instances: MAX_CELLS,
    })
    life.onDispose(() => cellsFlight.dispose())
    // Compile now, so the first expand doesn't wait on the pipelines.
    await Promise.all([photoFlight.compile(output), cellsFlight.compile(output)])
    life.assertLive()

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let tuning = initialTuning
    let photoTextureFor: { photo: HTMLImageElement; gpu: GPUTexture } | null = null
    // The cells' photos, kept across flights so an open and its close upload them once, and how
    // many it has room for (cellPool). Made on the first cells flight.
    let cellPhotos: { pool: ReturnType<typeof photoLayerPool>; count: number } | null = null
    // What stays put through a cells flight: the uniforms that don't move, and the cells' poses at
    // the clip's end (see flyCells).
    let cells: {
      fixed: {
        clipRadius: number
        clip: number[]
        layers: number[][]
        places: number[][]
      }
      places: readonly number[]
      /** How far each cell's place reaches past the box at most, in CSS pixels (overhang). */
      overhangs: readonly number[]
      /**
       * With a settle, the zoom it carries the grid the cells land in through: the point it is
       * about, and how far it has magnified that grid once settled.
       */
      zoom?: { middle: readonly [number, number]; ratio: number }
    } | null = null
    let leg: Leg | null = null
    // Where the poses are and how fast they move, mid-flight or landed; null when cleared.
    let motion: { kind: Kind; photos: readonly HTMLImageElement[]; state: SpringState } | null =
      null
    let frameId = 0
    let preparing = 0
    life.onDispose(() => {
      cancelAnimationFrame(frameId)
      cancelAnimationFrame(preparing)
      leg?.land(false)
      photoTextureFor?.gpu.destroy()
      cellPhotos?.pool.destroy()
    })

    function renderPhoto(values: readonly number[]) {
      photoFlight.set({
        params: {
          size: [canvas.clientWidth, canvas.clientHeight],
          dpr: output.dpr,
          ...meshPoints(values),
        },
      })
      drawPass(gpu, life, output, photoFlight)
    }

    /**
     * Draws the cells at `values`, clipped by how far `flown`, the flight alone, has to go, or
     * with a settle, where the grid they land in shows `zoomed` of the way into the tile.
     */
    function renderCells(values: readonly number[], flown: readonly number[], zoomed: number) {
      if (!cells) return
      const { places, overhangs, zoom } = cells
      const count = values.length / CELL_VALUES
      const cell = (index: number) => values.slice(index * CELL_VALUES, (index + 1) * CELL_VALUES)
      // The uniform arrays are fixed-size; cells past `count` are never drawn.
      const points = Array.from({ length: MAX_CELLS }, (_, index) =>
        index < count
          ? meshPoints(cell(index), CELL_GRID).points
          : Array.from({ length: CELL_POINTS }, () => [0, 0, 0, 0]),
      ).flat()
      const styles = Array.from({ length: MAX_CELLS }, (_, index) => {
        if (index >= count) return [0, 0, 0, 0]
        const own = cell(index)
        const at = (list: readonly number[]) =>
          list.slice(index * CELL_VALUES, (index + 1) * CELL_VALUES)
        // As wide as the cell's farthest point still is from its place, so a cell whose place is
        // inside the box is never cut, while it flies, by what's left of its way. One whose place
        // reaches past the box (a 2x crop's outer cells) slides out from under its edge, the box
        // making room for that reach too, all of it by the time the cell has gone half as far.
        const way = farthestPoint(at(flown), at(places), CELL_GRID, CELL_VALUES)
        const margin = way + Math.min(overhangs[index], OVERHANG_LEAD * way)
        return [own[CELL_VALUES - 2], own[CELL_VALUES - 1], margin, 0]
      })
      cellsFlight.set({
        params: {
          ...cells.fixed,
          size: [canvas.clientWidth, canvas.clientHeight],
          dpr: output.dpr,
          count,
          points,
          styles,
          zoom: zoom ? [...zoom.middle, 1 + (zoom.ratio - 1) * zoomed, zoom.ratio] : [0, 0, 1, 0],
        },
      })
      drawPass(gpu, life, output, cellsFlight)
    }

    function render() {
      if (!motion) drawPass(gpu, life, output, null)
      else if (motion.kind === 'photo') renderPhoto(motion.state.values)
      else {
        const { values } = motion.state
        // Landed, a settle has carried the cells all the way, into the springs' values.
        const zoomed = leg?.settle ? settleStep(leg.settle, leg.elapsed).value : null
        const shown = leg?.settle && zoomed !== null ? settled(values, leg.settle, zoomed) : values
        renderCells(shown, values, zoomed ?? 1)
      }
    }

    function step(now: number) {
      frameId = 0
      if (life.disposed() || !leg || !motion) return
      // Long frames still move the springs on in real time, up to a second at once.
      const dt = Math.min(1, Math.max(0, (now - leg.last) / 1000))
      leg.last = now
      // Reduced motion lands at once, settled.
      if (reducedMotion.matches) {
        const values = settled(leg.targets, leg.settle, 1)
        motion.state = { values, velocities: values.map(() => 0) }
        leg.settle = undefined
      }
      const flown = reducedMotion.matches || stepDelayed(motion.state, leg, dt)
      const { settle } = leg
      // Measured as the springs go, so a point that sets off late, eases its target in or turns
      // around mid-flight still makes its share before the settle lets go.
      if (
        settle?.at === Infinity &&
        madeShare(motion.state.values, settle.from, leg.targets, settle.share)
      )
        settle.at = leg.elapsed
      const settling = settle && settleStep(settle, leg.elapsed)
      const landed =
        flown &&
        (!settling ||
          (Math.abs(1 - settling.value) < settle.tolerance &&
            Math.abs(settling.velocity) < settle.tolerance * 10))
      // Landed, the settle hands its last pose to the springs, which hold it until cleared.
      if (landed && settle) {
        const values = settled(leg.targets, settle, 1)
        motion.state = { values, velocities: values.map(() => 0) }
        leg.settle = undefined
      }
      render()
      if (life.disposed()) return
      if (landed) {
        const done = leg
        leg = null
        done.land(true)
      } else {
        frameId = requestAnimationFrame(step)
      }
    }

    function start(
      kind: Kind,
      photos: readonly HTMLImageElement[],
      {
        from,
        to,
        lags,
        direction,
        settle,
        tuning: override,
      }: {
        from: readonly FlightPose[]
        to: readonly FlightPose[]
        lags: readonly (readonly number[])[]
        direction: Direction
        settle?: { to: readonly FlightPose[]; motion: TransitionConfig; start: number }
        tuning?: Partial<FlightTuning>
      },
    ) {
      // A flight still in the air with the same photos turns around where it is, at its speed,
      // its points that set off later still heading where they were until they do.
      const turning =
        leg !== null &&
        motion?.kind === kind &&
        motion.photos.length === photos.length &&
        motion.photos.every((photo, index) => photo === photos[index])
      let before = turning && leg ? headings(leg) : null
      // A settle under way folds into the springs, where it has carried them and at its speed.
      if (turning && leg?.settle && motion) {
        const { offsets } = leg.settle
        const { value, velocity } = settleStep(leg.settle, leg.elapsed)
        const { values, velocities } = motion.state
        motion.state = {
          values: settled(values, leg.settle, value),
          velocities: velocities.map((speed, index) => speed + offsets[index] * velocity),
        }
        before = before && settled(before, leg.settle, value)
      }
      leg?.land(false)
      const valuesOf = (poses: readonly FlightPose[]) =>
        kind === 'photo' ? meshValues(poses[0]) : poses.flatMap(cellValues)
      if (!turning) {
        const values = valuesOf(from)
        motion = { kind, photos, state: { values, velocities: values.map(() => 0) } }
      }
      const legTuning = { ...tuning, ...override }
      const config = legTuning[direction]
      const targets = valuesOf(to)
      const settleTo = settle && valuesOf(settle.to)
      const offsets = settleTo?.map((value, index) => value - targets[index])
      const longest = Math.max(0, ...(offsets ?? []).map(Math.abs))
      const { springs, delays, ramps, tolerances } =
        kind === 'photo'
          ? meshMotion(config, lags[0], legTuning)
          : cellsMotion(config, lags, legTuning)
      // From rest, a point waiting to set off waits where it is.
      const held = before ?? [...(motion?.state.values ?? targets)]
      return new Promise<boolean>((land) => {
        leg = {
          targets,
          held,
          delays,
          ramps,
          springs,
          tolerances,
          elapsed: 0,
          last: performance.now(),
          land,
          settle:
            settle && offsets && longest > 0
              ? {
                  offsets,
                  spring: springOf(settle.motion),
                  // Set in step(), once every point has made `start` of its way.
                  at: Infinity,
                  share: settle.start,
                  from: [...(motion?.state.values ?? targets)],
                  tolerance: 0.1 / longest,
                }
              : undefined,
        }
        cancelAnimationFrame(frameId)
        // Draw the starting pose now, so it is on screen in the same frame as the caller's swap.
        step(performance.now())
      })
    }

    /**
     * The pool for a flight of `cellCount` cells, with a layer for each cell's photo and one for
     * the photo it turns into. One too small is replaced, empty, so look it up again before each
     * use; it never shrinks.
     */
    function cellPool(cellCount: number) {
      const count = 2 * Math.min(cellCount, MAX_CELLS)
      if (!cellPhotos || cellPhotos.count < count) {
        const outgrown = cellPhotos?.pool
        const pool = photoLayerPool(gpu, {
          size: CELL_TEXTURE_SIZE,
          count,
          label: 'gallery-cells-flight',
        })
        cellPhotos = { pool, count }
        cellsFlight.set({ photos: pool.layers, photoSampler: sampler })
        outgrown?.destroy()
      }
      return cellPhotos.pool
    }

    function loadPhoto(photo: HTMLImageElement) {
      if (photoTextureFor?.photo === photo) return
      photoTextureFor?.gpu.destroy()
      photoTextureFor = {
        photo,
        gpu: photoTexture(gpu, photo, FLIGHT_PHOTO_SIZE, 'gallery-flight'),
      }
      photoFlight.set({ photo: photoTextureFor.gpu, photoSampler: sampler })
    }

    // Keeps a landed flight in place through resizes until it is cleared.
    watchCanvasPixels(
      canvas,
      () => {
        if (!leg && motion) render()
      },
      life.signal,
    )

    return {
      fly({ photo, from, to, lags, direction }) {
        life.assertLive()
        loadPhoto(photo)
        return start('photo', [photo], { from: [from], to: [to], lags: [lags], direction })
      },
      flyCells({ photos, into = photos, from, to, lags, direction, clip, settle, tuning }) {
        life.assertLive()
        if (photos.length > MAX_CELLS) throw new Error(`A flight draws at most ${MAX_CELLS} cells`)
        // One layer per distinct photo, flown or turned into.
        const unique = [...new Set([...photos, ...into])]
        const placed = new Map(
          cellPool(photos.length)
            .place(unique)
            .map((layer, i) => [unique[i], layer]),
        )
        const layers = photos.map((photo, index) => [
          placed.get(photo) ?? 0,
          placed.get(into[index]) ?? 0,
          imageAspect(into[index]),
          0,
        ])
        const homes = direction === 'open' ? from : to
        const box = (pose: FlightPose) => {
          const [[left, top], , [right, bottom]] = pose.corners
          return [left, top, right - left, bottom - top]
        }
        const width = (pose: FlightPose) => box(pose)[2]
        cells = {
          fixed: {
            clipRadius: clip.radius,
            clip: [clip.rect.x, clip.rect.y, clip.rect.width, clip.rect.height],
            layers: Array.from({ length: MAX_CELLS }, (_, i) => layers[i] ?? layers[0]),
            places: Array.from({ length: MAX_CELLS }, (_, i) =>
              homes[i] ? box(homes[i]) : [0, 0, 0, 0],
            ),
          },
          places: homes.flatMap(cellValues),
          overhangs: homes.map((pose) => overhang(pose, clip)),
          // A settle zooms the grid the cells land in about the box's middle.
          zoom: settle && {
            middle: [clip.rect.x + clip.rect.width / 2, clip.rect.y + clip.rect.height / 2],
            ratio: width(settle.to[0]) / width(to[0]),
          },
        }
        return start('cells', photos, { from, to, lags, direction, settle, tuning })
      },
      sharpen(from, to) {
        if (life.disposed() || motion?.kind !== 'photo' || motion.photos[0] !== from) return
        loadPhoto(to)
        motion.photos = [to]
        // A landed photo stays put, so draw it sharp now; a flying one draws on its next frame.
        if (!leg) render()
      },
      prepareCells(photos) {
        if (life.disposed()) return
        const pool = () => cellPool(photos.length)
        const queue: HTMLImageElement[] = []
        cancelAnimationFrame(preparing)
        preparing = 0
        // Uploads one photo a frame: a quick copy once its mips are drawn, a full draw if not.
        const next = () => {
          preparing = 0
          if (life.disposed()) return
          const photo = queue.shift()
          if (!photo) return
          try {
            if (!pool().holds(photo)) pool().place([photo])
          } catch (error) {
            life.fail(error instanceof Error ? error : new Error(String(error)))
            return
          }
          if (queue.length > 0) preparing = requestAnimationFrame(next)
        }
        for (const photo of photos.slice(0, MAX_CELLS)) {
          if (pool().holds(photo)) continue
          void prepareMips(photo, squeezedPlan(photo, CELL_TEXTURE_SIZE)).then(() => {
            queue.push(photo)
            if (!preparing) preparing = requestAnimationFrame(next)
          })
        }
      },
      clear() {
        leg?.land(false)
        leg = null
        motion = null
        cancelAnimationFrame(frameId)
        frameId = 0
        if (!life.disposed()) render()
      },
      update(nextTuning) {
        tuning = nextTuning
      },
      dispose: life.dispose,
    }
  } catch (error) {
    life.dispose()
    throw error
  }
}
