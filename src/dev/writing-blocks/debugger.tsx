import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, Pill, Scrub, guide, useFigureClock, useReducedMotionLive } from './kit'
import { at } from './spring-math'

const moveSpring = swiftui.snappy
const moveSpan = 1.2

/** A zigzag from `x0` to `x1` at height `y`: a spring's coil, as many turns whatever its length. */
function coil(x0: number, x1: number, y: number) {
  const turns = 10
  const points = [`${x0},${y}`]
  for (let i = 1; i < turns; i++)
    points.push(`${x0 + ((x1 - x0) * i) / turns},${y + (i % 2 ? -7 : 7)}`)
  points.push(`${x1},${y}`)
  return points.join(' ')
}

/**
 * A box moving and growing on a spring, with a playhead to scrub it and Play, and a Layers switch
 * that draws what's hidden: where it starts and lands, the spring pulling it, and its speed.
 * After Raphael Salaja's glass menu and genie debuggers.
 */
export function Debugger() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [layers, setLayers] = useState(true)
  const clock = useFigureClock(ref, { duration: moveSpan, autoplay: !reduced })
  const { value: p, velocity } = at(moveSpring, clock.t)
  const [from, to, y] = [70, 370, 96]
  const size = 56 * (0.6 + 0.4 * p)
  const x = from + (to - from) * p
  return (
    <Figure
      label="A box moving on a spring, with its hidden layers drawn"
      stageRef={ref}
      stage={
        <>
          <svg viewBox="0 0 480 176" className="block w-full" aria-hidden="true">
            {layers && (
              <g className={guide} fill="none" stroke="currentColor" strokeWidth={1.25}>
                <rect
                  x={from - 17}
                  y={y - 17}
                  width={34}
                  height={34}
                  rx={8}
                  strokeDasharray="4 4"
                  opacity={0.7}
                />
                <rect
                  x={to - 28}
                  y={y - 28}
                  width={56}
                  height={56}
                  rx={12}
                  strokeDasharray="4 4"
                  opacity={0.7}
                />
                <line x1={to} x2={to} y1={36} y2={156} strokeDasharray="2 4" />
                {Math.abs(to - x) > 6 && (
                  <polyline points={coil(x, to, y)} strokeLinejoin="round" />
                )}
                {Math.abs(velocity) > 0.02 && (
                  <g>
                    <line
                      x1={x}
                      x2={x + velocity * 28}
                      y1={y - size / 2 - 12}
                      y2={y - size / 2 - 12}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={x + velocity * 28}
                      cy={y - size / 2 - 12}
                      r={2.5}
                      fill="currentColor"
                    />
                  </g>
                )}
                <text x={to + 8} y={44} fill="currentColor" stroke="none" fontSize={13}>
                  target
                </text>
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
          <p className={cn('px-4 pb-3 text-xs text-neutral-500', figuresClass)}>
            {`t ${clock.t.toFixed(2)} s · x ${p.toFixed(3)} · speed ${velocity.toFixed(2)}/s`}
          </p>
        </>
      }
      controls={
        <>
          <Pill
            onClick={clock.playing ? clock.pause : clock.play}
            label={clock.playing ? 'Pause' : 'Play'}
          >
            {clock.playing ? (
              <IconPlayerPause size={14} stroke={2} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={14} stroke={2} aria-hidden="true" />
            )}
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
