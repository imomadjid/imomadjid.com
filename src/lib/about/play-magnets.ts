import { stepSprings } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'
import { generator } from '#/lib/seeded-random'

// “playing around” in fridge magnets: each letter a body on springs, so a shove, a flick or a
// drag only ever adds speed to what is already there, with nothing queued to pile up.

/**
 * Where a magnet is: px from its place in the line, degrees turned, and how far it is off the
 * door (0 flat on it, 1 held in the fingers, below 0 pressed into it as it clacks on).
 */
export type Pose = { x: number; y: number; turn: number; lift: number }

/** A magnet's four values as a spring state, in Pose's order. */
export type Magnet = SpringState

const TOLERANCES = [0.01, 0.01, 0.01, 0.05]

export const magnetAt = (pose: Pose): Magnet => ({
  values: [pose.x, pose.y, pose.turn, pose.lift],
  velocities: [0, 0, 0, 0],
})

export const poseOf = ({ values }: Magnet): Pose => ({
  x: values[0],
  y: values[1],
  turn: values[2],
  lift: values[3],
})

const order = ['x', 'y', 'turn', 'lift'] as const

/**
 * Whether `magnet` moves no faster than its place in the slow wave does (a few px and degrees a
 * second), with nothing lifting it: riding the wave, nothing else.
 */
export const onlyWaving = ({ velocities }: Magnet) =>
  Math.abs(velocities[0]) < 4 &&
  Math.abs(velocities[1]) < 4 &&
  Math.abs(velocities[2]) < 12 &&
  Math.abs(velocities[3]) < 0.2

export function setPose(magnet: Magnet, pose: Partial<Pose>) {
  for (const [channel, key] of order.entries()) {
    const value = pose[key]
    if (value !== undefined) magnet.values[channel] = value
  }
}

export function setSpeed(magnet: Magnet, speed: Partial<Pose>) {
  for (const [channel, key] of order.entries()) {
    const value = speed[key]
    if (value !== undefined) magnet.velocities[channel] = value
  }
}

/** Moves `magnet` toward `target` on `spring` for `dt` seconds, keeping its speed. */
export function stepMagnet(magnet: Magnet, target: Pose, spring: Spring, dt: number) {
  stepSprings(
    magnet,
    [target.x, target.y, target.turn, target.lift],
    [spring, spring, spring, spring],
    TOLERANCES,
    dt,
  )
}

/**
 * Adds `push` to `magnet`'s speed, never past `cap` on any channel: however often it is kicked,
 * it can only be moving so fast, so it can only go so far.
 */
export function kick(magnet: Magnet, push: Partial<Pose>, cap: Pose) {
  for (const [channel, key] of order.entries()) {
    const limit = cap[key]
    const speed = magnet.velocities[channel] + (push[key] ?? 0)
    magnet.velocities[channel] = Math.max(-limit, Math.min(limit, speed))
  }
}

export const magnetPhrase = 'playing around'

/** Each letter's plastic, by its place in the phrase (the space has none). */
export const magnetTones = [
  'red',
  'yellow',
  'blue',
  'green',
  'orange',
  'purple',
  'pink',
  null,
  'blue',
  'orange',
  'green',
  'pink',
  'yellow',
  'purple',
] as const

/** Corben Bold's advances, in em, so each magnet keeps its room before the face arrives. */
const advances = new Map([
  ['p', 0.838],
  ['l', 0.5],
  ['a', 0.76],
  ['y', 0.806],
  ['i', 0.5],
  ['n', 0.96],
  ['g', 0.803],
  ['r', 0.659],
  ['o', 0.768],
  ['u', 0.948],
  ['d', 0.871],
])
export const magnetAdvance = (char: string) => advances.get(char) ?? 0.8

/**
 * How each magnet sits with nothing moving, as the phrase was stuck on: alternately turned a few
 * degrees either way and a touch off the line (`y` in em). Seeded, so server and client agree.
 */
function restingPoses(count: number) {
  const random = generator(7)
  return Array.from({ length: count }, (_, index) => ({
    turn: (index % 2 === 0 ? 1 : -1) * (1.5 + random() * 3.5),
    y: (random() * 2 - 1) * 0.04,
  }))
}

/** A slow wave runs along the phrase: each magnet rocks and bobs a beat after the one before. */
const WAVE_PERIOD = 6
const WAVE_LENGTH = 9

const resting = restingPoses(magnetPhrase.length)

/** How magnet `index` sits with nothing moving, at a font size of `em` px. */
export const stillPose = (index: number, em: number): Pose => ({
  x: 0,
  y: resting[index].y * em,
  turn: resting[index].turn,
  lift: 0,
})

/** Its place in the slow wave, `seconds` into it. */
export function wavePose(index: number, seconds: number, em: number): Pose {
  const phase = (seconds / WAVE_PERIOD - index / WAVE_LENGTH) * Math.PI * 2
  const still = stillPose(index, em)
  return {
    ...still,
    y: still.y + 0.025 * Math.sin(phase) * em,
    turn: still.turn + 1.8 * Math.cos(phase),
  }
}

/**
 * Where each magnet is held off the door before it is stuck on, a touch askew (px, degrees, and
 * `lift` steps off the door). Seeded.
 */
export function stickingFrom(count: number, lift: number): Pose[] {
  const random = generator(23)
  return Array.from({ length: count }, (_, index) => ({
    x: (random() * 2 - 1) * 9,
    y: -12 - random() * 6,
    turn: (index % 2 === 0 ? -1 : 1) * (12 + random() * 12),
    lift,
  }))
}
