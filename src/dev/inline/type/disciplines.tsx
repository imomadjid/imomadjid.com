import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { spring, swiftui } from '#/lib/transition'
import type { TransitionConfig } from '#/lib/transition'

import { Lead, aboutCopy, useGoogleFonts } from '../kit'
import { useCalm } from '../work/live'
import { ALLO_EX, ChoiceChips, LAND_AT, axes, useCanHover } from './shared'

import './type-a.css'

// Design, engineering and product set apart, four quiet ways, and "design engineer" landing as
// what they add up to. Every variation keeps the text's own colour for the three words and spends
// one accent on the conclusion (or on the marks and rules that lead to it). Nothing moves by
// itself: what an entrance or a hover changes is colour, a transform or a clip, never a width.

const variations = ['Serif + mono', 'One family', 'Marks', 'Underlines'] as const
type Variation = (typeof variations)[number]

const words = ['design', 'engineering', 'product'] as const
/** The halves of the conclusion, and which discipline each one is. */
const halves = ['design', 'engineer'] as const
const list = 'design, engineering, and product'
const conclusion = 'design engineer'
const listAt = aboutCopy.intro.indexOf(list)
const conclusionAt = aboutCopy.intro.lastIndexOf(conclusion)
const before = aboutCopy.intro.slice(0, listAt)
const between = aboutCopy.intro.slice(listAt + list.length, conclusionAt)
const after = aboutCopy.intro.slice(conclusionAt + conclusion.length)

const accent = 'var(--disc-accent)'
/** A spring from DESIGN.md as a CSS transition of `property`. */
const sprung = (config: TransitionConfig, property: string) => {
  const { duration, easing } = cssSpring(config)
  return `${property} ${duration}s ${easing}`
}
const turn = sprung(swiftui.smooth, 'font-variation-settings')
const pop = sprung(swiftui.bouncy, 'scale')
const drawn = sprung(spring(0.7), 'clip-path')
const fit = `ex-height ${ALLO_EX}`
// Newsreader's italic at a weight that holds its own beside Allo, and Geist Mono a touch tighter,
// since a mono is wide beside a proportional face. Both have their lowercase matched to Allo's,
// and a line height of 1: another face's ascent and descent would otherwise push its line taller
// than the lines around it.
const serifItalic: CSSProperties = {
  fontFamily: "'Newsreader', Georgia, serif",
  fontStyle: 'italic',
  fontWeight: 470,
  fontSizeAdjust: fit,
  lineHeight: 1,
}
const geistMono: CSSProperties = {
  fontFamily: "'Geist Mono', ui-monospace, monospace",
  fontWeight: 470,
  fontSizeAdjust: fit,
  letterSpacing: '-0.02em',
  lineHeight: 1,
}

// Recursive's cuts: a brush-like casual italic, a strict mono and a plain bold sans.
type Cut = { wght: number; slnt: number; CASL: number; CRSV: number; MONO: number }
const linear: Cut = { wght: 420, slnt: 0, CASL: 0, CRSV: 0.5, MONO: 0 }
const casual: Cut = { wght: 520, slnt: -11, CASL: 1, CRSV: 1, MONO: 0 }
const mono: Cut = { wght: 460, slnt: 0, CASL: 0, CRSV: 0, MONO: 1 }
const bold: Cut = { wght: 720, slnt: 0, CASL: 0, CRSV: 0.5, MONO: 0 }
const recursive = (cut: Cut): CSSProperties => ({
  fontFamily: "'Recursive', ui-monospace, monospace",
  fontSizeAdjust: fit,
  fontVariationSettings: axes(cut),
  // The mono cut is wide beside Allo; a touch tighter, it keeps its even rhythm.
  letterSpacing: cut.MONO ? '-0.02em' : undefined,
})

/** What a hover on discipline `hot` does to the part that belongs to discipline `of`. */
const lit = (hot: number | null, of: number) => hot === null || hot === of || hot === 2

type Parts = {
  /** Discipline `index` in the list. */
  word: (index: number) => ReactNode
  /** “design engineer”. */
  joined: ReactNode
}

type Stage = {
  /** The paragraph has come in (at once under reduced motion). */
  landed: boolean
  /** The discipline under the pointer, if any. */
  hot: number | null
  calm: boolean
  /** Pointer handlers for the part that belongs to discipline `index`. */
  hover: (index: number) => {
    onPointerEnter: (event: React.PointerEvent) => void
    onPointerLeave: () => void
  }
}

// ---------------------------------------------------------------------------------------------
// Serif + mono: design in a serif italic, engineering in a mono, product in the site's own face,
// bold. The conclusion is the first two set side by side.

export function faces({ landed, hot, calm, hover }: Stage): Parts {
  const tint = calm ? undefined : 'color 320ms ease'
  const styles: CSSProperties[] = [serifItalic, geistMono, { fontWeight: 640 }]
  return {
    word: (index) => (
      <span
        {...hover(index)}
        style={{ ...styles[index], color: hot === index ? accent : undefined, transition: tint }}
      >
        {words[index]}
      </span>
    ),
    joined: (
      <>
        {halves.map((half, index) => (
          <span key={half}>
            {index > 0 && ' '}
            <span
              {...hover(index)}
              style={{
                ...styles[index],
                color: landed && lit(hot, index) ? accent : undefined,
                transition: tint,
              }}
            >
              {half}
            </span>
          </span>
        ))}
      </>
    ),
  }
}

// ---------------------------------------------------------------------------------------------
// One family: the same three roles, all cut from Recursive, so they differ in manner and agree
// in everything else. They turn from its plain sans into their cuts as the paragraph lands.

function family({ landed, hot, calm, hover }: Stage): Parts {
  const cuts = [casual, mono, bold]
  // Recursive's letters keep their widths across weight, slant and casualness to within half a
  // pixel, which still nudges what follows. So a hidden copy in the final cut holds the word's
  // place and the live copy lies over it. Its MONO axis does change widths, so the mono word is
  // monospaced from the start.
  const cutWord = (text: string, cut: Cut, order: number, tinted: boolean, of: number) => {
    const from = cut.MONO ? { ...linear, CRSV: 0, MONO: 1 } : linear
    return (
      <span className="relative inline-block leading-none whitespace-nowrap" {...hover(of)}>
        <span aria-hidden="true" className="invisible" style={recursive(cut)}>
          {text}
        </span>
        <span
          className="absolute top-0 left-0"
          style={{
            ...recursive(landed ? cut : from),
            color: tinted ? accent : undefined,
            transition: calm ? undefined : `${turn} ${order * 90}ms, color 320ms ease`,
          }}
        >
          {text}
        </span>
      </span>
    )
  }
  return {
    word: (index) =>
      cutWord(words[index] ?? '', cuts[index] ?? linear, index, hot === index, index),
    joined: (
      <>
        {cutWord(halves[0], casual, 3, landed && lit(hot, 0), 0)}{' '}
        {cutWord(halves[1], mono, 4, landed && lit(hot, 1), 1)}
      </>
    ),
  }
}

// ---------------------------------------------------------------------------------------------
// Marks: the words stay in Allo, each led by a small mark of its trade in the one accent: a curve
// between two anchor points, a pair of code brackets, a box ready to ship.

const markPaths = [
  // A curve from one anchor point to another, as a pen tool leaves it.
  <>
    <path d="M3.5 12.5c0-5 4-9 9-9" />
    <rect x="1.75" y="10.75" width="3.5" height="3.5" rx=".6" fill="var(--surface-1)" />
    <rect x="10.75" y="1.75" width="3.5" height="3.5" rx=".6" fill="var(--surface-1)" />
  </>,
  // Code brackets with a slash between them.
  <>
    <path d="M5 4.5 1.75 8 5 11.5" />
    <path d="M11 4.5 14.25 8 11 11.5" />
    <path d="M9.25 3 6.75 13" />
  </>,
  // A box, packed and ready to ship.
  <>
    <path d="M8 1.75 13.5 4.9v6.2L8 14.25 2.5 11.1V4.9z" />
    <path d="M2.5 4.9 8 8l5.5-3.1" />
    <path d="M8 8v6.25" />
  </>,
]

function Mark({
  of,
  landed,
  order,
  hot,
  calm,
}: {
  of: number
  landed: boolean
  order: number
  hot: number | null
  calm: boolean
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mr-[0.22em] inline-block size-[0.88em] align-[-0.1em]"
      style={{
        color: accent,
        overflow: 'visible',
        // Popped onto the line in its own reserved place; a hover on its word lifts it a little.
        scale: !landed ? 0 : hot === of ? 1.18 : 1,
        opacity: lit(hot, of) ? 1 : 0.35,
        transition: calm
          ? undefined
          : `${pop} ${landed && hot === null ? order * 80 : 0}ms, opacity 240ms ease`,
      }}
    >
      {markPaths[of]}
    </svg>
  )
}

function marks({ landed, hot, calm, hover }: Stage): Parts {
  const mark = (of: number, order: number) => (
    <Mark of={of} landed={landed} order={order} hot={hot} calm={calm} />
  )
  return {
    word: (index) => (
      <span className="whitespace-nowrap" style={{ fontWeight: 540 }} {...hover(index)}>
        {mark(index, index)}
        {words[index]}
      </span>
    ),
    // The conclusion is led by the first two marks as a pair, and stays in one piece.
    joined: (
      <span className="whitespace-nowrap" style={{ fontWeight: 660 }}>
        <span {...hover(0)}>{mark(0, 3)}</span>
        <span {...hover(1)}>{mark(1, 4)}</span>
        <span {...hover(0)}>{halves[0]}</span> <span {...hover(1)}>{halves[1]}</span>
      </span>
    ),
  }
}

// ---------------------------------------------------------------------------------------------
// Underlines: each word ruled its own way in the one accent: a loose hand-drawn stroke, a dashed
// measure between two ticks, a solid bar. Under the conclusion the loose stroke straightens into
// the measured one.

/** One underline, stretched to its word: 100 units wide whatever the word, strokes kept in px. */
function Rule({
  children,
  shown,
  order,
  calm,
  faint,
}: {
  children: ReactNode
  shown: boolean
  order: number
  calm: boolean
  faint?: boolean
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="type-disc-rule pointer-events-none absolute left-0 -z-10 h-[0.36em] w-full"
      style={{
        color: accent,
        overflow: 'visible',
        // Drawn in from the left by a wipe, which moves nothing.
        clipPath: shown ? 'inset(-100% -4% -100% -4%)' : 'inset(-100% 104% -100% -4%)',
        opacity: faint ? 0.3 : 1,
        transition: calm ? undefined : `${drawn} ${order * 110}ms, opacity 240ms ease`,
      }}
    >
      {children}
    </svg>
  )
}

const rules = [
  // A loose stroke that doubles back, as a quick pencil leaves it.
  <path key="loose" d="M2 4.4C30 2.8 66 2.6 98 3.8 70 4.2 44 5.6 24 8.4" strokeWidth="1.5" />,
  // A measure: dashes between two ticks.
  <g key="measure" strokeWidth="1.25">
    <path d="M0 5h100" strokeDasharray="3 3.5" strokeLinecap="butt" />
    <path d="M0 1.5v7M100 1.5v7" />
  </g>,
  // A solid bar.
  <path key="bar" d="M0 5h100" strokeWidth="2.5" />,
]

function underlines({ landed, hot, calm, hover }: Stage): Parts {
  return {
    word: (index) => (
      <span
        className="relative isolate inline-block whitespace-nowrap"
        style={{ fontWeight: 520 }}
        {...hover(index)}
      >
        {words[index]}
        <Rule shown={landed} order={index} calm={calm} faint={hot !== null && hot !== index}>
          {rules[index]}
        </Rule>
      </span>
    ),
    joined: (
      <span className="relative isolate inline-block whitespace-nowrap" style={{ fontWeight: 640 }}>
        <span {...hover(0)}>{halves[0]}</span> <span {...hover(1)}>{halves[1]}</span>
        <Rule shown={landed} order={3.5} calm={calm}>
          {/* Loose under "design", straightening into a ruled line that ends on a tick. */}
          <path
            d="M1 7.2C9 3.4 21 3.2 31 6c4 1.1 9-.8 14-1"
            strokeWidth="2"
            opacity={lit(hot, 0) ? 1 : 0.3}
            style={{ transition: 'opacity 240ms ease' }}
          />
          <g
            strokeWidth="2"
            opacity={lit(hot, 1) ? 1 : 0.3}
            style={{ transition: 'opacity 240ms ease' }}
          >
            <path d="M45 5h55" />
            <path d="M100 1.5v7" strokeWidth="1.5" />
          </g>
        </Rule>
      </span>
    ),
  }
}

// ---------------------------------------------------------------------------------------------

function Sentence({ variation }: { variation: Variation }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const [arrived, setArrived] = useState(false)
  const [hot, setHot] = useState<number | null>(null)
  // With reduced motion every variation is simply there, finished.
  const landed = calm || arrived

  useEffect(() => {
    const timer = window.setTimeout(() => setArrived(true), LAND_AT)
    return () => window.clearTimeout(timer)
  }, [])

  const stage: Stage = {
    landed,
    hot,
    calm,
    hover: (index) => ({
      onPointerEnter: (event) => {
        if (canHover && event.pointerType === 'mouse') setHot(index)
      },
      onPointerLeave: () => setHot(null),
    }),
  }
  const { word, joined } = {
    'Serif + mono': faces,
    'One family': family,
    Marks: marks,
    Underlines: underlines,
  }[variation](stage)

  return (
    <>
      {before}
      {word(0)}, {word(1)}, and {word(2)}
      {between}
      {joined}
      {after}
    </>
  )
}

export function Disciplines() {
  useGoogleFonts(
    'Newsreader:ital,opsz,wght@1,6..72,200..800',
    'Geist Mono:wght@100..900',
    'Recursive:slnt,wght,CASL,CRSV,MONO@-15..0,300..1000,0..1,0..1,0..1',
  )
  const [variation, setVariation] = useState<Variation>('Serif + mono')
  return (
    <div>
      {/* A face is only fetched once something is set in it. This keeps a word in Recursive from
          the start, so picking its variation doesn't set the words in a fallback first and move
          the line when the face arrives. */}
      <span
        aria-hidden="true"
        className="pointer-events-none invisible absolute size-0 overflow-hidden"
        style={recursive(casual)}
      >
        {conclusion}
      </span>
      <Lead className="type-disc">
        {/* A variation starts afresh when it is picked, entrance and all. */}
        <Sentence key={variation} variation={variation} />
      </Lead>
      <ChoiceChips
        label="Set apart by"
        options={variations}
        value={variation}
        onChange={setVariation}
      />
    </div>
  )
}
