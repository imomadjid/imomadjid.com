import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  CELL_GRID,
  FLIGHT_GRID,
  headings,
  meshMotion,
  meshPoints,
  meshValues,
  stepDelayed,
} from './flight-mesh'
import type { DelayedLeg, MeshPose } from './flight-mesh'
import { containRect, cornerLags, diagonal, quadOf, wholeImage } from './gallery-flight-geometry'
import type { Rect } from './gallery-flight-geometry'
import { spring } from './transition'

const screen: Rect = { x: 0, y: 0, width: 1440, height: 900 }
const open = spring(0.55)
const poseOf = (rect: Rect): MeshPose => ({
  corners: quadOf(rect),
  texels: quadOf(wholeImage),
  radius: 12,
})
// A tile low in the left of the screen, flying to a landscape photo's full-screen rect.
const tile: Rect = { x: 120, y: 520, width: 260, height: 300 }
const full = containRect(screen, 1.5, { top: 40, right: 40, bottom: 120, left: 40 })

function flight(bend: number, ease = 0.25, from = tile) {
  const lags = cornerLags(quadOf(from), quadOf(screen), diagonal(screen))
  const values = meshValues(poseOf(from))
  const leg: DelayedLeg = {
    targets: meshValues(poseOf(full)),
    held: [...values],
    ...meshMotion(open, lags, { spread: 0.5, bend, ease }),
    elapsed: 0,
  }
  return { state: { values, velocities: values.map(() => 0) }, leg, lags }
}

const point = (values: readonly number[], column: number, row: number) => {
  const [x, y] = meshPoints(values).points[row * FLIGHT_GRID + column]
  return [x, y] as const
}

/** How far the mesh's outline strays from straight lines between its corners, at the most. */
function bow(values: readonly number[]) {
  const last = FLIGHT_GRID - 1
  const sides = [
    [0, 0, last, 0],
    [last, 0, last, last],
    [last, last, 0, last],
    [0, last, 0, 0],
  ]
  let most = 0
  for (const [c0, r0, c1, r1] of sides) {
    const [ax, ay] = point(values, c0, r0)
    const [bx, by] = point(values, c1, r1)
    for (let k = 1; k < last; k += 1) {
      const [px, py] = point(values, c0 + ((c1 - c0) * k) / last, r0 + ((r1 - r0) * k) / last)
      const off =
        Math.abs((px - ax) * (by - ay) - (py - ay) * (bx - ax)) / Math.hypot(bx - ax, by - ay)
      most = Math.max(most, off)
    }
  }
  return most
}

function fly(bend: number, seconds = 3) {
  const { state, leg } = flight(bend)
  let most = 0
  let landed = false
  for (let time = 0; time < seconds && !landed; time += 1 / 60) {
    landed = stepDelayed(state, leg, 1 / 60)
    most = Math.max(most, bow(state.values))
  }
  return { state, leg, landed, most }
}

void test('a rect lays the mesh out evenly, its corners on the rect', () => {
  const values = meshValues(poseOf(tile))
  const last = FLIGHT_GRID - 1
  assert.deepEqual(point(values, 0, 0), [tile.x, tile.y])
  assert.deepEqual(point(values, last, last), [tile.x + tile.width, tile.y + tile.height])
  const [x] = point(values, last / 2, 0)
  assert.equal(x, tile.x + tile.width / 2)
  assert.equal(meshPoints(values).radius, 12)
  assert.equal(bow(values), 0)
})

void test('the delays bend the edges on the way, where spring speeds alone barely do', () => {
  assert.ok(fly(0).most < 8, `${fly(0).most}`)
  assert.ok(fly(1.2).most > 40, `${fly(1.2).most}`)
})

void test('the leading corner sets off while the far one waits', () => {
  const { state, leg, lags } = flight(1.2)
  const last = FLIGHT_GRID - 1
  const corners = [
    [0, 0],
    [last, 0],
    [last, last],
    [0, last],
  ] as const
  const leader = lags.indexOf(Math.min(...lags))
  const far = lags.indexOf(Math.max(...lags))
  const start = corners.map(([c, r]) => point(state.values, c, r))
  for (let frame = 0; frame < 4; frame += 1) stepDelayed(state, leg, 1 / 60)
  const moved = (index: number) => {
    const [c, r] = corners[index]
    const [x, y] = point(state.values, c, r)
    return Math.hypot(x - start[index][0], y - start[index][1])
  }
  assert.ok(moved(leader) > 1, `${moved(leader)}`)
  assert.equal(moved(far), 0)
})

void test('every point lands exactly on its place', () => {
  const { state, leg, landed } = fly(1.2)
  assert.equal(landed, true)
  assert.deepEqual(state.values, leg.targets)
  assert.equal(bow(state.values), 0)
})

void test('a point still waiting when the flight turns around keeps heading where it was', () => {
  const { state, leg } = flight(1.2)
  for (let frame = 0; frame < 6; frame += 1) stepDelayed(state, leg, 1 / 60)
  const before = headings(leg)
  // Some points have set off for the full-screen rect, and some still wait at the tile.
  assert.notDeepEqual(before, leg.targets)
  assert.notDeepEqual(before, leg.held)
  const back: DelayedLeg = { ...leg, targets: meshValues(poseOf(tile)), held: before, elapsed: 0 }
  assert.deepEqual(headings({ ...back, elapsed: -1 }), before)
  let landed = false
  for (let time = 0; time < 3 && !landed; time += 1 / 60) landed = stepDelayed(state, back, 1 / 60)
  assert.equal(landed, true)
  assert.deepEqual(state.values, back.targets)
})

/**
 * How sharply any side of the mesh creases, in px: how far the bend at one point stands out from
 * its neighbours'. A smooth curve bends about as much at neighbouring points; a crease doesn't.
 */
function sharpestCrease(values: readonly number[]) {
  const last = FLIGHT_GRID - 1
  const sides = [
    (k: number) => point(values, k, 0),
    (k: number) => point(values, last, k),
    (k: number) => point(values, last - k, last),
    (k: number) => point(values, 0, last - k),
  ]
  let most = 0
  for (const along of sides) {
    const [ax, ay] = along(0)
    const [bx, by] = along(last)
    const length = Math.hypot(bx - ax, by - ay)
    // How far each point lies off the line between the side's ends.
    const off = (k: number) => {
      const [x, y] = along(k)
      return ((x - ax) * (ay - by) + (y - ay) * (bx - ax)) / length
    }
    const bends = Array.from({ length: last - 1 }, (_, i) => off(i) - 2 * off(i + 1) + off(i + 2))
    for (let k = 1; k < bends.length - 1; k += 1)
      most = Math.max(most, Math.abs(bends[k] - (bends[k - 1] + bends[k + 1]) / 2))
  }
  return most
}

void test('the edges curve smoothly, where letting each point go at once would crease them', () => {
  const crease = (ease: number) => {
    const { state, leg } = flight(1.2, ease)
    let most = 0
    let landed = false
    for (let time = 0; time < 3 && !landed; time += 1 / 60) {
      landed = stepDelayed(state, leg, 1 / 60)
      most = Math.max(most, sharpestCrease(state.values))
    }
    return most
  }
  assert.ok(crease(0.25) < 4, `${crease(0.25)}`)
  assert.ok(crease(0) > 10, `${crease(0)}`)
})

/** Seconds until the corners have covered `share` of their way, on average. */
function timeTo(share: number, bend: number, ease: number) {
  const { state, leg } = flight(bend, ease)
  const last = FLIGHT_GRID - 1
  const corners = [
    [0, 0],
    [last, 0],
    [last, last],
    [0, last],
  ] as const
  const start = quadOf(tile)
  const end = quadOf(full)
  for (let frame = 1; frame < 600; frame += 1) {
    stepDelayed(state, leg, 1 / 240)
    const covered =
      corners.reduce((sum, [c, r], k) => {
        const [x, y] = point(state.values, c, r)
        const way = Math.hypot(end[k][0] - start[k][0], end[k][1] - start[k][1])
        return sum + Math.hypot(x - start[k][0], y - start[k][1]) / way
      }, 0) / 4
    if (covered >= share) return frame / 240
  }
  return Number.POSITIVE_INFINITY
}

void test('the bend costs no time: the photo looks landed when the four corners alone would', () => {
  const alone = timeTo(0.99, 0, 0)
  const bent = timeTo(0.99, 1.2, 0.25)
  assert.ok(Math.abs(bent - alone) < 0.06, `${bent} against ${alone}`)
})

void test("the leading corner keeps the spring's snap off the mark", () => {
  const alone = flight(0, 0)
  const bent = flight(1.2, 0.25)
  const leader = alone.lags.indexOf(0)
  const last = FLIGHT_GRID - 1
  const [c, r] = (
    [
      [0, 0],
      [last, 0],
      [last, last],
      [0, last],
    ] as const
  )[leader]
  for (let frame = 0; frame < 6; frame += 1) {
    stepDelayed(alone.state, alone.leg, 1 / 60)
    stepDelayed(bent.state, bent.leg, 1 / 60)
  }
  assert.deepEqual(point(bent.state.values, c, r), point(alone.state.values, c, r))
})

/**
 * The See more grid, 4 x 4 cells of a tile low on the left, flying out to four full-width columns
 * as one sheet: its cells led across all of them, as the overlay leads them.
 */
function sheet(bend: number) {
  const cell = (x: number, y: number, size: number, height = size): Rect => ({
    x,
    y,
    width: size,
    height,
  })
  const from: Rect[] = []
  const to: Rect[] = []
  for (let row = 0; row < 4; row += 1)
    for (let column = 0; column < 4; column += 1) {
      from.push(cell(120 + column * 66, 520 + row * 66, 62))
      to.push(cell(24 + column * 352, 24 + row * 300, 340, 290))
    }
  const flat = cornerLags(
    from.flatMap((rect) => quadOf(rect)),
    to.flatMap((rect) => quadOf(rect)),
    diagonal(screen),
  )
  const lags = from.map((_, index) => flat.slice(index * 4, index * 4 + 4))
  const motions = lags.map((cellLags) =>
    meshMotion(
      open,
      cellLags,
      { spread: 0.5, bend, ease: 0.25 },
      { grid: CELL_GRID, across: flat },
    ),
  )
  const values = from.flatMap((rect) => meshValues(poseOf(rect), CELL_GRID))
  const leg: DelayedLeg = {
    targets: to.flatMap((rect) => meshValues(poseOf(rect), CELL_GRID)),
    held: [...values],
    springs: motions.flatMap((motion) => motion.springs),
    delays: motions.flatMap((motion) => motion.delays),
    ramps: motions.flatMap((motion) => motion.ramps),
    tolerances: motions.flatMap((motion) => motion.tolerances),
    elapsed: 0,
  }
  const state = { values, velocities: values.map(() => 0) }
  const start = [...values]
  const stride = CELL_GRID * CELL_GRID * 4 + 1
  // How much of its way each cell's middle point has covered, on average.
  const middle = ((CELL_GRID * CELL_GRID - 1) / 2) * 4
  const covered = () =>
    from.reduce((sum, _, index) => {
      const at = index * stride + middle
      const way = Math.hypot(leg.targets[at] - start[at], leg.targets[at + 1] - start[at + 1])
      const gone = Math.hypot(state.values[at] - start[at], state.values[at + 1] - start[at + 1])
      return sum + gone / way
    }, 0) / from.length
  for (let frame = 1; frame < 600; frame += 1) {
    stepDelayed(state, leg, 1 / 240)
    if (covered() >= 0.99) return frame / 240
  }
  return Number.POSITIVE_INFINITY
}

void test('the See more sheet bends at no cost in time either', () => {
  const alone = sheet(0)
  const bent = sheet(0.2)
  assert.ok(Math.abs(bent - alone) < 0.06, `${bent} against ${alone}`)
})
