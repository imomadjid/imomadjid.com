import { IconVideoFilled } from '@tabler/icons-react'
import { useId, useRef, useState } from 'react'

import {
  Figure,
  PlayPause,
  Pill,
  guide,
  useFigureClock,
  useReducedMotionLive,
  dashed,
} from '#/doohickeys/figures/kit'
import { springOf, springStep } from '#/lib/flight-springs'
import { cn } from '#/lib/utils'

import { cameraDistance, drumLight, drumReach, drumScale, drumY, horizon } from './drum'
import { popover, popoverContent, wheelRow } from './scene'
import { detent, holdAt, snapSpring } from './wheel-motion'

// The essay's figure of the drum (src/doohickeys/writing.tsx): the effort wheel turning on it, as
// you see it on the left, and from the side on the right, where the camera's lines of sight run
// from each row's edges to the popover's face, so the rows squash and dim toward the top and
// bottom. All of it from the drum's own geometry (`drum.ts`) at the popover's sizes (`scene.ts`),
// with the drum bent all the way, as it is while a wheel turns.

/** Opus 5.5's efforts, top down (`models.ts`). */
const rows = ['Max', 'Extra high', 'High', 'Medium', 'Low'] as const

/**
 * How the figure turns the wheel, round and round: a row at a time, Medium down to Low, back up to
 * Max and down to Medium again, each a push of the scroll eased in and out over `push` seconds
 * after a rest of `rest`. Slow enough that the hold is whole (`holdAt`), so the wheel strains on
 * its row, lets go and snaps on to the next on its own spring, as the real one does on a slow turn.
 */
const route = [3, 4, 3, 2, 1, 0, 1, 2, 3]
const rest = 0.5
const push = 0.6
const duration = (route.length - 1) * (rest + push)

/** Where the scroll is `t` seconds into the loop, in rows. */
function scrollAt(t: number) {
  const move = Math.min(Math.floor(t / (rest + push)), route.length - 2)
  const into = Math.min(Math.max((t - move * (rest + push) - rest) / push, 0), 1)
  const eased = into * into * (3 - 2 * into)
  return route[move] + (route[move + 1] - route[move]) * eased
}

/**
 * Where the wheel shows, every 240th of a second round the loop: the scroll stepped through the
 * wheel's own `detent`, held as `holdAt` holds it at the scroll's speed, each click on to a row
 * eased in on `snapSpring`. Run round twice, keeping the second, so the loop starts as it ends.
 */
const turned = (() => {
  const rate = 240
  const count = Math.ceil(duration * rate)
  const snap = springOf(snapSpring)
  const out = new Float64Array(count + 1)
  let held = { row: route[0], lock: 0 }
  let shown = route[0]
  let from = shown
  // Long settled as it starts: a spring read at an infinite time is NaN.
  let since = -60
  let last = scrollAt(0)
  for (let lap = 0; lap < 2; lap++)
    for (let i = 0; i <= count; i++) {
      const t = (i / rate) % duration
      const scroll = scrollAt(t)
      const speed = Math.abs(scroll - last) * rate
      last = scroll
      const next = detent(scroll, held, holdAt(speed))
      const clock = lap * duration + i / rate
      if (next.held.row !== held.row) {
        from = shown
        since = clock
      }
      held = next.held
      shown = next.shown + (from - next.shown) * (1 - springStep(snap, clock - since).value)
      if (lap === 1) out[i] = shown
    }
  return (t: number) => {
    const at = (t / duration) * count
    const i = Math.min(Math.floor(at), count - 1)
    return out[i] + (out[i + 1] - out[i]) * (at - i)
  }
})()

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
/** The camera's icon, in drawing units: Tabler's video camera, flipped to face the drum, with the
 *  lines of sight meeting where its lens meets its body (15, 12 on Tabler's 24 grid). */
const cameraIcon = 22
/** How thick a row shows on the rim from the side. */
const rimWidth = 5
const lens = { x: (15 / 24) * cameraIcon, y: (12 / 24) * cameraIcon }
/** The middle and the foot of the camera's body (2 to 16 across, 5 to 19 down), from the lens. */
const body = { x: (6 / 24) * cameraIcon, bottom: (7 / 24) * cameraIcon }
/** Where the lines of sight stop, short of the lens's open end (6 units out from the lens). */
const sightEnd = camera - (6 / 24) * cameraIcon - 4
/** A line of sight from a point on the drum toward the lens, stopped at `sightEnd`. */
const sight = (point: { x: number; y: number }) => ({
  x: sightEnd,
  y: point.y + ((cy - point.y) * (sightEnd - point.x)) / (camera - point.x),
})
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
 * sight. It turns round and round while it's on screen, as a slow hand turns the real one, held and
 * snapping row to row; Play and Pause stop it, Layers shows or hides the lines of sight.
 */
export function DrumFigure() {
  const ref = useRef<HTMLDivElement>(null)
  const clipId = useId()
  const reduced = useReducedMotionLive()
  const [layers, setLayers] = useState(true)
  const clock = useFigureClock(ref, { duration, autoplay: !reduced, loop: true })
  const position = turned(clock.t)

  const shown = rows.flatMap((name, row) => {
    const angles = rowAngles(row, position)
    const top = clampToView(angles.top)
    const bottom = clampToView(angles.bottom)
    if (bottom - top < 1e-3 || Math.abs(angles.middle) > Math.PI) return []
    return [{ name, row, angles, top, bottom }]
  })

  // The rows on the drum's rim from the side, all but those right round the back.
  const rims = rows.flatMap((name, row) => {
    const angles = rowAngles(row, position)
    if (Math.abs(angles.middle) > Math.PI - 0.3) return []
    const lit = Math.abs(angles.middle) < horizon
    const opacity = lit ? 0.25 + 0.75 * drumLight(angles.middle) : 0.15
    return [{ name, d: arc(angles.top, angles.bottom), opacity }]
  })
  const rimMask = (fill: string) =>
    rims.map(({ name, d }) => (
      <path
        key={name}
        d={d}
        fill="none"
        stroke={fill}
        strokeWidth={rimWidth}
        strokeLinecap="round"
      />
    ))
  // What lies behind the rows: the drum's outline and, with Layers, the lines of sight.
  const behind = (
    <>
      <circle
        cx={centre}
        cy={cy}
        r={r}
        fill="none"
        strokeWidth={1.25}
        strokeDasharray="3 4"
        className="stroke-neutral-300 dark:stroke-neutral-600"
      />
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
                  <line
                    x1={point.x}
                    y1={point.y}
                    x2={sight(point).x}
                    y2={sight(point).y}
                    opacity={0.45}
                  />
                  <line x1={front.right + 6} x2={face} y1={y} y2={y} {...dashed} opacity={0.7} />
                </g>
              )
            }),
          )}
          <g transform={`translate(${camera} ${cy}) scale(-1 1)`}>
            <IconVideoFilled
              x={-lens.x}
              y={-lens.y}
              size={cameraIcon}
              stroke="none"
              aria-hidden="true"
            />
          </g>
        </g>
      )}
    </>
  )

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
              {/* Where the rows lie on the rim, to frost what's behind them, and everywhere else. */}
              <mask
                id={`${clipId}-rows`}
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={width}
                height={height}
              >
                {rimMask('white')}
              </mask>
              <mask
                id={`${clipId}-open`}
                maskUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={width}
                height={height}
              >
                <rect width={width} height={height} fill="white" />
                {rimMask('black')}
              </mask>
              <filter
                id={`${clipId}-frost`}
                x={0}
                y={0}
                width={width}
                height={height}
                filterUnits="userSpaceOnUse"
              >
                <feGaussianBlur stdDeviation={2} />
              </filter>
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

            {/* From the side: the drum and the lines of sight, sharp outside its rows, and seen
                frosted through them; then its rows on its rim, the lit ones the camera sees. */}
            <g mask={`url(#${clipId}-open)`}>{behind}</g>
            <g mask={`url(#${clipId}-rows)`}>
              <g filter={`url(#${clipId}-frost)`}>{behind}</g>
            </g>
            {rims.map(({ name, d, opacity }) => (
              <path
                key={name}
                d={d}
                fill="none"
                strokeWidth={rimWidth}
                strokeLinecap="round"
                opacity={opacity}
                className="stroke-neutral-900 dark:stroke-neutral-100"
              />
            ))}
          </svg>
          {layers && (
            <span
              aria-hidden="true"
              className={cn(label, guide, '-translate-x-1/2')}
              style={{
                left: `${((camera + body.x) / width) * 100}%`,
                top: `${((cy + body.bottom + 4) / height) * 100}%`,
              }}
            >
              camera
            </span>
          )}
        </div>
      }
      controls={
        <>
          <PlayPause playing={clock.playing} onPlay={clock.play} onPause={clock.pause} />

          <Pill onClick={() => setLayers(!layers)} pressed={layers}>
            Layers
          </Pill>
        </>
      }
    />
  )
}
