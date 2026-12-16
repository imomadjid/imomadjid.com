import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { cn } from '#/lib/utils'

// A small cream page after “legal situations”, in DocDraft's own world (cream paper, blue ink, a
// gold seal): its blue lines write themselves top to bottom, then it is signed and sealed, a
// document being drafted. It drafts once its word has come into focus, again every twelve seconds
// while it is in view, and afresh on a press. With reduced motion it rests drafted.

const vars = (values: Record<`--${string}`, string>): CSSProperties => values

/** How often it drafts again by itself while in view (ms), and how long its ink takes to fade. */
const AGAIN = 12_000
const CLEAR = 330

/**
 * The body text, in the 46 x 58 drawing: each line's height and its words, as the ends of a short
 * stroke each, so a line reads as words and not as a rule.
 */
const body: [number, [number, number][]][] = [
  [
    21,
    [
      [7, 15],
      [18.5, 27],
      [30.5, 39],
    ],
  ],
  [
    25.5,
    [
      [7, 12],
      [15.5, 25],
      [28.5, 36.5],
    ],
  ],
  [
    30,
    [
      [7, 17],
      [20.5, 26],
      [29.5, 39],
    ],
  ],
  [
    34.5,
    [
      [7, 13],
      [16.5, 24.5],
      [28, 33.5],
    ],
  ],
  [
    39,
    [
      [7, 14.5],
      [18, 25],
    ],
  ],
]
const words = body.flatMap(([y, line]) => line.map(([from, to]) => ({ y, from, to })))

// A notary's seal: a scalloped disc, sixteen points.
const sealEdge = Array.from({ length: 32 }, (_, index) => {
  const radius = index % 2 === 0 ? 6.3 : 5.5
  const angle = (index / 32) * Math.PI * 2
  return `${(Math.cos(angle) * radius).toFixed(2)},${(Math.sin(angle) * radius).toFixed(2)}`
}).join(' ')

// The title, then the body a word at a time, then the signature and the seal (s into a draft).
const START = 0.3
const wordAt = (index: number) => START + 0.45 + index * 0.13
const SIGNED_AT = wordAt(words.length) + 0.2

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
      className={cn('work-doc-line', className)}
      style={vars({ '--work-doc-at': `${at}s`, '--work-doc-for': `${over}s` })}
    />
  )
}

export function DraftingPage() {
  const calm = useCalm()
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const inFocus = useInFocus(button)
  const onScreen = useOnScreen(button, '0px')
  const live = inFocus && onScreen && !calm
  const [run, setRun] = useState(0)
  const [clearing, setClearing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  // The ink fades, then the page drafts again. However fast the presses come there is one timer
  // and one draft.
  const redraft = () => {
    if (calm) return
    clearTimeout(timer.current)
    setClearing(true)
    timer.current = setTimeout(() => {
      setClearing(false)
      setRun((current) => current + 1)
    }, CLEAR)
  }
  const latest = useRef(redraft)
  useEffect(() => {
    latest.current = redraft
  })
  useEffect(() => {
    if (!live) return
    const beat = setInterval(() => latest.current(), AGAIN)
    return () => clearInterval(beat)
  }, [live])

  return (
    <button
      ref={button}
      type="button"
      aria-label="A legal document, drafted. Draft it again"
      data-cuelume-tap
      data-cuelume-emphasis="subtle"
      onClick={redraft}
      className={cn(
        'work-doc-hold relative -my-[0.5em] mr-[0.1em] ml-[0.16em] inline-block h-[1.36em] w-[1.08em] cursor-pointer touch-manipulation rounded-sm p-0 align-[-0.36em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
        !live && 'work-doc-waiting',
      )}
    >
      <span className="work-doc-float block size-full">
        <svg
          viewBox="0 0 46 58"
          aria-hidden="true"
          className="work-doc block size-full overflow-visible"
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
          <g
            key={run}
            className={cn(
              'transition-opacity duration-[320ms] ease-out motion-reduce:transition-none',
              clearing && 'opacity-0',
            )}
          >
            {/* The title and the rule under it. */}
            <Stroke d="M15 9.5H31" at={START} width={2.7} className="stroke-[#1f4388]" />
            <Stroke
              d="M18.5 14.2H27.5"
              at={START + 0.2}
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
              at={SIGNED_AT}
              over={0.7}
              width={1.15}
              className="stroke-[#173a7d]"
            />
            <Stroke
              d="M24 53.4H40"
              at={SIGNED_AT + 0.5}
              over={0.3}
              width={0.7}
              className="stroke-[#7f95bb]"
            />
            {/* The seal lands last, bottom left. */}
            <g transform="translate(13 47.5)">
              <g
                className="work-doc-seal"
                style={vars({ '--work-doc-at': `${SIGNED_AT + 0.85}s` })}
              >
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
