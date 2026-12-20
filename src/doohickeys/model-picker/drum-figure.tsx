import { useId, useRef, useState } from 'react'

import {
  Figure,
  PlayPause,
  Pill,
  Scrub,
  guide,
  useFigureClock,
  useReducedMotionLive,
} from '#/doohickeys/figures/kit'
import { cn } from '#/lib/utils'

import { cameraDistance, drumLight, drumReach, drumScale, drumY, horizon } from './drum'
import { popover, popoverContent, wheelRow } from './scene'

// The essay's figure of the drum (src/doohickeys/writing.tsx): the effort wheel turning on it, as
// you see it on the left, and from the side on the right, where the camera's lines of sight run
// from each row's edges to the popover's face, so the rows squash and dim toward the top and
// bottom. All of it from the drum's own geometry (`drum.ts`) at the popover's sizes (`scene.ts`),
// with the drum bent all the way, as it is while a wheel turns.

/** Opus 5.5's efforts, top down (`models.ts`). */
const rows = ['Max', 'Extra high', 'High', 'Medium', 'Low'] as const
const duration = 3

const half = popover.height / 2
/** The drum's radius, in points: its silhouette is at the popover's top and bottom edges. */
const radius = half / drumReach
const pitch = wheelRow.height + wheelRow.gap

// The drawing, in its own units, scaled to the column: the drum's radius is 40 of them.
const [width, height] = [480, 168]
const k = 40 / radius
const r = radius * k
const cy = height / 2
const camera = 452
const face = camera - r * cameraDistance
const centre = face - r
const front = { left: 24, right: 196 }
const frontMiddle = (front.left + front.right) / 2
const faceHalf = half * k

const onDrum = (angle: number) => ({ x: centre + r * Math.cos(angle), y: cy + r * Math.sin(angle) })
const seen = (angle: number) => cy + drumY(angle) * r
const clampToView = (angle: number) => Math.min(Math.max(angle, -horizon), horizon)

/** Row `row`'s angles on the drum at turn `position`: its top edge, middle and bottom edge. */
function rowAngles(row: number, position: number) {
  const middle = ((row - position) * pitch) / radius
  const reach = wheelRow.height / 2 / radius
  return { top: middle - reach, middle, bottom: middle + reach }
}

/** An arc of the drum's rim from angle `from` to `to`. */
function arc(from: number, to: number) {
  const a = onDrum(from)
  const b = onDrum(to)
  return `M${a.x.toFixed(2)},${a.y.toFixed(2)} A${r},${r} 0 0 1 ${b.x.toFixed(2)},${b.y.toFixed(2)}`
}

const label =
  'pointer-events-none absolute text-[0.6875rem] leading-4 font-medium whitespace-nowrap'

/**
 * The effort wheel turning on the drum: as it shows, and from the side, with the camera's lines of
 * sight. Play turns it; the scrubber is the turn; Layers shows or hides the lines of sight.
 */
export function DrumFigure() {
  const ref = useRef<HTMLDivElement>(null)
  const clipId = useId()
  const reduced = useReducedMotionLive()
  const [layers, setLayers] = useState(true)
  const clock = useFigureClock(ref, { duration, autoplay: !reduced })
  const position = clock.t

  const shown = rows.flatMap((name, row) => {
    const angles = rowAngles(row, position)
    const top = clampToView(angles.top)
    const bottom = clampToView(angles.bottom)
    if (bottom - top < 1e-3 || Math.abs(angles.middle) > Math.PI) return []
    return [{ name, row, angles, top, bottom }]
  })

  return (
    <Figure
      label="The effort wheel on its drum, as it shows and from the side"
      stageRef={ref}
      stage={
        <div className="relative">
          <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" aria-hidden="true">
            <defs>
              <clipPath id={clipId}>
                <rect
                  x={front.left}
                  y={cy - faceHalf}
                  width={front.right - front.left}
                  height={faceHalf * 2}
                  rx={faceHalf}
                />
              </clipPath>
            </defs>

            {/* As it shows: the popover's face, and each row in it, squashed and dimmed. */}
            <rect
              x={front.left}
              y={cy - faceHalf}
              width={front.right - front.left}
              height={faceHalf * 2}
              rx={faceHalf}
              className="fill-white dark:fill-neutral-700"
            />
            <g clipPath={`url(#${clipId})`}>
              {shown.map(({ name, angles, top, bottom }) => {
                const squash = (seen(bottom) - seen(top)) / (wheelRow.height * k)
                const middle = (seen(top) + seen(bottom)) / 2
                return (
                  <text
                    key={name}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={popoverContent.fontSize * k}
                    opacity={drumLight(angles.middle)}
                    transform={`translate(${frontMiddle} ${middle}) scale(${drumScale(angles.middle)} ${squash})`}
                    className="fill-neutral-900 font-medium dark:fill-neutral-100"
                  >
                    {name}
                  </text>
                )
              })}
            </g>

            {/* From the side: the drum, its rows on its rim, the lit ones the camera sees. */}
            <circle
              cx={centre}
              cy={cy}
              r={r}
              fill="none"
              strokeWidth={1.25}
              strokeDasharray="3 4"
              className="stroke-neutral-300 dark:stroke-neutral-600"
            />
            {rows.map((name, row) => {
              const angles = rowAngles(row, position)
              if (Math.abs(angles.middle) > Math.PI - 0.3) return null
              return (
                <path
                  key={name}
                  d={arc(angles.top, angles.bottom)}
                  fill="none"
                  strokeWidth={4}
                  strokeLinecap="round"
                  opacity={
                    Math.abs(angles.middle) < horizon
                      ? 0.25 + 0.75 * drumLight(angles.middle)
                      : 0.15
                  }
                  className="stroke-neutral-900 dark:stroke-neutral-100"
                />
              )
            })}

            {layers && (
              <g className={guide} fill="none" stroke="currentColor" strokeWidth={1}>
                {/* The popover's face, where the drum is seen. */}
                <line
                  x1={face}
                  x2={face}
                  y1={cy - faceHalf}
                  y2={cy + faceHalf}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
                {/* Each visible row edge: its line of sight to the camera, and across to where
                    it shows. */}
                {shown.flatMap(({ name, top, bottom }) =>
                  [top, bottom].map((angle, edge) => {
                    const point = onDrum(angle)
                    const y = seen(angle)
                    return (
                      <g key={`${name}-${edge}`}>
                        <line x1={point.x} y1={point.y} x2={camera} y2={cy} opacity={0.45} />
                        <line
                          x1={front.right + 6}
                          x2={face}
                          y1={y}
                          y2={y}
                          strokeDasharray="1 4"
                          strokeLinecap="round"
                          opacity={0.7}
                        />
                      </g>
                    )
                  }),
                )}
                <circle cx={camera} cy={cy} r={4} fill="currentColor" stroke="none" />
              </g>
            )}
          </svg>
          {layers && (
            <span
              aria-hidden="true"
              className={cn(label, guide, '-translate-x-1/2')}
              style={{ left: `${(camera / width) * 100}%`, top: `${((cy + 10) / height) * 100}%` }}
            >
              camera
            </span>
          )}
        </div>
      }
      controls={
        <>
          <PlayPause playing={clock.playing} onPlay={clock.play} onPause={clock.pause} />
          <Scrub
            label="Turn"
            value={position}
            max={duration}
            onChange={clock.seek}
            format={(value) => `${value.toFixed(2)} rows turned`}
          />
          <Pill onClick={() => setLayers(!layers)} pressed={layers}>
            Layers
          </Pill>
        </>
      }
    />
  )
}
