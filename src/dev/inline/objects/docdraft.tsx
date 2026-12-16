import { useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '#/lib/utils'

import { Para, labAsset } from '../kit'
import { useBeat, useLive } from './ambient'
import { Chip, Chips } from './shared'

import './docdraft.css'

// A graphic for DocDraft, after the "legal situations" it helps with, in DocDraft's own world:
// cream paper, blue ink, a gold seal and a navy fountain pen (docdraft.ai's desk). Three takes to
// pick from: a small page that drafts itself, drawn here in DocDraft's colours, and DocDraft's
// own painted will and pen.

type Look = 'draft' | 'will' | 'pen'

const vars = (values: Record<`--${string}`, string>): CSSProperties => values

/**
 * The page's body text, in the 46 x 58 drawing: each line's height and its words, as the ends of
 * a short stroke each, so a line reads as words and not as a rule.
 */
const body: { y: number; words: [number, number][] }[] = [
  {
    y: 21,
    words: [
      [7, 15],
      [18.5, 27],
      [30.5, 39],
    ],
  },
  {
    y: 25.5,
    words: [
      [7, 12],
      [15.5, 25],
      [28.5, 36.5],
    ],
  },
  {
    y: 30,
    words: [
      [7, 17],
      [20.5, 26],
      [29.5, 39],
    ],
  },
  {
    y: 34.5,
    words: [
      [7, 13],
      [16.5, 24.5],
      [28, 33.5],
    ],
  },
  {
    y: 39,
    words: [
      [7, 14.5],
      [18, 25],
    ],
  },
]
const words = body.flatMap(({ y, words: line }) => line.map(([from, to]) => ({ y, from, to })))

// A notary's seal: a scalloped disc, sixteen points.
const sealEdge = Array.from({ length: 32 }, (_, index) => {
  const radius = index % 2 === 0 ? 6.3 : 5.5
  const angle = (index / 32) * Math.PI * 2
  return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`
}).join(' ')

/** One stroke that writes itself `at` seconds into a draft, taking `over` seconds. */
function Stroke({
  d,
  at,
  over = 0.42,
  width,
  className,
}: {
  d: string
  at: number
  over?: number
  width: number
  className: string
}) {
  return (
    <path
      d={d}
      pathLength={1}
      fill="none"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('objects-doc-line', className)}
      style={vars({ '--doc-at': `${at}s`, '--doc-for': `${over}s` })}
    />
  )
}

/**
 * A small cream page whose blue lines write themselves, top to bottom, then a signature and a
 * gold seal: a document being drafted. It drafts as it comes into view and again every twelve
 * seconds; a press drafts it afresh.
 */
export function DraftingPage() {
  const reduce = useReducedMotion()
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [run, setRun] = useState(0)
  const [clearing, setClearing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  // The ink fades, then the page drafts again. However fast the presses come there is one timer
  // and one draft.
  const redraft = () => {
    if (reduce) return
    clearTimeout(timer.current)
    setClearing(true)
    timer.current = setTimeout(() => {
      setClearing(false)
      setRun((current) => current + 1)
    }, 330)
  }
  useBeat(live, 12_000, redraft)

  // The title, then the body a word at a time, then the signature and the seal.
  const start = 0.3
  const wordAt = (index: number) => start + 0.45 + index * 0.13
  const signedAt = wordAt(words.length) + 0.2
  return (
    <button
      ref={button}
      type="button"
      aria-label="A legal document, drafted; draft it again"
      onClick={redraft}
      className={cn(
        'objects-doc-hold relative -my-[0.5em] mr-[0.1em] ml-[0.16em] inline-block h-[1.36em] w-[1.08em] cursor-pointer touch-manipulation rounded-sm p-0 align-[-0.36em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
        !live && 'objects-doc-waiting',
      )}
    >
      <span className="objects-doc-float block size-full">
        <svg
          viewBox="0 0 46 58"
          aria-hidden="true"
          className="objects-doc block size-full overflow-visible"
        >
          <defs>
            <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fffdf6" />
              <stop offset="0.55" stopColor="#fbf2d9" />
              <stop offset="1" stopColor="#f1dfb4" />
            </linearGradient>
            <radialGradient id={`${id}-gold`} cx="0.36" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#ffe9a3" />
              <stop offset="0.5" stopColor="#eeb32c" />
              <stop offset="1" stopColor="#b9790a" />
            </radialGradient>
          </defs>
          <rect
            x="1"
            y="1"
            width="44"
            height="56"
            rx="2"
            fill={`url(#${id}-paper)`}
            stroke="#a8853a"
            strokeOpacity="0.38"
            strokeWidth="0.6"
          />
          <g key={run} className={cn('objects-doc-ink', clearing && 'clearing')}>
            {/* The title and the rule under it. */}
            <Stroke d="M15 9.5H31" at={start} width={2.7} className="stroke-[#1f4388]" />
            <Stroke
              d="M18.5 14.2H27.5"
              at={start + 0.2}
              over={0.3}
              width={1.3}
              className="stroke-[#6f93cf]"
            />
            {words.map(({ y, from, to }, index) => (
              <Stroke
                key={`${y}-${from}`}
                d={`M${from} ${y}H${to}`}
                at={wordAt(index)}
                over={0.16}
                width={1.9}
                className="stroke-[#4a7fd0]"
              />
            ))}
            {/* Signed on the line, bottom right. */}
            <Stroke
              d="M24 50.5c1.6-4.6 3.2-6 3.6-2.6.3 2.4-1.4 4.4.6 1.8 1.6-2.2 1.8-2.8 2.6-1 .7 1.5 1.6 1.2 2.8-.4 1-1.4 2.4-1.6 3.4-.4.8 1 2 .8 3 0"
              at={signedAt}
              over={0.7}
              width={1.15}
              className="stroke-[#173a7d]"
            />
            <Stroke
              d="M24 53.4H40"
              at={signedAt + 0.5}
              over={0.3}
              width={0.7}
              className="stroke-[#7f95bb]"
            />
            {/* The seal lands last, bottom left. */}
            <g transform="translate(13 47.5)">
              <g className="objects-doc-seal" style={vars({ '--doc-at': `${signedAt + 0.85}s` })}>
                <polygon points={sealEdge} fill={`url(#${id}-gold)`} />
                <circle
                  r="3.5"
                  fill="none"
                  stroke="#a66c06"
                  strokeOpacity="0.55"
                  strokeWidth="0.6"
                />
                <circle cx="-1.6" cy="-1.9" r="1.1" fill="#fff8d6" fillOpacity="0.7" />
              </g>
            </g>
          </g>
        </svg>
      </span>
    </button>
  )
}

/** One of DocDraft's own painted desk objects, lying on the line, never quite still. */
function Painted({
  file,
  alt,
  className,
  style,
}: {
  file: string
  alt: string
  className: string
  style?: CSSProperties
}) {
  const holder = useRef<HTMLSpanElement>(null)
  const live = useLive(holder)
  return (
    <span
      ref={holder}
      className={cn(
        'objects-doc-hold relative inline-block',
        className,
        !live && 'objects-doc-waiting',
      )}
      style={style}
    >
      <span className="objects-doc-float block size-full">
        <img
          src={labAsset(`docdraft/${file}`)}
          alt={alt}
          draggable={false}
          className="objects-doc block size-full select-none"
        />
      </span>
    </span>
  )
}

const looks: { look: Look; label: string; graphic: ReactNode }[] = [
  { look: 'draft', label: 'Drafting itself', graphic: <DraftingPage /> },
  {
    look: 'will',
    label: 'DocDraft’s painted document',
    graphic: (
      <Painted
        file="will-with-seal.webp"
        alt="A signed document on a navy pad"
        className="mx-[0.16em] -my-[0.5em] h-[1.4em] w-[1.1em] align-[-0.29em]"
      />
    ),
  },
  {
    look: 'pen',
    label: 'DocDraft’s painted pen',
    graphic: (
      <Painted
        file="pen.webp"
        alt="A navy fountain pen"
        className="mx-[0.22em] -my-[0.2em] h-[0.37em] w-[2.75em] align-[0.13em]"
        style={vars({
          '--doc-tilt': '-7deg',
          '--doc-lift-tilt': '-15deg',
          '--doc-sway': '1.8deg',
          '--doc-period': '7.5s',
        })}
      />
    ),
  },
]

function DocDraftDemo() {
  const [look, setLook] = useState<Look>('draft')
  return (
    <>
      <Para>
        I’m a software engineer at DocDraft, building experiences that help Americans through
        high-stress, anxious legal{' '}
        {/* The graphic stays on the line with the word and full stop around it. */}
        <span className="whitespace-nowrap">
          situations{looks.find((each) => each.look === look)?.graphic}.
        </span>{' '}
        Before that, I was a UX engineer at Meeting.ai, where I designed and built apps across web
        and mobile that use AI before, during, and after meetings.
      </Para>
      <Chips>
        {looks.map((each) => (
          <Chip key={each.look} on={look === each.look} onToggle={() => setLook(each.look)}>
            {each.label}
          </Chip>
        ))}
      </Chips>
    </>
  )
}

export const docDraftDemo = DocDraftDemo
