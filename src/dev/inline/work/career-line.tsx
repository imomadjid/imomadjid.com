import { motion } from 'motion/react'
import { useId, useMemo, useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { Para, useGoogleFonts } from '../kit'
import { LAND_AT, Pill, ink, seeded, useCalm, useRects } from './shared'
import type { Rect } from './shared'

// “Before that” draws the career line: a pen hairline from Meeting.ai out through the margin and
// back over the paragraph to DocDraft, with “then” and “now” written beside its ends.

type Point = [number, number]
type Cubic = [Point, Point, Point, Point]

const cubicPath = ([a, b, c, d]: Cubic, move = true) =>
  `${move ? `M${a[0].toFixed(1)},${a[1].toFixed(1)} ` : ''}C${b[0].toFixed(1)},${b[1].toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)} ${d[0].toFixed(1)},${d[1].toFixed(1)}`

function cubicLength([a, b, c, d]: Cubic) {
  let length = 0
  let last = a
  for (let i = 1; i <= 24; i++) {
    const t = i / 24
    const u = 1 - t
    const p: Point = [
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]
    length += Math.hypot(p[0] - last[0], p[1] - last[1])
    last = p
  }
  return length
}

/** The line from under Meeting.ai, out through the left margin, over the top and into DocDraft. */
function careerLine(now: Rect, then: Rect) {
  const random = seeded(7)
  const wobble = (amount = 2) => (random() - 0.5) * 2 * amount
  const margin = -22
  const start: Point = [then.x + then.w * 0.55, then.y + then.h + 3]
  const turn: Point = [margin + wobble(), start[1] - 18]
  const top = now.y - 13
  const over: Point = [Math.min(now.x - 10, margin + 70) + wobble(), top + wobble(1)]
  const end: Point = [now.x + now.w * 0.42, now.y - 2]
  const segments: Cubic[] = [
    [start, [start[0] - 50, start[1] + 9 + wobble()], [turn[0] + wobble(), start[1] + 7], turn],
    [turn, [turn[0] + wobble(), top + 26], [margin + 6 + wobble(), top + wobble(1)], over],
    [over, [end[0] - 40 + wobble(4), top - 3 + wobble(1)], [end[0] - 3, end[1] - 14], end],
  ]
  // An open arrowhead along the line's last heading.
  const [, , c, d] = segments[2]
  const heading = Math.atan2(d[1] - c[1], d[0] - c[0])
  const barb = (side: number): Point => [
    d[0] - 6 * Math.cos(heading + side * 0.5),
    d[1] - 6 * Math.sin(heading + side * 0.5),
  ]
  const [left, right] = [barb(-1), barb(1)]
  return {
    paths: segments.map((segment) => cubicPath(segment)),
    lengths: segments.map(cubicLength),
    full: segments.map((segment, index) => cubicPath(segment, index === 0)).join(' '),
    arrow: `M${left[0].toFixed(1)},${left[1].toFixed(1)} L${d[0].toFixed(1)},${d[1].toFixed(1)} L${right[0].toFixed(1)},${right[1].toFixed(1)}`,
  }
}

const DRAW = 0.7

export function CareerLine() {
  useGoogleFonts('Caveat:wght@400..700')
  const calm = useCalm()
  const id = useId()
  const frame = useRef<HTMLDivElement>(null)
  const docdraft = useRef<HTMLAnchorElement>(null)
  const meeting = useRef<HTMLAnchorElement>(null)
  const rects = useRects(frame, [docdraft, meeting])
  const [take, setTake] = useState(0)
  const [focus, setFocus] = useState<'all' | 'now' | 'then' | null>(null)
  const line = useMemo(() => (rects ? careerLine(rects[0], rects[1]) : null), [rects])

  const first = take === 0
  const delay = first ? LAND_AT / 1000 : 0
  const total = line ? line.lengths.reduce((sum, length) => sum + length, 0) : 1
  // Each stretch of the line takes its share of the draw, so the pen moves at one speed.
  const lengths = line?.lengths ?? []
  const lengthBefore = (index: number) =>
    lengths.slice(0, index).reduce((sum, length) => sum + length, 0)
  const slots = lengths.map((length, index) => ({
    delay: delay + (DRAW * lengthBefore(index)) / total,
    duration: (DRAW * length) / total,
  }))
  const drawn = delay + (DRAW * lengthBefore(lengths.length)) / total
  const width = (end: 'now' | 'then' | 'mid') => (focus === 'all' || focus === end ? 1.75 : 1.25)

  return (
    <div ref={frame} className="relative">
      <Para>
        I’m a software engineer at{' '}
        <Pill
          ref={docdraft}
          company="docdraft"
          onPointerEnter={() => setFocus('now')}
          onPointerLeave={() => setFocus(null)}
        />
        , building experiences that help Americans through high-stress, anxious legal situations.{' '}
        <span
          className="cursor-default underline decoration-neutral-300 decoration-dotted decoration-1 underline-offset-4 dark:decoration-neutral-600"
          onPointerEnter={() => {
            setFocus('all')
            if (!calm) setTake((n) => n + 1)
          }}
          onPointerLeave={() => setFocus(null)}
        >
          Before that,
        </span>{' '}
        I was a UX engineer at{' '}
        <Pill
          ref={meeting}
          company="meetingAi"
          onPointerEnter={() => setFocus('then')}
          onPointerLeave={() => setFocus(null)}
        />
        , where I designed and built apps across web and mobile that use AI before, during, and
        after meetings.
      </Para>
      {line && (
        <svg
          aria-hidden="true"
          className={cn('pointer-events-none absolute inset-0 size-full overflow-visible', ink)}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <g key={take}>
            {line.paths.map((d, index) => (
              <motion.path
                key={d}
                d={d}
                className="transition-[stroke-width] duration-200"
                strokeWidth={width(index === 0 ? 'then' : index === 2 ? 'now' : 'mid')}
                initial={calm ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  pathLength: {
                    delay: slots[index].delay,
                    duration: slots[index].duration,
                    ease: index === 2 ? 'easeOut' : index === 0 ? 'easeIn' : 'linear',
                  },
                  opacity: { delay: slots[index].delay, duration: 0.01 },
                }}
              />
            ))}
            <motion.path
              d={line.arrow}
              className="transition-[stroke-width] duration-200"
              strokeWidth={width('now')}
              initial={calm ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                pathLength: { delay: drawn, duration: 0.12, ease: 'easeOut' },
                opacity: { delay: drawn, duration: 0.01 },
              }}
            />
          </g>
          <defs>
            <path id={`${id}-then`} d={line.paths[1]} />
            <path id={`${id}-now`} d={line.paths[2]} />
          </defs>
          {/* “then” rises inside the margin loop, “now” rides the line over to DocDraft. */}
          <text
            className={cn('work-hand work-write-up', calm && 'work-write-done')}
            fill="currentColor"
            stroke="none"
            fontSize={19}
            fontWeight={500}
            dy={13}
            style={{ animationDelay: `${LAND_AT + DRAW * 1000 + 200}ms` }}
          >
            <textPath href={`#${id}-then`} startOffset="22%">
              then
            </textPath>
          </text>
          <text
            className={cn('work-hand work-write', calm && 'work-write-done')}
            fill="currentColor"
            stroke="none"
            fontSize={19}
            fontWeight={500}
            dy={-5}
            style={{ animationDelay: `${LAND_AT + DRAW * 1000 + 320}ms` }}
          >
            <textPath href={`#${id}-now`} startOffset="64%">
              now
            </textPath>
          </text>
        </svg>
      )}
    </div>
  )
}
