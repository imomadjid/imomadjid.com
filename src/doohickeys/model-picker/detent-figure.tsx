import type { RefObject } from 'react'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import {
  Figure,
  PlayPause,
  guide,
  useFigureClock,
  useReducedMotionLive,
} from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { springOf, springStep } from '#/lib/flight-springs'
import { cn } from '#/lib/utils'

import { widthAt } from './picker-wheels'
import { detent, detentTuning, snapSpring } from './wheel-motion'

// The essay's figure of a wheel's hold (src/doohickeys/writing.tsx): what the effort wheel shows as
// a hand scrolls it slowly down its list, worked out by the wheel's own `detent`, beside where a
// plain scroll would have it. The scroll goes 1 row a second, slow enough that the hold is whole
// (`holdAt`), and the snap on to each row plays on the wheel's own spring (`snapSpring`), a second
// of it to a row of scroll, so the plot and the playing wheel draw the same thing.

/** The rows it turns through: Opus 5.5's efforts, top down (`models.ts`). */
const rows = ['Max', 'Extra high', 'High', 'Medium'] as const
const span = rows.length - 1
/** How long it rests on its last row before it starts again from the top, in seconds. */
const restAtEnd = 0.8
/**
 * How long it takes to come round again, in seconds: the drawn line and the dot fade away, and the
 * highlight carries on down past the last row as it fades, then comes in from above on to the
 * first, the dot fading in at the start, as a wheel turning on round would.
 */
const wrap = 0.8
const ease = (share: number) => {
  const t = Math.min(Math.max(share, 0), 1)
  return t * t * (3 - 2 * t)
}
/** The highlight's room either side of its word, and the names' size. */
const bandPadding = 10
const nameSize = 13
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

const height = 272
const top = 48
const bottom = 212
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

/** Each row's name's width, in the stage's font, measured once it has loaded (`widthAt` turns
 *  between them, as the picker's wheels go from one row's width to the next's). */
function useNameWidths(ref: RefObject<HTMLElement | null>) {
  const [widths, setWidths] = useState<number[]>(() => rows.map((name) => name.length * 7))
  useLayoutEffect(() => {
    let live = true
    const measure = () => {
      const element = ref.current
      const context = document.createElement('canvas').getContext('2d')
      if (!element || !context || !live) return
      context.font = `500 ${nameSize}px ${getComputedStyle(element).fontFamily}`
      setWidths(rows.map((name) => context.measureText(name).width))
    }
    measure()
    void document.fonts.ready.then(measure)
    return () => {
      live = false
    }
  }, [ref])
  return widths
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
 * hold's steps over a plain scroll's straight line. It scrolls down again and again while it's on
 * screen, resting on the last row, then coming round on to the first; Play and Pause stop it.
 */
export function DetentFigure() {
  const ref = useRef<HTMLDivElement>(null)
  const clipId = useId()
  const reduced = useReducedMotionLive()
  const clock = useFigureClock(ref, {
    duration: span + restAtEnd + wrap,
    autoplay: !reduced,
    loop: true,
  })
  const nameWidths = useNameWidths(ref)
  const width = useWidth(ref, 480)
  const right = width - 18
  const plotX = (scroll: number) => plotXIn(width, scroll)
  const path = useMemo(() => pathFor(width), [width])

  // Held still with reduced motion, it shows the whole scroll.
  const scroll = reduced && !clock.playing ? span : Math.min(clock.t, span)
  const shown = shownAt(scroll)
  const moving = scroll < span
  // Coming round: the first half takes the highlight down and out, the second brings it in on to
  // the top row, as the drawn line fades over the whole.
  const round = reduced && !clock.playing ? 0 : (clock.t - span - restAtEnd) / wrap
  const going = ease(round * 2)
  const coming = ease(round * 2 - 1)
  const leaving = round < 0.5
  const bandRow = round <= 0 ? shown : leaving ? shown + going : coming - 1
  const bandOpacity = round <= 0 ? 1 : leaving ? 1 - going : coming
  const bandWidth = widthAt(nameWidths, bandRow) + bandPadding * 2
  const drawnOpacity = 1 - ease(round / 0.6)
  const dot = leaving
    ? { x: plotX(scroll), y: rowY(shown), opacity: 1 - going }
    : { x: plotX(0), y: rowY(0), opacity: coming }
  const nearest = leaving && round > 0.25 ? -1 : Math.round(bandRow)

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
            x={namesRight - 4 + bandPadding - bandWidth}
            y={rowY(bandRow) - 14}
            width={bandWidth}
            height={28}
            rx={14}
            opacity={bandOpacity}
            className="fill-black/6 dark:fill-white/9"
          />
          {rows.map((name, row) => (
            <text
              key={name}
              x={namesRight - 4}
              y={rowY(row) + 4.5}
              textAnchor="end"
              fontSize={nameSize}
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
          <g clipPath={`url(#${clipId})`} opacity={drawnOpacity}>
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
            cx={dot.x}
            cy={dot.y}
            r={4.5}
            opacity={dot.opacity}
            className="fill-neutral-900 dark:fill-neutral-100"
          />
        </svg>
      }
      controls={
        <>
          <PlayPause playing={clock.playing} onPlay={clock.play} onPause={clock.pause} />
        </>
      }
    />
  )
}
