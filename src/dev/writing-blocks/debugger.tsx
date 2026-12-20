import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { iconShown, iconSwap } from '#/lib/icon-swap'
import { spring } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Figure, Pill, Scrub, guide, useFigureClock, useReducedMotionLive } from './kit'
import { at, settleOf } from './spring-math'

// SwiftUI's snappy shape (a 0.15 bounce) at 0.8 s, not its 0.5 s: slow enough that the move fills
// most of the timeline, so the playhead has room to scrub through it. The timeline runs to where it
// settles, rounded up to the next tenth, so it ends at rest with a short hold on the landing.
const moveSpring = spring(0.8, 0.15)
const moveSpan = Math.ceil(settleOf(moveSpring) * 10) / 10

// The drawing's own units: 480 x 192 on a wide column, which the stage scales up to its width. A
// narrower column draws it 1:1 at its own width instead, with the start and target moved in, so on
// a phone the box, the coil and the dots keep their size and only the travel is shorter. Labels are
// HTML placed by their share of the drawing, so they stay 11 px whatever its scale.
const [wide, height] = [480, 192]
/** The box's centre line, and the row under it where its place every 50 ms is dotted. */
const [y, trailY] = [82, 150]
/** The box grows from 60% to its full 56 px on the way. */
const full = 56
const sizeAt = (p: number) => full * (0.6 + 0.4 * p)
/** The speed arrow's length per unit of progress a second, at the wide drawing's 296 of travel. */
const arrowScale = 40 / 296
/** The start and target's drop lines run from here down to the trail; their labels sit above. */
const markTop = 34
/** The speed arrow's lane: above the box, and 8 clear of the target outline's top (at 50) even
 *  with its 4.5 head, so the arrow never runs into the outline as the box nears it. */
const arrowY = y - (full + 8) / 2 - 8 - 4.5

/** Where the box starts and lands in a drawing `width` across: 72 and 368 at 480, and in from
 *  each side in step on a narrower one, the target keeping room past it for the speed arrow. */
function geometry(width: number) {
  const k = (wide - width) / (wide - 320)
  const from = 72 - 20 * k
  const to = width - 112 + 24 * k
  const places = Array.from({ length: Math.round(moveSpan / 0.05) + 1 }, (_, i) => {
    const p = at(moveSpring, i * 0.05).value
    return from + (to - from) * p
  })
  // As it settles the places bunch up under a dot's width apart and smear into a bar, so a place
  // closer than `gap` to the last one drawn, or to the target's dot, is left out: the trail still
  // closes up there, each dot clear of the next.
  const gap = 6
  const trail: number[] = []
  let last = -Infinity
  for (const tx of places) {
    if (Math.abs(to - tx) < gap || Math.abs(tx - last) < gap) continue
    trail.push(tx)
    last = tx
  }
  trail.push(to)
  return { width, from, to, trail }
}

/** The drawing's width: the column's own below 480 (never under 320), so it draws 1:1 there. A
 *  ResizeObserver reports before paint, so the first frame is drawn at the right size. */
function useDrawingWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(wide)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(320, Math.min(wide, Math.round(entry.contentRect.width)))),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/** A zigzag from `x0` to `x1` at height `y`: a spring's coil, as many turns whatever its length. */
function coil(x0: number, x1: number, y: number) {
  const turns = 12
  const points = [`${x0},${y}`]
  for (let i = 1; i < turns; i++)
    points.push(`${x0 + ((x1 - x0) * i) / turns},${y + (i % 2 ? -6 : 6)}`)
  points.push(`${x1},${y}`)
  return points.join(' ')
}

/** A rounded outline around a box of `size` at `x`, 4 px clear of it, so a box sitting in it
 *  doesn't hide its dashes. */
function slot(x: number, size: number) {
  const s = size + 8
  return { x: x - s / 2, y: y - s / 2, width: s, height: s, rx: s * 0.26 }
}

/** A number with a true minus and a figure space for its plus, so the column never jumps. */
const signed = (value: number, digits: number) =>
  `${value < -0.005 ? '−' : '\u2007'}${Math.abs(value).toFixed(digits)}`

const atY = (v: number) => `${(v / height) * 100}%`

const label = tw(
  'pointer-events-none absolute text-[0.6875rem] leading-4 font-medium whitespace-nowrap',
)

/**
 * A box moving and growing on a spring, with a playhead to scrub it and Play, and a Layers switch
 * that draws what's hidden: where it starts and lands, the spring pulling it, its speed, and where
 * it was every 50 ms. After Raphael Salaja's glass menu and genie debuggers.
 */
export function Debugger() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [layers, setLayers] = useState(true)
  const clock = useFigureClock(ref, { duration: moveSpan, autoplay: !reduced })
  const drawingRef = useRef<HTMLDivElement>(null)
  const drawingWidth = useDrawingWidth(drawingRef)
  const { width, from, to, trail } = useMemo(() => geometry(drawingWidth), [drawingWidth])
  const at01 = (x: number) => `${(x / width) * 100}%`
  const { value: p, velocity } = at(moveSpring, clock.t)
  const size = sizeAt(p)
  const x = from + (to - from) * p
  // The speed arrow, above the box from its centre: 40 per unit a second on the wide drawing, and
  // in step with the travel on a narrower one, so it reads as the same speed.
  const arrow = velocity * (to - from) * arrowScale
  const head = Math.sign(arrow) * 6
  return (
    <Figure
      label="A box moving on a spring, with its hidden layers drawn"
      stageRef={ref}
      stage={
        <>
          <div ref={drawingRef} className="relative">
            <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" aria-hidden="true">
              {layers && (
                <g className={guide} fill="none" stroke="currentColor" strokeWidth={1.25}>
                  {/* The trail's track: a faint rail the dots sit on. It belongs to the trail, so
                      it goes with the layers: with them off the box is left alone on the stage,
                      not over a line that never meets it. */}
                  <line
                    x1={from - full / 2}
                    x2={to + full / 2}
                    y1={trailY}
                    y2={trailY}
                    strokeLinecap="round"
                    className="stroke-black/8 dark:stroke-white/10"
                  />
                  <rect {...slot(from, sizeAt(0))} strokeDasharray="4 3" opacity={0.8} />
                  <rect {...slot(to, full)} strokeDasharray="4 3" opacity={0.8} />
                  {/* Each drop line stops at its slot and picks up below it, so the empty start
                      slot reads like the target's, where the box would hide the line anyway. */}
                  {[slot(from, sizeAt(0)), slot(to, full)].map((s) => {
                    const mx = s.x + s.width / 2
                    return [
                      [markTop, s.y - 3],
                      [s.y + s.height + 3, trailY - 10],
                    ].map(([y1, y2]) => (
                      <line
                        key={`${mx}-${y1}`}
                        x1={mx}
                        x2={mx}
                        y1={y1}
                        y2={y2}
                        strokeDasharray="1 4"
                        strokeLinecap="round"
                        strokeWidth={1.5}
                      />
                    ))
                  })}
                  {Math.abs(to - x) > 6 && (
                    <polyline points={coil(x, to, y)} strokeLinejoin="round" opacity={0.9} />
                  )}
                  {Math.abs(arrow) > 10 && (
                    <g strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}>
                      <line x1={x} x2={x + arrow - head * 0.5} y1={arrowY} y2={arrowY} />
                      <path
                        d={`M ${x + arrow - head} ${arrowY - 4.5} L ${x + arrow} ${arrowY} L ${x + arrow - head} ${arrowY + 4.5} Z`}
                        fill="currentColor"
                      />
                    </g>
                  )}
                  <g stroke="none" fill="currentColor">
                    {trail.map((tx, i) => (
                      <circle key={i} cx={tx} cy={trailY} r={2.5} opacity={0.5} />
                    ))}
                    <circle cx={x} cy={trailY} r={3.5} />
                  </g>
                </g>
              )}
              <rect
                x={x - size / 2}
                y={y - size / 2}
                width={size}
                height={size}
                rx={size * 0.22}
                className="fill-neutral-900 dark:fill-neutral-100"
              />
            </svg>
            {layers && (
              <div aria-hidden="true" className={guide}>
                {/* Each centred over its drop line's top, above the speed arrow's lane, so the
                    arrow never runs into them. */}
                <span
                  className={cn(label, '-translate-x-1/2')}
                  style={{ left: at01(from), top: atY(6) }}
                >
                  start
                </span>
                <span
                  className={cn(label, '-translate-x-1/2')}
                  style={{ left: at01(to), top: atY(6) }}
                >
                  target
                </span>
                <span
                  className={cn(label, 'text-neutral-500 dark:text-neutral-400')}
                  style={{ left: at01(from - 3), top: atY(trailY + 8) }}
                >
                  every 50 ms
                </span>
              </div>
            )}
          </div>
          <dl
            className={cn(
              'grid grid-cols-3 border-t border-black/6 text-xs dark:border-white/8',
              figuresClass,
            )}
          >
            {[
              ['time', `${clock.t.toFixed(2)} s`],
              ['progress', p.toFixed(2)],
              ['speed', `${signed(velocity, 2)} /s`],
            ].map(([name, value]) => (
              <div
                key={name}
                className="flex items-baseline justify-between gap-2 px-3 py-2.5 not-first:border-l not-first:border-black/6 sm:px-4 dark:not-first:border-white/8"
              >
                <dt className="text-neutral-500 dark:text-neutral-400">{name}</dt>
                <dd className="font-medium text-neutral-900 dark:text-neutral-100">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      }
      controls={
        <>
          <Pill
            onClick={clock.playing ? clock.pause : clock.play}
            label={clock.playing ? 'Pause' : 'Play'}
          >
            <span className="relative grid size-4 place-items-center">
              <span className={cn(iconSwap, 'inset-0 translate-x-px', !clock.playing && iconShown)}>
                <IconPlayerPlayFilled aria-hidden="true" />
              </span>
              <span className={cn(iconSwap, 'inset-0', clock.playing && iconShown)}>
                <IconPlayerPauseFilled aria-hidden="true" />
              </span>
            </span>
          </Pill>
          <Scrub label="Time" value={clock.t} max={moveSpan} onChange={clock.seek} />
          <Pill onClick={() => setLayers(!layers)} pressed={layers}>
            Layers
          </Pill>
        </>
      }
    />
  )
}
