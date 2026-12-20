import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import { useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { iconShown, iconSwap } from '#/lib/icon-swap'
import { swiftui } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Figure, Pill, Scrub, guide, useFigureClock, useReducedMotionLive } from './kit'
import { at } from './spring-math'

const moveSpring = swiftui.snappy
const moveSpan = 1.2

// The drawing's own units: a 480 x 192 viewBox the stage scales to its width, so a point's place
// in it is also its place, as a share, in the stage. Labels are HTML placed by that share, so they
// stay 11 px on a phone where the drawing is drawn at 0.7.
const [width, height] = [480, 192]
const [from, to, y] = [72, 368, 82]
/** The row under the box where its place every 50 ms is dotted, the spring's rhythm. */
const trailY = 150
/** The box grows from 60% to its full 56 px on the way. */
const full = 56
const sizeAt = (p: number) => full * (0.6 + 0.4 * p)
const trail = Array.from({ length: Math.round(moveSpan / 0.05) + 1 }, (_, i) => {
  const p = at(moveSpring, i * 0.05).value
  return from + (to - from) * p
})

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

const at01 = (x: number) => `${(x / width) * 100}%`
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
  const { value: p, velocity } = at(moveSpring, clock.t)
  const size = sizeAt(p)
  const x = from + (to - from) * p
  // The speed arrow: 28 px per unit a second, above the box, from its centre.
  const arrow = velocity * 28
  const arrowY = y - size / 2 - 12
  const head = Math.sign(arrow) * 6
  return (
    <Figure
      label="A box moving on a spring, with its hidden layers drawn"
      stageRef={ref}
      stage={
        <>
          <div className="relative">
            <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" aria-hidden="true">
              {layers && (
                <g className={guide} fill="none" stroke="currentColor" strokeWidth={1.25}>
                  <rect {...slot(from, sizeAt(0))} strokeDasharray="4 3" opacity={0.8} />
                  <rect {...slot(to, full)} strokeDasharray="4 3" opacity={0.8} />
                  <line
                    x1={to}
                    x2={to}
                    y1={24}
                    y2={trailY - 10}
                    strokeDasharray="1 4"
                    strokeLinecap="round"
                    strokeWidth={1.5}
                  />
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
                <span
                  className={cn(label, '-translate-x-1/2')}
                  style={{ left: at01(from), top: atY(y + sizeAt(0) / 2 + 10) }}
                >
                  start
                </span>
                <span className={label} style={{ left: at01(to + 8), top: atY(20) }}>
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
              ['value', p.toFixed(3)],
              ['speed', `${signed(velocity, 2)}/s`],
            ].map(([name, value]) => (
              <div
                key={name}
                className="flex items-baseline justify-between gap-2 px-4 py-2.5 not-first:border-l not-first:border-black/6 dark:not-first:border-white/8"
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
