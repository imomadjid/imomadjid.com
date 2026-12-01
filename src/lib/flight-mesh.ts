import { integrate, snap, springOf, springResponse } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'
import type { Quad } from '#/lib/gallery-flight-geometry'
import type { TransitionConfig } from '#/lib/transition'

// A single photo's flight as a mesh: a grid of points spread over the photo, each moving on its
// own spring and setting off on its own beat, so the photo bends on the way instead of staying a
// four-cornered quad. src/shaders/gallery-flight.wgsl draws it.

/** Points along each side of the mesh; the shader's GRID matches it. */
export const FLIGHT_GRID = 17
const POINTS = FLIGHT_GRID * FLIGHT_GRID
// Each point's values: its x and y on screen and its texture coordinate's u and v.
const POINT_VALUES = 4

/** A photo's place: its corners on screen, the texture coordinate at each, its corner radius. */
export type MeshPose = { corners: Quad; texels: Quad; radius: number }

/** The value at (u, v) across four corners' values: top left, top right, bottom right, bottom left. */
export function bilinear(corners: readonly number[], u: number, v: number) {
  const top = corners[0] + (corners[1] - corners[0]) * u
  const bottom = corners[3] + (corners[2] - corners[3]) * u
  return top + (bottom - top) * v
}

/** Each point's place on the photo, 0 to 1 across and down, row by row from the top left. */
const plane = Array.from({ length: POINTS }, (_, index) => ({
  u: (index % FLIGHT_GRID) / (FLIGHT_GRID - 1),
  v: Math.floor(index / FLIGHT_GRID) / (FLIGHT_GRID - 1),
}))

/** A pose as the mesh's values: every point's position and texel, then the radius. */
export function meshValues({ corners, texels, radius }: MeshPose): number[] {
  const along = (quad: Quad, axis: 0 | 1) => quad.map((point) => point[axis])
  const [x, y, s, t] = [along(corners, 0), along(corners, 1), along(texels, 0), along(texels, 1)]
  return [
    ...plane.flatMap(({ u, v }) => [
      bilinear(x, u, v),
      bilinear(y, u, v),
      bilinear(s, u, v),
      bilinear(t, u, v),
    ]),
    radius,
  ]
}

/** The mesh's points for the shader, one vec4 each (position, texel), and its radius. */
export function meshPoints(values: readonly number[]) {
  return {
    points: plane.map((_, index) => values.slice(index * POINT_VALUES, (index + 1) * POINT_VALUES)),
    radius: values[POINTS * POINT_VALUES],
  }
}

/**
 * How a mesh moves from one pose to another. Each point's spring and its delay come from the
 * corners' lags (cornerLags), mixed across the photo: its response is the spring's scaled by
 * 1 + 2 `spread` (lag - the lags' middle), and it sets off `bend` of the spring's response times
 * its lag after the leading corner, which has none. A delay varying across an edge is what bends
 * it. Each point eases into its spring over `ease` of the response (see DelayedLeg's `ramps`).
 * The radius moves on the spring itself, at once.
 */
export function meshMotion(
  config: TransitionConfig,
  lags: readonly number[],
  { spread, bend, ease }: { spread: number; bend: number; ease: number },
) {
  const middle = (Math.min(...lags) + Math.max(...lags)) / 2
  const scales = lags.map((lag) => Math.max(0.1, 1 + 2 * spread * (lag - middle)))
  const response = springResponse(config)
  const ramp = ease * response
  const springs: Spring[] = []
  const delays: number[] = []
  const tolerances: number[] = []
  for (const { u, v } of plane) {
    const spring = springOf(config, bilinear(scales, u, v))
    const delay = bend * response * bilinear(lags, u, v)
    springs.push(spring, spring, spring, spring)
    delays.push(delay, delay, delay, delay)
    // A tenth of a pixel, a ten-thousandth of the photo.
    tolerances.push(0.1, 0.1, 1e-4, 1e-4)
  }
  springs.push(springOf(config))
  delays.push(0)
  tolerances.push(0.1)
  return { springs, delays, ramps: delays.map(() => ramp), tolerances }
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
  let settled = true
  for (const [index, target] of leg.targets.entries()) {
    const heading = (seconds: number) => headingAt(leg, index, start + seconds)
    integrate(state, index, heading, leg.springs[index], dt)
    const arrived = leg.elapsed >= leg.delays[index] + leg.ramps[index]
    if (!arrived || !snap(state, index, target, leg.tolerances[index])) settled = false
  }
  return settled
}
