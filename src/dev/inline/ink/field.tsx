import { useEffect, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, Ref, RefObject } from 'react'

import { stepSprings } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'
import { cn } from '#/lib/utils'

// The ink batch's letters that move: one frame loop a demo, glyphs that never change the line
// they sit in, and letters as bodies on springs, so a press only ever adds speed to what is
// already there (no timers or animations to pile up).

/**
 * Calls `frame` every animation frame while `ref`'s element is on screen and the tab is showing.
 * `seconds` is a clock that runs only while frames do, so a pause doesn't jump the motion.
 */
export function useFrames(
  ref: RefObject<Element | null>,
  frame: (dt: number, seconds: number) => void,
  enabled = true,
) {
  const latest = useRef(frame)
  useLayoutEffect(() => {
    latest.current = frame
  })
  useEffect(() => {
    const element = ref.current
    if (!element || !enabled) return
    let raf = 0
    let visible = false
    let last = 0
    let seconds = 0
    const tick = (now: number) => {
      const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000))
      last = now
      seconds += dt
      latest.current(dt, seconds)
      raf = requestAnimationFrame(tick)
    }
    const sync = () => {
      const run = visible && !document.hidden
      if (run && !raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      } else if (!run && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    const observer = new IntersectionObserver(
      (entries) => {
        visible = !!entries.at(-1)?.isIntersecting
        sync()
      },
      { rootMargin: '60px' },
    )
    observer.observe(element)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      cancelAnimationFrame(raf)
    }
  }, [ref, enabled])
}

/** Where a letter is: px from its place, degrees turned, and its Allo weight. */
export type Pose = { x: number; y: number; turn: number; weight: number }

export const atRest = (weight = 400): Pose => ({ x: 0, y: 0, turn: 0, weight })

const CHANNELS = 4
const TOLERANCES = [0.01, 0.01, 0.01, 0.05]

/** `count` letters as spring bodies, each starting at its pose in `from`. */
export function createField(from: readonly Pose[]): SpringState {
  return {
    values: from.flatMap((pose) => [pose.x, pose.y, pose.turn, pose.weight]),
    velocities: from.flatMap(() => [0, 0, 0, 0]),
  }
}

/** Moves letter `index` toward `target` on `spring` for `dt` seconds, keeping its speed. */
export function stepLetter(
  field: SpringState,
  index: number,
  target: Pose,
  spring: Spring,
  dt: number,
) {
  const at = index * CHANNELS
  // stepSprings works on whole states, so step this letter's four values as a state of their own.
  const state = {
    values: field.values.slice(at, at + CHANNELS),
    velocities: field.velocities.slice(at, at + CHANNELS),
  }
  stepSprings(
    state,
    [target.x, target.y, target.turn, target.weight],
    [spring, spring, spring, spring],
    TOLERANCES,
    dt,
  )
  for (let channel = 0; channel < CHANNELS; channel++) {
    field.values[at + channel] = state.values[channel]
    field.velocities[at + channel] = state.velocities[channel]
  }
}

export const poseOf = (field: SpringState, index: number): Pose => ({
  x: field.values[index * CHANNELS],
  y: field.values[index * CHANNELS + 1],
  turn: field.values[index * CHANNELS + 2],
  weight: field.values[index * CHANNELS + 3],
})

export function setPose(field: SpringState, index: number, pose: Partial<Pose>) {
  const at = index * CHANNELS
  if (pose.x !== undefined) field.values[at] = pose.x
  if (pose.y !== undefined) field.values[at + 1] = pose.y
  if (pose.turn !== undefined) field.values[at + 2] = pose.turn
  if (pose.weight !== undefined) field.values[at + 3] = pose.weight
}

export const speedOf = (field: SpringState, index: number): Pose => ({
  x: field.velocities[index * CHANNELS],
  y: field.velocities[index * CHANNELS + 1],
  turn: field.velocities[index * CHANNELS + 2],
  weight: field.velocities[index * CHANNELS + 3],
})

export function setSpeed(field: SpringState, index: number, speed: Partial<Pose>) {
  const at = index * CHANNELS
  if (speed.x !== undefined) field.velocities[at] = speed.x
  if (speed.y !== undefined) field.velocities[at + 1] = speed.y
  if (speed.turn !== undefined) field.velocities[at + 2] = speed.turn
  if (speed.weight !== undefined) field.velocities[at + 3] = speed.weight
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))

/**
 * Adds speed to letter `index`, never past `cap` on any channel: however often it is kicked, it
 * can only be moving so fast, so it can only go so far.
 */
export function kick(field: SpringState, index: number, push: Partial<Pose>, cap: Pose) {
  const now = speedOf(field, index)
  setSpeed(field, index, {
    x: clamp(now.x + (push.x ?? 0), cap.x),
    y: clamp(now.y + (push.y ?? 0), cap.y),
    turn: clamp(now.turn + (push.turn ?? 0), cap.turn),
    weight: clamp(now.weight + (push.weight ?? 0), cap.weight),
  })
}

const moveOf = (pose: Pose) =>
  `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.turn.toFixed(2)}deg)`
const weightOf = (pose: Pose) => Math.round(Math.max(100, Math.min(900, pose.weight)))

/** A pose as an inline style: where it is and, unless `weighted` is false, its weight. */
export const poseStyle = (pose: Pose, weighted = true): CSSProperties =>
  weighted ? { transform: moveOf(pose), fontWeight: weightOf(pose) } : { transform: moveOf(pose) }

/** Writes a pose straight onto an element, as the frame loop does. */
export function paintPose(element: HTMLElement, pose: Pose, weighted = true) {
  element.style.transform = moveOf(pose)
  if (weighted) element.style.fontWeight = String(weightOf(pose))
}

/** Custom properties as an inline style: `cssVars({ '--ink-block': 'red' })`. */
export const cssVars = (values: Record<`--${string}`, string | number>): CSSProperties =>
  // SAFETY: every key is a custom property name, which an inline style takes as it is.
  values as CSSProperties

/**
 * One letter whose box never changes: an unseen copy at `spacerWeight` holds its place in the
 * line, and the letter you see is centred over it, free to turn, move and change weight.
 */
export function Glyph({
  char,
  spacerWeight = 400,
  glyphRef,
  className,
  boxClassName,
  style,
}: {
  char: string
  spacerWeight?: number
  glyphRef?: Ref<HTMLSpanElement>
  className?: string
  boxClassName?: string
  style?: CSSProperties
}) {
  return (
    <span aria-hidden="true" className={cn('relative inline-block whitespace-pre', boxClassName)}>
      <span className="invisible" style={{ fontWeight: spacerWeight }}>
        {char}
      </span>
      <span
        ref={glyphRef}
        data-glyph
        className={cn('absolute top-0 left-1/2 -translate-x-1/2', className)}
        style={style}
      >
        {char}
      </span>
    </span>
  )
}
