import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, aboutCopy, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import { GlowImpression } from '../type/glow'
import { Letterpress } from '../type/press'
import { useAway, useReduced } from '../type/round2'
import {
  ALLO_EX,
  ChoiceChips,
  LAND_AT,
  axes,
  cssVars,
  registerTypeProperties,
  useCanHover,
  useSpringTransition,
} from '../type/shared'

import '../type/type-c.css'

const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

// ---------------------------------------------------------------------------------------------
// Three inks: design, engineering and product each in its own ink, and "design engineer" in two.

// Full inks at rest: vermilion, ultramarine and leaf green, lighter but as saturated at night.
// A sunk ink is neutral-400 (600 at night) with a trace of its ink's hue. "design engineer" mixes
// its two inks by hue, and a grey with no chroma loses its hue in a registered property, which
// sent the blend to grey by way of olive.
export const inkTones = tw(
  '[--ink-base:var(--color-neutral-900)] [--ink-design:oklch(0.64_0.22_35)] [--ink-engineering:oklch(0.55_0.22_262)] [--ink-product:oklch(0.62_0.19_150)] [--sink-design:oklch(0.708_0.004_35)] [--sink-engineering:oklch(0.708_0.004_262)] [--sink-product:oklch(0.708_0.004_150)] dark:[--ink-base:var(--color-neutral-100)] dark:[--ink-design:oklch(0.75_0.18_42)] dark:[--ink-engineering:oklch(0.73_0.16_258)] dark:[--ink-product:oklch(0.82_0.2_150)] dark:[--sink-design:oklch(0.439_0.004_42)] dark:[--sink-engineering:oklch(0.439_0.004_258)] dark:[--sink-product:oklch(0.439_0.004_150)]',
)
const inkWords = ['design', 'engineering', 'product'] as const
export type Ink = (typeof inkWords)[number]
export type InkWord = Ink | 'design engineer'
export const inkButton = tw(
  'relative cursor-default rounded-sm bg-clip-text text-transparent outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring',
)
export const INK_WEIGHT = axes({ wght: 600 })

function ThreeInks() {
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

  const [before, rest] = split(aboutCopy.intro, 'design, engineering, and product')
  const [between, end] = split(rest, 'design engineer')
  return (
    <div>
      <Lead className={inkTones}>
        {before}
        {word('design', 0)}, {word('engineering', 1)}, and {word('product', 2)}
        {between}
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
        {end}
      </Lead>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// "how" leans in: a synthetic oblique and a pen flick under it, as if the reader leaned closer.

const PEN = 'M1 5.2 C 9 6.4, 24 6.6, 34 5 C 37 4.4, 38.6 3.2, 39.4 1.2'
const PEN_TWICE = 'M3 7.4 C 11 8.1, 23 8.2, 33 7.2'
const leanFaces = ['Allo oblique', 'Fraunces on hover'] as const
type LeanFace = (typeof leanFaces)[number]
const LEAN_WEIGHT = 560
const frauncesItalic = {
  fontFamily: "'Fraunces', serif",
  fontStyle: 'italic',
  fontSizeAdjust: `ex-height ${ALLO_EX}`,
  fontVariationSettings: axes({ wght: 500, SOFT: 100, WONK: 1, opsz: 14 }),
} as const

function HowLeans() {
  useGoogleFonts(
    'Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,0..100,0..1;1,9..144,100..900,0..100,0..1',
  )
  const reduced = useReduced()
  const canHover = useCanHover()
  const [face, setFace] = useState<LeanFace>('Allo oblique')
  const skew = useMotionValue(0)
  const weight = useMotionValue(400)
  const transform = useTransform(skew, (value) => `skewX(${value}deg)`)
  const settings = useTransform(weight, (value) => axes({ wght: value }))
  const [flicked, setFlicked] = useState(false)
  const [twice, setTwice] = useState(false)
  const leans = useRef(0)
  const morph = useSpringTransition(spring(0.4), 'font-variation-settings')
  const drawn = flicked || reduced

  useEffect(() => {
    // With reduced motion it is leaning and underlined from the start.
    if (reduced) {
      skew.set(-9)
      weight.set(LEAN_WEIGHT)
      return
    }
    const timers = [
      window.setTimeout(() => {
        void animate(skew, -9, toMotion(swiftui.snappy))
        void animate(weight, LEAN_WEIGHT, toMotion(swiftui.snappy))
      }, LAND_AT),
      window.setTimeout(() => setFlicked(true), LAND_AT + 240),
    ]
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced, skew, weight])

  const fraunces = face === 'Fraunces on hover' && twice
  // Leans further and springs back; only the newest hover's lean gets to spring back.
  const onEnter = async () => {
    setTwice(true)
    if (reduced) return
    const lean = ++leans.current
    await animate(skew, -14, toMotion(spring(0.16)))
    if (lean === leans.current) void animate(skew, -9, toMotion(swiftui.bouncy))
  }
  const line = (path: string, shown: boolean, faint: boolean, delay: number) => (
    <path
      d={path}
      pathLength={1}
      fill="none"
      stroke="currentColor"
      strokeWidth={faint ? 1 : 1.3}
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
      strokeDasharray="1 1"
      className={cn(faint && 'opacity-60')}
      style={{
        strokeDashoffset: shown ? 0 : 1,
        opacity: faint && !shown ? 0 : undefined,
        transition: reduced
          ? 'none'
          : shown
            ? `stroke-dashoffset 350ms cubic-bezier(0.3, 0.1, 0.6, 1) ${delay}ms, opacity 150ms`
            : 'opacity 250ms ease, stroke-dashoffset 0s 250ms',
      }}
    />
  )

  const [before, rest] = split(aboutCopy.taste, 'how to make')
  const after = ` to make${rest}`
  return (
    <div>
      <Para>
        {before}
        <span
          className="relative mr-[0.05em] inline-grid justify-items-center text-neutral-900 dark:text-neutral-100 [&>*]:[grid-area:1/1]"
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') void onEnter()
          }}
          onPointerLeave={() => setTwice(false)}
        >
          {/* The word's box is its widest state's, set once, so gaining weight as it leans (or
              turning into Fraunces, when that chip is on) never moves the words after it. */}
          <span
            aria-hidden="true"
            className="invisible"
            style={{ fontVariationSettings: axes({ wght: LEAN_WEIGHT }) }}
          >
            how
          </span>
          {face === 'Fraunces on hover' && (
            <span
              aria-hidden="true"
              className="invisible h-0 whitespace-nowrap"
              style={{ ...frauncesItalic, paddingInline: '0.04em' }}
            >
              how
            </span>
          )}
          <span className="absolute inset-0 flex justify-center whitespace-nowrap">
            <motion.span
              className="inline-block [transform-origin:50%_72%]"
              style={
                fraunces
                  ? { ...frauncesItalic, transition: morph }
                  : { transform, fontVariationSettings: settings }
              }
            >
              how
            </motion.span>
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 40 9"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-[0.02em] -left-[0.08em] h-[0.5em] w-[calc(100%+0.2em)] overflow-visible text-neutral-400 dark:text-neutral-500"
          >
            {line(PEN, drawn, false, 0)}
            {line(PEN_TWICE, twice, true, 60)}
          </svg>
        </span>
        {after}
      </Para>
      <ChoiceChips label="Hover" options={leanFaces} value={face} onChange={setFace} />
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'type-letterpress',
    name: 'A lasting impression, pressed in',
    lens: 'Type play',
    note: '“lasting impression” has no ink of its own: the letters are a touch darker than the page, with a light inner edge along the top of every stroke and a dark one along the bottom, so they read as pressed paper. Just after load they start as ink and the plate comes down once. Hover deepens the edges; click (or Enter) stamps it again. The Lighting chip swaps the edges, dark above and light below, to compare; Face tries Young Serif.',
    changed:
      'The impression is now built from inner shadows as you described: a fill barely darker than the page, the top inner edge light and the bottom one dark, with a chip for the reverse. The sun dial and the Words chip are gone.',
    credits: 'Young Serif by Bastien Sozeau (OFL), via Google Fonts.',
    Demo: Letterpress,
  },
  {
    id: 'type-glow-impression',
    name: 'Glow-in-the-dark impression',
    lens: 'Colour & material',
    note: '“lasting impression” is printed in phosphorescent ink, and the words are their own charge bar. In light mode green fills them from the left, quickly at first and then a trickle; in dark mode the filled part glows, breathing slowly, and runs down from the right as the glow is spent. A handwritten note in the margin says which way it goes. In light mode, hover (or tap, or focus and press Enter) to cup a pocket of dark around the words and see the glow; in dark mode a hover flares it. The chips skip the wait.',
    changed:
      'The hint moved out of the lines into the margin, in the wand hint’s hand, with your two wordings. The charge readout is gone: the words fill like a bar growing to the right, fastest at first, and they arrive part charged so there is a glow at once.',
    Demo: GlowImpression,
  },
  {
    id: 'type-three-inks',
    name: 'Three inks: design, engineering, product',
    lens: 'Colour & material',
    note: 'Each discipline is set in its own full ink, semibold: vermilion, ultramarine and leaf green, wiped in one after another just after load. “design engineer” is printed in the first two, and the place where they meet sways slowly between the two words. Hover a word (or tap or focus it) to underline it and sink the others to grey; “design engineer” keeps both of its inks.',
    changed:
      'The inks are at full strength at rest in both themes, no longer mixed most of the way to the text colour, and set semibold. The blend in “design engineer” now drifts slowly on its own.',
    Demo: ThreeInks,
  },
  {
    id: 'type-how-leans',
    name: '“how” leans in',
    lens: 'Motion',
    note: 'Just after load “how” leans into a synthetic oblique at Allo 560 and a pen flick draws under it. Hover to lean it further, which springs back, and underline it a second time. The chip morphs it into soft, wonky Fraunces Italic on hover instead.',
    changed:
      'Looks the same. The word’s width is now reserved, so gaining weight as it leans (or turning into Fraunces) no longer nudges the words after it.',
    credits: 'Fraunces by Undercase Type (OFL), via Google Fonts.',
    Demo: HowLeans,
  },
]
