import type { RefObject } from 'react'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import {
  Figure,
  PlayPause,
  Scrub,
  guide,
  useFigureClock,
  useReducedMotionLive,
} from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { springOf, springStep } from '#/lib/flight-springs'
import { cn } from '#/lib/utils'

import { detent, detentTuning, snapSpring } from './wheel-motion'

// The essay's figure of a wheel's hold (src/doohickeys/writing.tsx): what the effort wheel shows as
// a hand scrolls it slowly down its list, worked out by the wheel's own `detent`, beside where a
// plain scroll would have it. The scroll goes 1 row a second, slow enough that the hold is whole
// (`holdAt`), and the snap on to each row plays on the wheel's own spring (`snapSpring`), a second
// of it to a row of scroll, so playing it and scrubbing it draw the same thing.

/** The rows it turns through: Opus 5.5's efforts, top down (`models.ts`). */
const rows = ['Max', 'Extra high', 'High', 'Medium'] as const
const span = rows.length - 1
const snap = springOf(snapSpring)

/**
 * Where the wheel shows a scroll at `scroll` rows, slowly down from the top: `detent` stepped
 * along the way, with each click on to a row eased in on the snap spring.
 */
function shownAt(scroll: number) {
  let held = { row: 0, lock: 0 }
  let shown = 0
  let from = 0
  let since = -1
  const step = 0.004
  for (let at = 0; ; at = Math.min(scroll, at + step)) {
    const next = detent(at, held, 1)
    if (next.held.row !== held.row) {
      from = shown
      since = at
    }
    held = next.held
    shown =
      since < 0
        ? next.shown
        : next.shown + (from - next.shown) * (1 - springStep(snap, at - since).value)
    if (at >= scroll) return shown
  }
}

const height = 220
const top = 26
const bottom = 190
const rowY = (row: number) => top + ((bottom - top) * row) / span
/** The names' column, their right edge, and the plot's left edge. */
const namesRight = 92
const left = 120

/** Across a stage `width` wide: where a scroll at `scroll` rows is on the plot. */
const plotXIn = (width: number, scroll: number) => left + ((width - 18 - left) * scroll) / span

/** The wheel's line on a stage `width` wide, sampled every 200th of a row. */
function pathFor(width: number) {
  const points: string[] = []
  for (let i = 0; i <= 600; i++) {
    const scroll = (span * i) / 600
    points.push(`${plotXIn(width, scroll).toFixed(1)},${rowY(shownAt(scroll)).toFixed(1)}`)
  }
  return `M${points.join(' L')}`
}

/** The column's width, following it (a ResizeObserver reports before paint). */
function useWidth(ref: RefObject<HTMLDivElement | null>, fallback: number) {
  const [width, setWidth] = useState(fallback)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

const hairline = 'stroke-neutral-300 dark:stroke-neutral-700'
const small = cn('fill-neutral-500 dark:fill-neutral-400', figuresClass)

/**
 * A slow scroll down the effort wheel, and what the wheel shows of it: its rows as the plot's
 * scale down the left, a band on the row it shows, and the plot of it against the scroll, the
 * hold's steps over a plain scroll's straight line. Play scrolls it; the scrubber is the scroll.
 */
export function DetentFigure() {
  const ref = useRef<HTMLDivElement>(null)
  const clipId = useId()
  const reduced = useReducedMotionLive()
  const clock = useFigureClock(ref, { duration: span, autoplay: !reduced })
  const width = useWidth(ref, 480)
  const right = width - 18
  const plotX = (scroll: number) => plotXIn(width, scroll)
  const path = useMemo(() => pathFor(width), [width])

  const scroll = clock.t
  const shown = shownAt(scroll)
  const moving = scroll < span
  const nearest = Math.round(shown)

  return (
    <Figure
      label="What the effort wheel shows as it's scrolled slowly, against a plain scroll"
      stageRef={ref}
      stage={
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="block w-full"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={0} y={0} width={moving ? plotX(scroll) : width} height={height} />
            </clipPath>
          </defs>

          {/* The wheel: its rows down the plot's scale, and the band on the row it shows. */}
          <rect
            x={12}
            y={rowY(shown) - 14}
            width={namesRight - 4}
            height={28}
            rx={14}
            className="fill-black/6 dark:fill-white/9"
          />
          {rows.map((name, row) => (
            <text
              key={name}
              x={namesRight - 4}
              y={rowY(row) + 4.5}
              textAnchor="end"
              fontSize={13}
              className={cn(
                'transition-[fill] duration-150 motion-reduce:transition-none',
                row === nearest
                  ? 'fill-neutral-900 font-medium dark:fill-neutral-100'
                  : 'fill-neutral-400 dark:fill-neutral-500',
              )}
            >
              {name}
            </text>
          ))}
          <line
            x1={left - 12}
            x2={left - 12}
            y1={top - 10}
            y2={bottom + 10}
            className="stroke-black/8 dark:stroke-white/10"
          />

          {/* Each row across, and the scroll along the foot in rows. */}
          {rows.map((name, row) => (
            <line
              key={name}
              x1={left}
              x2={right}
              y1={rowY(row)}
              y2={rowY(row)}
              className={hairline}
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
          ))}
          {rows.map((name, row) => (
            <text
              key={name}
              x={plotX(row)}
              y={bottom + 22}
              textAnchor={row === span ? 'end' : 'middle'}
              dx={row === span ? 3 : 0}
              fontSize={11}
              className={small}
            >
              {row === span ? `${row} rows` : row}
            </text>
          ))}

          {/* Where a plain scroll would have it, and where each hold lets go. */}
          <line
            x1={plotX(0)}
            y1={rowY(0)}
            x2={plotX(span)}
            y2={rowY(span)}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            strokeLinecap="round"
            className={cn('stroke-current', guide)}
          />
          {rows.slice(0, -1).map((name, row) => (
            <line
              key={name}
              x1={plotX(row + detentTuning.breakaway)}
              x2={plotX(row + detentTuning.breakaway)}
              y1={bottom + 2}
              y2={bottom + 8}
              strokeWidth={1.5}
              strokeLinecap="round"
              className={cn('stroke-current', guide)}
            />
          ))}

          {/* The wheel's own: faint ahead of the scroll, drawn in behind it. */}
          <path
            d={path}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-neutral-300 dark:stroke-neutral-700"
          />
          <g clipPath={`url(#${clipId})`}>
            <path
              d={path}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              className="stroke-neutral-900 dark:stroke-neutral-100"
            />
          </g>
          {moving && (
            <line
              x1={plotX(scroll)}
              x2={plotX(scroll)}
              y1={top - 10}
              y2={bottom}
              className="stroke-neutral-400 dark:stroke-neutral-500"
            />
          )}
          <circle
            cx={plotX(scroll)}
            cy={rowY(shown)}
            r={4.5}
            className="fill-neutral-900 dark:fill-neutral-100"
          />
        </svg>
      }
      controls={
        <>
          <PlayPause playing={clock.playing} onPlay={clock.play} onPause={clock.pause} />
          <Scrub
            label="Scroll"
            value={scroll}
            max={span}
            onChange={clock.seek}
            format={(value) => `${value.toFixed(2)} rows scrolled`}
          />
        </>
      }
    />
  )
}
