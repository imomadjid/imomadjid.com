import { play } from 'cuelume'
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
} from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { Spring } from '#/lib/flight-springs'
import { glassSurface } from '#/lib/glass'
import { swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, aboutCopy, labAsset, useFontFace, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import {
  ALLO_EX,
  Chip,
  ChipRow,
  ChoiceChips,
  LAND_AT,
  Letters,
  axes,
  lettersOf,
  useCanHover,
  useSessionValue,
  useSpringTransition,
} from '../type/shared'

const leadBefore = (phrase: string) => aboutCopy.intro.slice(0, aboutCopy.intro.indexOf(phrase))
const leadAfter = (phrase: string) =>
  aboutCopy.intro.slice(aboutCopy.intro.indexOf(phrase) + phrase.length)
const tasteBefore = (phrase: string) => aboutCopy.taste.slice(0, aboutCopy.taste.indexOf(phrase))
const tasteAfter = (phrase: string) =>
  aboutCopy.taste.slice(aboutCopy.taste.indexOf(phrase) + phrase.length)

// ---------------------------------------------------------------------------------------------
// Play-dough: letters near the pointer swell heavier, as a thumb pressed into dough.

const DOUGH_WEIGHT = 350
const DOUGH_SIGMA = 28
const DOUGH_REACH = 60
// The falloff at the reach, taken off so a letter's swell meets zero there rather than jumping.
const DOUGH_FLOOR = Math.exp(-(DOUGH_REACH * DOUGH_REACH) / (2 * DOUGH_SIGMA * DOUGH_SIGMA))
const doughFalloff = (distance: number) =>
  Math.max(
    0,
    (Math.exp(-(distance * distance) / (2 * DOUGH_SIGMA * DOUGH_SIGMA)) - DOUGH_FLOOR) /
      (1 - DOUGH_FLOOR),
  )
const doughPress = springOf(swiftui.snappy)
const doughRelease = springOf(swiftui.smooth)
const SWEEP_MS = 600

const doughTones = {
  para: tw(
    '[--dough-full:var(--color-neutral-900)] [--dough-rest:var(--color-neutral-600)] dark:[--dough-full:var(--color-neutral-100)] dark:[--dough-rest:var(--color-neutral-400)]',
  ),
  lead: tw(
    '[--dough-full:var(--color-neutral-950)] [--dough-rest:var(--color-neutral-900)] dark:[--dough-full:var(--color-white)] dark:[--dough-rest:var(--color-neutral-100)]',
  ),
}

type Point = { x: number; y: number }

/**
 * The dough's springs, run outside React: one value a letter, 0 at rest to 1 fully pressed,
 * stepped each frame toward what the pointer (or the entrance's invisible one) asks of it, and
 * painted straight into the letters' styles. It runs only while something moves.
 */
function createDough(count: number) {
  const letters: (HTMLSpanElement | null)[] = []
  const state = {
    values: Array.from({ length: count }, () => 0),
    velocities: Array.from({ length: count }, () => 0),
  }
  let centres: Point[] = []
  let pointer: Point | null = null
  let sweep: { from: number; start: number } | null = null
  let frame = 0
  let last = 0

  const measure = () => {
    centres = letters.map((el) => {
      const box = el?.getBoundingClientRect()
      return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 }
    })
  }

  const paint = () => {
    for (const [index, el] of letters.entries()) {
      if (!el) continue
      const amount = state.values[index] ?? 0
      if (amount < 0.002) {
        el.style.fontVariationSettings = ''
        el.style.letterSpacing = ''
        el.style.color = ''
        continue
      }
      const weight = 400 + DOUGH_WEIGHT * amount
      // Lower optical sizes have sturdier stems and a looser fit: the dough spreads.
      el.style.fontVariationSettings = axes({ wght: weight, opsz: 16 - 5 * amount })
      el.style.letterSpacing = `${(-0.01 * (weight - 400)) / 100}em`
      el.style.color = `color-mix(in oklch, var(--dough-rest), var(--dough-full) ${Math.round(amount * 100)}%)`
    }
  }

  function tick(now: number) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    const first = centres[0]
    const final = centres.at(-1)
    const step =
      first && final && centres.length > 1
        ? Math.min(Math.max(Math.abs(final.x - first.x) / (centres.length - 1), 6), 10)
        : 8
    let sweeping = false
    const targets = state.values.map((_, index) => {
      let target = 0
      const centre = centres[index]
      if (pointer && centre)
        target = doughFalloff(Math.hypot(pointer.x - centre.x, pointer.y - centre.y))
      if (sweep) {
        const progress = (now - sweep.start) / SWEEP_MS
        if (progress < 1) {
          sweeping = true
          // An invisible pointer passing along the letters in reading order, so it follows a
          // phrase that wraps; a little lighter than a real one, a breath.
          const at = sweep.from - 3 + (count + 6 - sweep.from) * progress
          target = Math.max(target, 0.8 * doughFalloff((index - at) * step))
        }
      }
      return target
    })
    if (!sweeping) sweep = null
    const spring: Spring = pointer ? doughPress : doughRelease
    const settled = stepSprings(
      state,
      targets,
      targets.map(() => spring),
      targets.map(() => 0.002),
      dt,
    )
    paint()
    if (settled && !pointer && !sweep) {
      frame = 0
      last = 0
      return
    }
    frame = requestAnimationFrame(tick)
  }

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  return {
    letters,
    measure,
    point(next: Point | null) {
      if (next && !pointer) measure()
      pointer = next
      wake()
    },
    sweepFrom(from: number) {
      measure()
      sweep = { from, start: performance.now() }
      wake()
    },
    nearest(x: number, y: number) {
      let best = 0
      let bestDistance = Infinity
      for (const [index, centre] of centres.entries()) {
        const distance = Math.hypot(centre.x - x, centre.y - y)
        if (distance < bestDistance) {
          best = index
          bestDistance = distance
        }
      }
      return best
    },
    pointing: () => pointer !== null,
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      last = 0
    },
  }
}

function Dough({ text, tone }: { text: string; tone: keyof typeof doughTones }) {
  const reduced = useReducedMotion()
  const [dough] = useState(() => createDough(lettersOf(text).length))
  const down = useRef<{ x: number; y: number; at: number } | null>(null)

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => dough.sweepFrom(0), LAND_AT)
    const onScroll = () => {
      if (dough.pointing()) dough.measure()
    }
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll, { capture: true })
      dough.stop()
    }
  }, [dough, reduced])

  if (reduced) return <span>{text}</span>

  const onPointerDown = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.pointerType === 'mouse') return
    event.currentTarget.setPointerCapture(event.pointerId)
    down.current = { x: event.clientX, y: event.clientY, at: performance.now() }
    dough.point({ x: event.clientX, y: event.clientY })
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== 'mouse' && !down.current) return
    dough.point({ x: event.clientX, y: event.clientY })
  }
  const onPointerEnd = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const start = down.current
    down.current = null
    dough.point(null)
    // A tap replays the breath from the letter it landed on.
    if (
      event.type === 'pointerup' &&
      event.pointerType !== 'mouse' &&
      start &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8 &&
      performance.now() - start.at < 350
    )
      dough.sweepFrom(dough.nearest(event.clientX, event.clientY))
  }

  return (
    <span
      className={cn('touch-none', doughTones[tone])}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onPointerEnd(event)
      }}
    >
      <Letters
        text={text}
        align="center"
        letter={(char, index) => (
          <span
            key={index}
            ref={(el) => {
              dough.letters[index] = el
            }}
          >
            {char}
          </span>
        )}
      />
    </span>
  )
}

const doughPhrases = ['playing around with this site', 'design engineer'] as const
type DoughPhrase = (typeof doughPhrases)[number]

function PlayDough() {
  const [phrase, setPhrase] = useState<DoughPhrase>('playing around with this site')
  return (
    <div>
      <div className="space-y-8">
        <Lead>
          {phrase === 'design engineer' ? (
            <>
              {leadBefore('design engineer.')}
              <Dough key="lead" text="design engineer" tone="lead" />
              {leadAfter('design engineer')}
            </>
          ) : (
            aboutCopy.intro
          )}
        </Lead>
        <Para>
          {phrase === 'playing around with this site' ? (
            <>
              {tasteBefore(phrase)}
              <Dough key="taste" text={phrase} tone="para" />
              {tasteAfter(phrase)}
            </>
          ) : (
            aboutCopy.taste
          )}
        </Para>
      </div>
      <ChoiceChips label="Phrase" options={doughPhrases} value={phrase} onChange={setPhrase} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Hearts in the dots: Geist Serif's ELSH axis turns its dots round, square, triangle or heart.

const geistSerif = { weight: '400', display: 'swap' } satisfies FontFaceDescriptors
// The i's dot sits above the x-height: from the top of Geist Serif's content area (ascent 1005,
// descent 295) to 560 units up is 34% of it, where the rose stops and the ink starts.
const DOT_CUT = '34%'
const heartTones = tw(
  '[--heart-ink:var(--color-neutral-900)] [--heart-rose:color-mix(in_oklch,var(--color-neutral-900)_35%,oklch(0.62_0.19_12))] dark:[--heart-ink:var(--color-neutral-100)] dark:[--heart-rose:color-mix(in_oklch,var(--color-neutral-100)_35%,oklch(0.7_0.16_12))]',
)
const wink = [25, 50]

function DottedWord({ rose }: { rose: boolean }) {
  return (
    <>
      {'design engineer.'.split(/(i)/).map((part, index) =>
        part === 'i' ? (
          <span
            // The split alternates text and i's, so each i keeps its place.
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            className={cn(rose && 'bg-clip-text text-transparent')}
            style={
              rose
                ? {
                    backgroundImage: `linear-gradient(to bottom, var(--heart-rose) 0 ${DOT_CUT}, var(--heart-ink) ${DOT_CUT})`,
                  }
                : undefined
            }
          >
            i
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

function GeistHearts() {
  useFontFace('Geist Serif', labAsset('fonts/geist-serif-vf.woff2'), geistSerif)
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [rose, setRose] = useState(true)
  const [pinnedRaw, setPinned] = useSessionValue('hearts-pinned', '0')
  const pinned = pinnedRaw === '1'
  const [near, setNear] = useState(false)
  const [winking, setWinking] = useState<number | null>(null)
  const pop = useSpringTransition(swiftui.bouncy, 'font-variation-settings')
  const settle = useSpringTransition(swiftui.smooth, 'font-variation-settings')

  useEffect(() => {
    if (reduced) return
    // Round (at rest), square, triangle, and round again: one beat each.
    const timers = [...wink.map((value) => value), null].map((value, index) =>
      window.setTimeout(() => setWinking(value), 1100 + index * 150),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced])

  const hearts = near || pinned
  const elsh = winking ?? (hearts ? 100 : 0)

  const word = reduced ? (
    <span className="inline-grid [&>*]:[grid-area:1/1]">
      <span
        className="transition-opacity duration-300"
        style={{ fontVariationSettings: axes({ ELSH: 0 }), opacity: hearts ? 0 : 1 }}
      >
        <DottedWord rose={rose} />
      </span>
      <span
        aria-hidden="true"
        className="transition-opacity duration-300"
        style={{ fontVariationSettings: axes({ ELSH: 100 }), opacity: hearts ? 1 : 0 }}
      >
        <DottedWord rose={rose} />
      </span>
    </span>
  ) : (
    <DottedWord rose={rose} />
  )

  return (
    <div>
      <Lead>
        {leadBefore('design engineer.')}
        <button
          type="button"
          aria-pressed={pinned}
          aria-label="design engineer. Hearts in the dots"
          className={cn(
            heartTones,
            'cursor-pointer rounded-sm text-[var(--heart-ink)] outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring',
          )}
          style={{
            fontFamily: "'Geist Serif', serif",
            fontSizeAdjust: `ex-height ${ALLO_EX}`,
            fontVariationSettings: reduced ? undefined : axes({ ELSH: elsh }),
            transition: reduced
              ? undefined
              : winking === null
                ? elsh === 100
                  ? pop
                  : settle
                : 'none',
          }}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setNear(true)
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setNear(false)
          }}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) setNear(true)
          }}
          onBlur={() => setNear(false)}
          onClick={() => {
            setPinned(pinned ? '0' : '1')
            play('toggle', { direction: pinned ? 'back' : 'forward' })
          }}
        >
          <span aria-hidden="true">{word}</span>
        </button>
      </Lead>
      <ChipRow label="Dots">
        <Chip pressed={rose} onClick={() => setRose(true)}>
          rose hearts
        </Chip>
        <Chip pressed={!rose} onClick={() => setRose(false)}>
          ink hearts
        </Chip>
        <Chip pressed={pinned} onClick={() => setPinned(pinned ? '0' : '1')}>
          pinned
        </Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Three personalities, one family: Recursive's axes turn each discipline into what it means.

type Personality = 'casual' | 'mono' | 'semi'
const linear = { wght: 420, slnt: 0, CASL: 0, CRSV: 0.5, MONO: 0 }
const personalities = {
  casual: {
    rest: { wght: 420, slnt: -9, CASL: 1, CRSV: 1, MONO: 0 },
    extreme: { wght: 440, slnt: -15, CASL: 1, CRSV: 1, MONO: 0 },
    tracking: '0em',
    tint: 'oklch(0.7 0.12 75)',
  },
  mono: {
    rest: { wght: 500, slnt: 0, CASL: 0, CRSV: 0, MONO: 1 },
    extreme: { wght: 700, slnt: 0, CASL: 0, CRSV: 0, MONO: 1 },
    tracking: '-0.01em',
    tint: 'oklch(0.6 0.1 250)',
  },
  semi: {
    rest: { wght: 600, slnt: 0, CASL: 0.5, CRSV: 0.5, MONO: 0 },
    extreme: { wght: 700, slnt: 0, CASL: 1, CRSV: 0.5, MONO: 0 },
    tracking: '0em',
    tint: 'oklch(0.65 0.08 150)',
  },
} satisfies Record<
  Personality,
  { rest: typeof linear; extreme: typeof linear; tracking: string; tint: string }
>
const order: Personality[] = ['casual', 'mono', 'semi']
const trioWords = ['design', 'engineering', 'product'] as const
const morph = tw(
  'transition-[font-variation-settings,color,letter-spacing] duration-600 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
)
const commaClass = tw(
  'relative cursor-pointer rounded-sm text-inherit outline-offset-1 focus-visible:outline-2 focus-visible:outline-focus-ring',
)

function RecursiveTrio() {
  useGoogleFonts('Recursive:slnt,wght,CASL,CRSV,MONO@-15..0,300..1000,0..1,0..1,0..1')
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [turn, setTurn] = useState(0)
  const [morphed, setMorphed] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)

  useEffect(() => {
    if (reduced) return
    const timers = trioWords.map((_, index) =>
      window.setTimeout(() => setMorphed(index + 1), LAND_AT + index * 120),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced])

  const rotate = (direction: 1 | -1) => {
    setTurn((value) => (value + direction + 3) % 3)
    play('select', { direction: direction > 0 ? 'forward' : 'back' })
  }

  const wordStyle = (index: number) => {
    const personality = personalities[order[(index + turn) % 3] ?? 'casual']
    const on = reduced || index < morphed
    const state =
      hovered === null
        ? on
          ? personality.rest
          : linear
        : hovered === index
          ? personality.extreme
          : linear
    const tinted = hovered === null ? on : hovered === index
    return {
      fontFamily: "'Recursive', sans-serif",
      fontSizeAdjust: `ex-height ${ALLO_EX}`,
      fontVariationSettings: axes(state),
      letterSpacing: state.MONO > 0.5 ? personality.tracking : '0em',
      color: tinted
        ? `color-mix(in oklch, var(--trio-base) var(--trio-share), ${personality.tint})`
        : 'var(--trio-base)',
    }
  }

  const word = (index: number) => (
    <span
      className={morph}
      style={wordStyle(index)}
      onPointerEnter={(event) => {
        if (canHover && event.pointerType === 'mouse') setHovered(index)
      }}
      onPointerLeave={() => setHovered(null)}
    >
      {trioWords[index]}
    </span>
  )
  const comma = (direction: 1 | -1) => (
    <button
      type="button"
      aria-label={direction > 0 ? 'Pass the personalities on' : 'Pass the personalities back'}
      className={commaClass}
      onClick={() => rotate(direction)}
    >
      ,
      <span
        aria-hidden="true"
        className="absolute -inset-x-1.5 -inset-y-0.5 rounded-full transition-colors hover:bg-neutral-500/12"
      />
    </button>
  )

  return (
    <div>
      <Lead className="[--trio-base:var(--color-neutral-900)] [--trio-share:75%] dark:[--trio-base:var(--color-neutral-100)] dark:[--trio-share:70%]">
        {leadBefore('design, engineering')}
        {word(0)}
        {comma(-1)} {word(1)}
        {comma(1)} and {word(2)}
        {leadAfter('design, engineering, and product')}
      </Lead>
      <ChipRow label="Commas">
        <Chip onClick={() => rotate(1)}>pass them on</Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Figma selection on "how": a font picker in the sentence.

type Face = {
  name: string
  family: string
  style: string
  /** Its weight, and its bold one if it has one. */
  weights: [number, number?]
  values?: Record<string, number>
}
const faces: Face[] = [
  {
    name: 'Averia Serif Libre Italic',
    family: "'Averia Serif Libre'",
    style: 'italic',
    weights: [400, 700],
  },
  {
    name: 'Fraunces Italic',
    family: "'Fraunces'",
    style: 'italic',
    weights: [400, 700],
    values: { SOFT: 100, WONK: 1 },
  },
  {
    name: 'Instrument Serif Italic',
    family: "'Instrument Serif'",
    style: 'italic',
    weights: [400],
  },
  { name: 'Avara Bold Italic', family: "'Avara'", style: 'italic', weights: [700] },
  { name: 'Corben', family: "'Corben'", style: 'normal', weights: [400, 700] },
  { name: 'Katagami Serif', family: "'Katagami Serif'", style: 'normal', weights: [400, 700] },
  { name: 'kaeru kaeru', family: "'kaeru kaeru'", style: 'normal', weights: [400] },
  { name: 'Allo, the original', family: "'Allo'", style: 'oblique 10deg', weights: [400, 700] },
]
const avara = { weight: '700', style: 'italic', display: 'swap' } satisfies FontFaceDescriptors
const katagami = { weight: '100 900', display: 'swap' } satisfies FontFaceDescriptors
const plainFace = { display: 'swap' } satisfies FontFaceDescriptors

const selectionTones = tw('[--select:oklch(0.62_0.19_255)] dark:[--select:oklch(0.72_0.17_255)]')
const toolButton = tw(
  'grid h-6 min-w-6 place-items-center rounded-full px-1 text-neutral-600 transition-colors hover:bg-neutral-500/12 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-35 aria-pressed:bg-neutral-500/15 aria-pressed:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-50 dark:aria-pressed:text-white',
)

function FaceWord({ face, bold, roll }: { face: Face; bold: boolean; roll: 1 | -1 }) {
  const reduced = useReducedMotion()
  const weight = bold ? (face.weights[1] ?? face.weights[0]) : face.weights[0]
  // The face rolling out lies over the one rolling in, which alone sets the box and baseline.
  const present = useIsPresent()
  return (
    <span className={cn('inline-block whitespace-nowrap', !present && 'absolute top-0 left-0')}>
      {'how'.split('').map((char, index) => (
        <motion.span
          key={char + String(index)}
          className="inline-block leading-none"
          style={{
            fontFamily: face.family,
            fontStyle: face.style,
            fontWeight: weight,
            fontSizeAdjust: `ex-height ${ALLO_EX}`,
            fontVariationSettings: face.values ? axes(face.values) : undefined,
          }}
          initial={reduced ? { opacity: 0 } : { y: `${0.7 * roll}em`, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: `${-0.7 * roll}em`, opacity: 0 }}
          transition={{ ...toMotion(swiftui.snappy), delay: reduced ? 0 : index * 0.035 }}
        >
          {char}
        </motion.span>
      ))}
    </span>
  )
}

function FigmaHow() {
  useGoogleFonts(
    'Averia Serif Libre:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700',
    'Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,0..100,0..1;1,9..144,100..900,0..100,0..1',
    'Instrument Serif:ital@0;1',
    'Corben:wght@400;700',
  )
  useFontFace('Avara', labAsset('fonts/avara-bold-italic.woff2'), avara)
  useFontFace('Katagami Serif', labAsset('fonts/katagami-serif.woff2'), katagami)
  useFontFace('kaeru kaeru', labAsset('fonts/kaerukaeru-regular.woff2'), plainFace)
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), plainFace)
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [nudge, setNudge] = useState(false)
  const [faceRaw, setFace] = useSessionValue('figma-face', '0')
  const [boldRaw, setBold] = useSessionValue('figma-bold', '0')
  const faceIndex = Math.min(Math.max(Number(faceRaw) || 0, 0), faces.length - 1)
  const face = faces[faceIndex] ?? faces[0]
  const bold = boldRaw === '1' && face.weights[1] !== undefined
  const [roll, setRoll] = useState<1 | -1>(1)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const shown = hovered || focused

  // The selection box springs to each face's width, so the sentence reflows smoothly.
  const width = useMotionValue<number | 'auto'>('auto')
  const measureRef = useRef<HTMLSpanElement>(null)
  const sized = useRef(false)
  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) return
    const observer = new ResizeObserver(() => {
      const next = el.offsetWidth
      if (!sized.current || reduced) {
        width.set(next)
        sized.current = true
        return
      }
      void animate(width, next, toMotion(swiftui.snappy))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [reduced, width])

  const step = (direction: 1 | -1) => {
    setRoll(direction)
    setFace(String((faceIndex + direction + faces.length) % faces.length))
    play('select', { direction: direction > 0 ? 'forward' : 'back' })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      step(event.key === 'ArrowRight' ? 1 : -1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      step(1)
    }
  }
  const weight = bold ? (face.weights[1] ?? face.weights[0]) : face.weights[0]
  const chrome = cn(
    'pointer-events-none transition-[opacity,scale] motion-reduce:transition-opacity',
    shown ? 'opacity-100' : 'scale-96 opacity-0',
  )
  const chromeTiming = useSpringTransition(swiftui.smooth, 'opacity', 'scale')

  return (
    <div>
      <Para>
        {tasteBefore('how to make')}
        <span
          className={cn('group/how relative inline-block', selectionTones)}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setHovered(true)
          }}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
          }}
        >
          <button
            type="button"
            aria-label={`how, set in ${face.name}. Click or press the arrow keys for another typeface`}
            className="cursor-pointer outline-none"
            onClick={() => step(1)}
            onKeyDown={onKeyDown}
          >
            <motion.span
              aria-hidden="true"
              className="relative inline-block text-neutral-900 dark:text-neutral-100"
              style={{ width }}
            >
              {/* Measures the face's natural width; the box springs to it. */}
              <span
                ref={measureRef}
                className="invisible absolute top-0 left-0 inline-block whitespace-nowrap"
                style={{
                  fontFamily: face.family,
                  fontStyle: face.style,
                  fontWeight: weight,
                  fontSizeAdjust: `ex-height ${ALLO_EX}`,
                  fontVariationSettings: face.values ? axes(face.values) : undefined,
                }}
              >
                how
              </span>
              <AnimatePresence initial={false}>
                <FaceWord key={`${face.name}-${weight}`} face={face} bold={bold} roll={roll} />
              </AnimatePresence>
              {/* Figma's selection: a hairline box, square handles, and the face's name. */}
              <span
                className={cn('absolute -inset-x-[3px] top-[0.28em] bottom-[0.22em]', chrome)}
                style={{ transition: chromeTiming, transitionDelay: shown ? '80ms' : '0ms' }}
              >
                <span className="absolute inset-0 border border-[var(--select)]" />
                {(
                  [
                    '-top-[2.5px] -left-[2.5px]',
                    '-top-[2.5px] -right-[2.5px]',
                    '-bottom-[2.5px] -left-[2.5px]',
                    '-right-[2.5px] -bottom-[2.5px]',
                  ] as const
                ).map((corner) => (
                  <span
                    key={corner}
                    className={cn(
                      'absolute size-[6px] border border-[var(--select)] bg-white',
                      corner,
                    )}
                  />
                ))}
                <span
                  className="absolute bottom-full -left-px mb-[3px] rounded-[2px] bg-[var(--select)] px-1 py-px text-[11px] leading-[13px] whitespace-nowrap text-white"
                  style={{ fontFamily: "'Departure Mono', monospace" }}
                >
                  {face.name}
                </span>
              </span>
            </motion.span>
          </button>
          {nudge && (
            <span className="text-neutral-400 dark:text-neutral-500"> (go on, pick one)</span>
          )}
          {/* A glass toolbar under the selection: step the face, or make it bold. */}
          <span
            className={cn(
              'absolute top-full left-1/2 z-10 [transform-origin:50%_0%] -translate-x-1/2 pt-0.5',
              chrome,
              shown && 'pointer-events-auto',
            )}
            style={{ transition: chromeTiming, transitionDelay: shown ? '80ms' : '0ms' }}
          >
            <span className="group relative isolate flex h-7 items-center gap-0.5 rounded-full px-0.5 text-xs leading-none whitespace-nowrap">
              {/* The lab has no wall light to refract, so the glass frosts what it covers. */}
              <span
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-[inherit] bg-white/95 backdrop-blur-md dark:bg-neutral-800/95"
              />
              <span
                aria-hidden="true"
                className={cn('absolute -z-10 rounded-[inherit]', glassSurface.rest)}
              />
              <button
                type="button"
                aria-label="Previous typeface"
                tabIndex={shown ? 0 : -1}
                className={toolButton}
                onClick={() => step(-1)}
              >
                ‹
              </button>
              <span className="min-w-[10.5rem] px-1 text-center text-neutral-800 dark:text-neutral-100">
                {face.name}
              </span>
              <button
                type="button"
                aria-label="Next typeface"
                tabIndex={shown ? 0 : -1}
                className={toolButton}
                onClick={() => step(1)}
              >
                ›
              </button>
              <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-neutral-500/25" />
              <button
                type="button"
                aria-label="Bold"
                aria-pressed={bold}
                tabIndex={shown ? 0 : -1}
                disabled={face.weights[1] === undefined}
                className={cn(toolButton, 'font-bold')}
                onClick={() => {
                  setBold(bold ? '0' : '1')
                  play('toggle', { direction: bold ? 'back' : 'forward', emphasis: 'subtle' })
                }}
              >
                B
              </button>
            </span>
          </span>
        </span>
        {tasteAfter('how')}
      </Para>
      <ChipRow label="Copy">
        <Chip pressed={!nudge} onClick={() => setNudge(false)}>
          as is
        </Chip>
        <Chip pressed={nudge} onClick={() => setNudge(true)}>
          go on, pick one
        </Chip>
        <Chip onClick={() => setFace('0')}>reset face</Chip>
      </ChipRow>
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'type-play-dough',
    name: 'Play-dough weight under the pointer',
    lens: 'Type play',
    note: 'Move the pointer slowly through “playing around with this site”: the letters nearest it swell toward Allo 750 and darken, like a thumb pressed into dough, and the line never reflows. On touch, press and slide; tap to replay the sweep from where you tapped. The chip moves it to “design engineer” in the lead.',
    Demo: PlayDough,
  },
  {
    id: 'type-geist-hearts',
    name: 'Hearts in the dots',
    lens: 'Type play',
    note: '“design engineer.” is set in Geist Serif. Just after load its dots wink round, square, triangle, round. Hover or focus it and the i dots and the full stop pop into hearts (its ELSH axis on a bouncy spring); click to pin them for the session. Chips switch rose or ink hearts.',
    credits: 'Geist Serif by Vercel (SIL OFL 1.1).',
    Demo: GeistHearts,
  },
  {
    id: 'type-recursive-trio',
    name: 'Three personalities, one family',
    lens: 'Type play',
    note: 'design, engineering and product start as plain Recursive Sans and morph into a brushy casual, a strict mono and a semi-casual, each with a muted tint. Hover one to push it to the extreme while the others go plain; click a comma to pass the personalities along.',
    credits: 'Recursive by Arrow Type (SIL OFL 1.1), via Google Fonts.',
    Demo: RecursiveTrio,
  },
  {
    id: 'type-figma-how',
    name: 'Figma selection on “how” (font picker)',
    lens: 'Type play',
    note: 'Hover or tab to “how”: Figma’s selection box, handles and a name tab appear, with a glass toolbar above. Click the word, the ‹ › buttons or the arrow keys to roll through eight faces (Averia, Fraunces, Instrument Serif, Avara, Corben, Katagami, kaeru kaeru, Allo); B toggles bold where the face has it. The pick is kept for the session.',
    credits:
      'Averia Serif Libre, Fraunces, Instrument Serif, Corben via Google Fonts (OFL); Avara (Velvetyne, OFL); Katagami by Kevin Liu (OFL); kaeru kaeru (OFL); Departure Mono (OFL).',
    Demo: FigmaHow,
  },
]
