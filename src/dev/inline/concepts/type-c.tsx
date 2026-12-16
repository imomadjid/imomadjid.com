import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, aboutCopy, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import { GlowImpression } from '../type/glow'
import { Letterpress } from '../type/press'
import { useReduced } from '../type/round2'
import {
  ALLO_EX,
  ChoiceChips,
  LAND_AT,
  axes,
  useCanHover,
  useSpringTransition,
} from '../type/shared'

const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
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
    note: '“lasting impression” is debossed: a hollow in the page with no ink of its own, lit from above and a little to the left. The bed of each letter is the page’s tone, a little dimmer; the upper wall throws a shadow down onto it, crisp at the edge and fading; and the lower rim catches the light as a hairline just outside the letter. Just after load the words start as ink and the plate comes down once. Hover presses a touch deeper; click (or Enter) stamps it again. Impression: blind is the default, deep is pressed harder, with a longer shadow and a darker bed, and inked is letterpress proper, with ink in the hollow. Face tries Young Serif.',
    changed:
      'Rebuilt from photos of debossed paper: round 2 was lit backwards, the way raised type is, so now the top inner wall is in shadow, the shadow fades down across the bed, and the lit rim sits just outside the letter. The Lighting chip gives way to three impressions to pick from: blind (the default), deep and inked.',
    credits: 'Young Serif by Bastien Sozeau (OFL), via Google Fonts.',
    Demo: Letterpress,
  },
  {
    id: 'type-glow-impression',
    name: 'Glow-in-the-dark impression',
    lens: 'Colour & material',
    note: '“lasting impression” is printed in phosphorescent ink. In light mode the words are their own charge bar: green fills them from the left, quickly at first and then a trickle. In dark mode there is no bar: the whole phrase glows, breathing slowly, and as the charge is spent only its brightness falls, down to a faint glow that stays. A handwritten note in the margin says which way it goes. Hover the phrase and the site’s glass tooltip (the wand’s) trails the pointer: “Try switching to dark mode”, and a click switches the theme; in dark mode it reads “Recharge in light mode” and a click goes back. With the keyboard, or a tap on a touch screen, the tooltip sits above the phrase, and on touch the first tap shows it and the second switches. In dark mode a hover also flares the glow. The chips skip the wait.',
    changed:
      'In dark mode the charge no longer runs down as a bar: the whole phrase glows and only its brightness falls, and the bar is light mode’s alone. The dark pocket on hover is gone; hovering shows the site’s glass tooltip, “Try switching to dark mode”, and pressing the phrase switches the theme.',
    Demo: GlowImpression,
  },
  {
    id: 'type-how-leans',
    name: '“how” leans in',
    lens: 'Motion',
    note: 'Just after load “how” leans into a synthetic oblique at Allo 560 and a pen flick draws under it. Hover to lean it further, which springs back, and underline it a second time. The chip morphs it into soft, wonky Fraunces Italic on hover instead.',
    credits: 'Fraunces by Undercase Type (OFL), via Google Fonts.',
    Demo: HowLeans,
  },
]
