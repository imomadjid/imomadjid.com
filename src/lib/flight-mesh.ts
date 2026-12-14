import { SUBSTEP, snap, springOf, springResponse } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'
import type { Quad } from '#/lib/gallery-flight-geometry'
import type { TransitionConfig } from '#/lib/transition'

// A flying photo as a mesh: a grid of points spread over the photo, each moving on its own spring
// and setting off on its own beat, so the photo bends on the way instead of staying a
// four-cornered quad. src/shaders/gallery-flight.wgsl draws a single photo's,
// src/shaders/gallery-cells-flight.wgsl the See more cells'.

/** Points along each side of a single photo's mesh; gallery-flight.wgsl's GRID matches it. */
export const FLIGHT_GRID = 17
/**
 * Points along each side of a See more cell's mesh, a few hundred pixels at most;
 * gallery-cells-flight.wgsl's GRID matches it.
 */
export const CELL_GRID = 9
// Each point's values: its x and y on screen and its texture coordinate's u and v.
const POINT_VALUES = 4

/** A photo's place: its corners on screen, the texture coordinate at each, its corner radius. */
export type MeshPose = { corners: Quad; texels: Quad; radius: number }

/** The value at (u, v) across four corners' values: top left, top right, bottom right, bottom left. */
function bilinear(corners: readonly number[], u: number, v: number) {
  const top = corners[0] + (corners[1] - corners[0]) * u
  const bottom = corners[3] + (corners[2] - corners[3]) * u
  return top + (bottom - top) * v
}

/** Each point's place on the photo, 0 to 1 across and down, row by row from the top left. */
const planes = new Map<number, readonly { u: number; v: number }[]>()
function planeOf(grid: number) {
  let plane = planes.get(grid)
  if (!plane) {
    plane = Array.from({ length: grid * grid }, (_, index) => ({
      u: (index % grid) / (grid - 1),
      v: Math.floor(index / grid) / (grid - 1),
    }))
    planes.set(grid, plane)
  }
  return plane
}

/** How many values a mesh of `grid` points a side has: its points', then its radius. */
export const meshLength = (grid: number) => grid * grid * POINT_VALUES + 1

/** A pose as the mesh's values: every point's position and texel, then the radius. */
export function meshValues({ corners, texels, radius }: MeshPose, grid = FLIGHT_GRID): number[] {
  const along = (quad: Quad, axis: 0 | 1) => quad.map((point) => point[axis])
  const [x, y, s, t] = [along(corners, 0), along(corners, 1), along(texels, 0), along(texels, 1)]
  return [
    ...planeOf(grid).flatMap(({ u, v }) => [
      bilinear(x, u, v),
      bilinear(y, u, v),
      bilinear(s, u, v),
      bilinear(t, u, v),
    ]),
    radius,
  ]
}

/** The mesh's points for the shader, one vec4 each (position, texel), and its radius. */
export function meshPoints(values: readonly number[], grid = FLIGHT_GRID) {
  return {
    points: planeOf(grid).map((_, index) =>
      values.slice(index * POINT_VALUES, (index + 1) * POINT_VALUES),
    ),
    radius: values[grid * grid * POINT_VALUES],
  }
}

/**
 * How far any point of the meshes in `values` (each `grid` points a side, `stride` values apart)
 * still is from its place in `places`, laid out the same, at the farthest.
 */
export function farthestPoint(
  values: readonly number[],
  places: readonly number[],
  grid: number,
  stride: number,
) {
  let farthest = 0
  for (let base = 0; base < values.length; base += stride)
    for (let point = 0; point < grid * grid; point += 1) {
      const x = base + point * POINT_VALUES
      const off = Math.hypot(values[x] - places[x], values[x + 1] - places[x + 1])
      farthest = Math.max(farthest, off)
    }
  return farthest
}

// A spring without bounce is within 1% of its target 1.06 responses in, where a move looks
// landed: a point that sets off late lands then all the same.
const LANDS = 1.06
// The most a late point's spring is quickened to catch up: twice the corners' own pace.
const QUICKEST = 0.5

/**
 * How a mesh moves from one pose to another, from the corners' lags (cornerLags) mixed across the
 * photo. Each point's response is the spring's scaled by 1 + 2 `spread` (lag - the lags' middle),
 * as the four corners' were. On top of that, a point sets off late, `bend` of the response times
 * its lag times its share of the largest lag: the delay grows with the square of the lag, so the
 * points around the leading corner set off nearly with it and it keeps the spring's snap off the
 * mark. A delay varying across an edge is what bends it. A late point eases into its spring over
 * `ease` of the response times that share and the bend, up to 1 (see DelayedLeg's `ramps`), so
 * the line between the points under way and those still waiting curves rather than creases; the
 * leader, with none, pulls hardest at once as a spring does. And a late point's spring is quickened by its delay
 * (and half its ramp, the ramp's own lateness), so it lands when it would have without them:
 * the bend costs no time. No spring is quickened past QUICKEST, and a delay closes in on what
 * that can make up. The radius moves on the spring itself, at once.
 *
 * Meshes that fly together, as the See more cells do, are led across all of them: `across` holds
 * every one's lags, whose middle and largest the shares and responses are taken from.
 */
export function meshMotion(
  config: TransitionConfig,
  lags: readonly number[],
  { spread, bend, ease }: { spread: number; bend: number; ease: number },
  { grid = FLIGHT_GRID, across = lags }: { grid?: number; across?: readonly number[] } = {},
) {
  const middle = (Math.min(...across) + Math.max(...across)) / 2
  const scales = lags.map((lag) => Math.max(0.1, 1 + 2 * spread * (lag - middle)))
  const most = Math.max(...across)
  const response = springResponse(config)
  const springs: Spring[] = []
  const delays: number[] = []
  const ramps: number[] = []
  const tolerances: number[] = []
  for (const { u, v } of planeOf(grid)) {
    const scale = bilinear(scales, u, v)
    const lag = bilinear(lags, u, v)
    const share = most > 0 ? lag / most : 0
    // The line between moving and waiting points is as sharp as the delays are steep, so a mesh
    // that bends less needs less smoothing, and one that doesn't bend needs none.
    const ramp = ease * response * share * Math.min(1, bend)
    // As late as its quickest spring can make up, landing when its own spring would have,
    // closing in on that smoothly: a hard cut would crease the photo where it starts.
    const room = Math.max(0, (1 - QUICKEST) * scale * LANDS * response - ramp / 2)
    const wanted = bend * response * lag * share
    const delay = room > 0 ? room * Math.tanh(wanted / room) : 0
    const quickened = scale - (delay + ramp / 2) / (LANDS * response)
    const spring = springOf(config, Math.max(QUICKEST * scale, quickened))
    springs.push(spring, spring, spring, spring)
    delays.push(delay, delay, delay, delay)
    ramps.push(ramp, ramp, ramp, ramp)
    // A tenth of a pixel, a ten-thousandth of the photo.
    tolerances.push(0.1, 0.1, 1e-4, 1e-4)
  }
  springs.push(springOf(config))
  delays.push(0)
  ramps.push(0)
  tolerances.push(0.1)
  return { springs, delays, ramps, tolerances }
}

/**
 * A move of values on springs, each released toward its target once `delays` has passed: until
 * then it keeps heading for `held`, where it was going before (or where it was, from rest). Its
 * target then moves from `held` to the target over `ramps` seconds, eased in and out, so its
 * spring's pull grows from nothing. A spring let go at once pulls hardest at once, and where a
 * mesh's points set off one after another, the line between those moving and those still waiting
 * would crease.
 */
export type DelayedLeg = {
  targets: readonly number[]
  held: readonly number[]
  delays: readonly number[]
  ramps: readonly number[]
  springs: readonly Spring[]
  tolerances: readonly number[]
  /** Seconds since the leg began. */
  elapsed: number
}

/** What value `index` of `leg` heads for `time` seconds into it. */
function headingAt(leg: DelayedLeg, index: number, time: number) {
  const held = leg.held[index]
  const ramp = leg.ramps[index]
  const along = time - leg.delays[index]
  if (along >= ramp) return leg.targets[index]
  if (along <= 0) return held
  const t = along / ramp
  return held + (leg.targets[index] - held) * t * t * (3 - 2 * t)
}

/** What each value of `leg` is heading for now. */
export function headings(leg: DelayedLeg): number[] {
  return leg.targets.map((_, index) => headingAt(leg, index, leg.elapsed))
}

/**
 * Moves `state` on through `leg` for `dt` seconds, its targets moving within the frame as well:
 * at full speed a point covers dozens of pixels a frame, so neighbours released a frame apart
 * would kink the edge between them. Returns true once every value has reached its target and
 * settled there.
 */
export function stepDelayed(state: SpringState, leg: DelayedLeg, dt: number) {
  const start = leg.elapsed
  leg.elapsed += dt
  const { targets, held, delays, ramps, springs, tolerances } = leg
  const { values, velocities } = state
  let settled = true
  // integrate and headingAt inlined, in the same order of operations so the result is identical:
  // a flight steps thousands of values a frame, and a closure per value kept the first frames of
  // a page's first flight, before the JIT has optimised them, several times slower.
  for (let index = 0; index < targets.length; index += 1) {
    const target = targets[index]
    const from = held[index]
    const delay = delays[index]
    const ramp = ramps[index]
    const { omega, zeta } = springs[index]
    let value = values[index]
    let velocity = velocities[index]
    for (let done = 0; done < dt; done += SUBSTEP) {
      const h = Math.min(SUBSTEP, dt - done)
      const along = start + (done + h) - delay
      let heading = target
      if (along < ramp) {
        if (along <= 0) heading = from
        else {
          const t = along / ramp
          heading = from + (target - from) * t * t * (3 - 2 * t)
        }
      }
      velocity += (-omega * omega * (value - heading) - 2 * zeta * omega * velocity) * h
      value += velocity * h
    }
    values[index] = value
    velocities[index] = velocity
    const arrived = leg.elapsed >= delay + ramp
    if (!arrived || !snap(state, index, target, tolerances[index])) settled = false
  }
  return settled
}
