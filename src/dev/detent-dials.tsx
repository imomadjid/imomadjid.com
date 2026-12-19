import { useDialKit } from 'dialkit'
import type { DialConfig, TransitionConfig } from 'dialkit'
import { useLayoutEffect } from 'react'

import { detentTuning } from '#/doohickeys/trackpad-first-model-picker/picker-wheels'
import { spring } from '#/lib/transition'

// The hold's defaults, as production keeps them.
const defaults = { ...detentTuning }

const detentControls = {
  /** How far a wheel moves off its row at first, as a share of the scroll. */
  give: [defaults.give, 0.05, 1, 0.01],
  /** The most it strains off its row, in rows. */
  reach: [defaults.reach, 0.02, 0.5, 0.01],
  /**
   * The scroll off its row, in rows, where the hold lets go: past the snap's midpoint (0.5), so a
   * hand resting about it doesn't flicker between rows.
   */
  breakaway: [defaults.breakaway, 0.5, 0.95, 0.01],
  /** The snap on to the next row, in Motion's own terms (its time mode shows Motion's duration). */
  snap: defaults.snap,
  /** Rows a second where a fast scroll starts to wear the hold away, and where it's gone. */
  fastFrom: [defaults.fastFrom, 0, 20, 0.5],
  fastTo: [defaults.fastTo, 1, 40, 0.5],
  /** How much scroll a row takes, in rows' height: the distance a hand goes to change rows. */
  scrollPerRow: [defaults.scrollPerRow, 1, 8, 0.1],
  /** How far the popover leans with a strained wheel, in points a row of strain. */
  lean: [defaults.lean, 0, 60, 1],
  /** The popover's spring as it leans and springs back. */
  leanSpring: defaults.leanSpring,
  /** How far the popover leans with a wheel's momentum, in rows of strain a row a second. */
  momentumLean: [defaults.momentumLean, 0, 0.15, 0.005],
} satisfies DialConfig

/** DialKit's spring control can switch to an easing; the snap stays a spring. */
const asSpring = (motion: TransitionConfig) =>
  motion.type === 'spring' ? motion : spring(motion.duration)

/**
 * The model picker's hold on a row, tuned live in DialKit's "Model picker wheels" panel: only on
 * the dev tools (hero.tsx renders this only under `import.meta.env.DEV_TOOLS`, and only with the
 * picker you can turn, so production keeps `detentTuning`'s defaults and leaves DialKit out, and the
 * panel shows once). It writes into `detentTuning`, which the wheels read at every scroll.
 * Persisted, so a tuning survives a reload.
 */
export function DetentDials() {
  const {
    give,
    reach,
    breakaway,
    snap,
    fastFrom,
    fastTo,
    scrollPerRow,
    lean,
    leanSpring,
    momentumLean,
  } = useDialKit('Model picker wheels', detentControls, { persist: true })
  useLayoutEffect(() => {
    Object.assign(detentTuning, {
      give,
      reach,
      breakaway,
      fastFrom,
      fastTo,
      snap: asSpring(snap),
      lean,
      leanSpring: asSpring(leanSpring),
      momentumLean,
    })
  }, [give, reach, breakaway, snap, fastFrom, fastTo, lean, leanSpring, momentumLean])
  // The scrollers' spacing is layout, so it goes through a CSS variable rather than the object.
  useLayoutEffect(() => {
    const root = document.documentElement.style
    root.setProperty('--wheel-scroll-per-row', String(scrollPerRow))
    return () => {
      root.removeProperty('--wheel-scroll-per-row')
    }
  }, [scrollPerRow])
  return null
}
