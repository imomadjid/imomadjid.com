import { useLayoutEffect, useRef } from 'react'

import { stepSprings } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'

/**
 * Moves a row of numbers toward `target` on springs and hands them to `draw` each frame until
 * they settle. A new target turns the moving values round with their speed, so stepping on
 * mid-morph never restarts or piles up; `still` (reduced motion) jumps instead.
 */
export function useSprung(
  target: readonly number[],
  springs: readonly Spring[],
  tolerances: readonly number[],
  draw: (values: readonly number[]) => void,
  still: boolean,
) {
  const state = useRef<SpringState | null>(null)
  const latest = useRef(draw)
  useLayoutEffect(() => {
    latest.current = draw
  })
  useLayoutEffect(() => {
    const current = (state.current ??= { values: [...target], velocities: target.map(() => 0) })
    if (still) {
      current.values = [...target]
      current.velocities = target.map(() => 0)
      latest.current(current.values)
      return
    }
    let frame = 0
    let last: number | null = null
    const tick = (now: number) => {
      // A frame after a pause (a hidden tab) counts as one frame, not the whole pause.
      const dt = Math.min((now - (last ?? now)) / 1000, 1 / 30)
      last = now
      const settled = stepSprings(current, target, springs, tolerances, dt)
      latest.current(current.values)
      if (!settled) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, springs, tolerances, still])
}
