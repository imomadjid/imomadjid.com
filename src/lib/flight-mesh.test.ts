import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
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

function flight(bend: number, from = tile) {
  const lags = cornerLags(quadOf(from), quadOf(screen), diagonal(screen))
  const values = meshValues(poseOf(from))
  const leg: DelayedLeg = {
    targets: meshValues(poseOf(full)),
    held: [...values],
    ...meshMotion(open, lags, { spread: 0.5, bend, ease: 0.25 }),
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
  assert.ok(fly(0.8).most > 40, `${fly(0.8).most}`)
})

void test('the leading corner sets off while the far one waits', () => {
  const { state, leg, lags } = flight(0.8)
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
  const { state, leg, landed } = fly(0.8)
  assert.equal(landed, true)
  assert.deepEqual(state.values, leg.targets)
  assert.equal(bow(state.values), 0)
})

void test('a point still waiting when the flight turns around keeps heading where it was', () => {
  const { state, leg } = flight(0.8)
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

/** The sharpest turn between neighbouring segments along any side of the mesh, in degrees. */
function sharpestTurn(values: readonly number[]) {
  const last = FLIGHT_GRID - 1
  const sides = [
    (k: number) => point(values, k, 0),
    (k: number) => point(values, last, k),
    (k: number) => point(values, last - k, last),
    (k: number) => point(values, 0, last - k),
  ]
  let most = 0
  for (const along of sides)
    for (let k = 1; k < last; k += 1) {
      const [ax, ay] = along(k - 1)
      const [bx, by] = along(k)
      const [cx, cy] = along(k + 1)
      const turn = Math.atan2(cy - by, cx - bx) - Math.atan2(by - ay, bx - ax)
      most = Math.max(most, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))))
    }
  return (most * 180) / Math.PI
}

void test('the edges curve smoothly, however the delays fall across the frames', () => {
  const { state, leg } = flight(0.8)
  let most = 0
  let landed = false
  for (let time = 0; time < 3 && !landed; time += 1 / 60) {
    landed = stepDelayed(state, leg, 1 / 60)
    most = Math.max(most, sharpestTurn(state.values))
  }
  assert.ok(most < 6, `${most}`)
})
