import { springOf, springStep } from '#/lib/flight-springs'
import type { SpringConfig } from '#/lib/transition'

// Spring arithmetic the writing-block demos share: a spring's step response, its overshoot and
// settling time, worked out from time so a figure can be scrubbed or drawn as a still.

/** Where `config`'s spring has taken a move from 0 toward 1, `t` seconds in, and its speed. */
export const at = (config: SpringConfig, t: number) => springStep(springOf(config), t)

/** How far past 1 a spring goes, and when, sampled every millisecond up to `span` seconds. */
export function overshootOf(config: SpringConfig, span = 2) {
  let peak = 1
  let when = 0
  for (let t = 0; t <= span; t += 0.001) {
    const { value } = at(config, t)
    if (value > peak) [peak, when] = [value, t]
  }
  return { overshoot: peak - 1, when }
}

/** When a spring last leaves 0.1% of its target, sampled every millisecond up to `span` s. */
export function settleOf(config: SpringConfig, span = 4) {
  let settled = 0
  for (let t = 0; t <= span; t += 0.001) if (Math.abs(1 - at(config, t).value) > 0.001) settled = t
  return settled
}

export const percent = (value: number) => `${(value * 100).toFixed(1)}%`
export const seconds = (value: number) => `${value.toFixed(2)} s`
