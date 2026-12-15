import { useEffect, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { cn } from '#/lib/utils'

import { INK_WEIGHT, inkButton, inkTones } from '../concepts/type-c'
import type { Ink, InkWord } from '../concepts/type-c'
import { useAway, useReduced } from '../type/round2'
import { LAND_AT, cssVars, registerTypeProperties, useCanHover } from '../type/shared'

import '../type/type-c.css'

// type-three-inks's four words by themselves, to set in a paragraph beside other elements:
// ThreeInks (../concepts/type-c.tsx) with its paragraph taken off. The words share one state
// (lighting one sinks the others), so they come from one hook. Keep the two in step.

/**
 * The three inked words and the two-ink "design engineer", and the class that gives their
 * paragraph its inks. Lighting one word (hover, focus, or a tap) sinks the others.
 */
export function useThreeInks() {
  const reduced = useReduced()
  const canHover = useCanHover()
  const [wiped, setWiped] = useState(0)
  const [lit, setLit] = useState<InkWord | null>(null)
  const blend = useAway<HTMLButtonElement>()
  // With reduced motion the inks are simply there.
  const inked = reduced ? 4 : wiped

  useEffect(() => {
    registerTypeProperties()
    if (reduced) return
    const timers = [0, 1, 2, 3].map((index) =>
      window.setTimeout(() => setWiped(index + 1), LAND_AT + index * 120),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced])

  // Each ink is full at rest; lighting one word sinks the others.
  const colour = (word: Ink) =>
    lit === null || lit === word || (lit === 'design engineer' && word !== 'product')
      ? `var(--ink-${word})`
      : `var(--sink-${word})`
  // An end of "design engineer": its ink, or sunk. Sunk beside its lit partner it takes the
  // partner's hue, so the lit ink fades straight to grey along the phrase.
  const blendEnd = (word: 'design' | 'engineering') => {
    const partner = word === 'design' ? 'engineering' : 'design'
    return lit === partner ? `var(--sink-${partner})` : colour(word)
  }
  const wipe = (index: number) => ({
    ...cssVars({ '--type-ink': index < inked ? '100%' : '0%' }),
    fontVariationSettings: INK_WEIGHT,
    transition: reduced
      ? 'none'
      : '--type-ink 420ms cubic-bezier(0.2, 0.7, 0.3, 1), --type-color 350ms ease, --ink-from 350ms ease, --ink-to 350ms ease',
  })
  const handlers = (word: InkWord) => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (canHover && event.pointerType === 'mouse') setLit(word)
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse') setLit(null)
    },
    onFocus: () => setLit(word),
    onBlur: () => setLit(null),
    // A tap lights a word and holds it until the next tap.
    onClick: () => {
      if (!canHover) setLit(lit === word ? null : word)
    },
  })

  const word = (name: Ink, index: number) => (
    <button
      type="button"
      aria-pressed={lit === name}
      className={inkButton}
      style={{
        ...wipe(index),
        ...cssVars({ '--type-color': colour(name) }),
        backgroundImage:
          'linear-gradient(90deg, var(--type-color) var(--type-ink), var(--ink-base) var(--type-ink))',
      }}
      {...handlers(name)}
    >
      {name}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 bottom-[0.06em] h-[2px] origin-left rounded-full transition-[scale] duration-350 ease-[cubic-bezier(0.2,0.7,0.3,1)] motion-reduce:transition-none',
          lit === name ? 'scale-x-100' : 'scale-x-0',
        )}
        style={{ backgroundColor: `var(--ink-${name})` }}
      />
    </button>
  )

  return {
    /** For the paragraph the words sit in: the inks, light and dark. */
    tones: inkTones,
    design: word('design', 0),
    engineering: word('engineering', 1),
    product: word('product', 2),
    designEngineer: (
      <button
        ref={blend}
        type="button"
        aria-pressed={lit === 'design engineer'}
        // The two inks meet in it, mixed by hue so the join is violet and not grey, and where they
        // meet sways slowly from one word to the other.
        className={cn(inkButton, 'type-ink-sway')}
        style={{
          ...wipe(3),
          ...cssVars({ '--ink-from': blendEnd('design'), '--ink-to': blendEnd('engineering') }),
          backgroundImage:
            'linear-gradient(90deg, transparent var(--type-ink), var(--ink-base) var(--type-ink)), linear-gradient(90deg in oklch, var(--ink-from) calc(var(--ink-blend) - 12%), var(--ink-to) calc(var(--ink-blend) + 12%))',
        }}
        {...handlers('design engineer')}
      >
        design engineer
      </button>
    ),
  }
}
