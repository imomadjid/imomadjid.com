import { useId, useState } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { stageFill } from './kit'

// The capture is drawn in a 480 by 280 box; each pin sits on the edge of what its note is about,
// placed by its share of that box so it stays put as the capture scales, and drawn in HTML so it
// keeps its size (and its number stays legible) on a phone.
const width = 480
const height = 280

const callouts = [
  { x: 290, y: 218, text: 'Notice how the pill keeps its height as it opens.' },
  { x: 330, y: 82, text: 'Notice how the panel grows out of the pill, not the middle.' },
  { x: 150, y: 180, text: 'Notice how the rows past the edge fade rather than cut.' },
] as const

/** How a pin grows when its note is pointed at: SwiftUI's `.snappy`, sampled for CSS. */
const grow = cssSpring(swiftui.snappy)

/** A pin's and a note's number: iOS's system blue, white figures. */
const badge =
  'grid place-items-center rounded-full bg-blue-500 font-semibold text-white tabular-nums dark:bg-blue-400 dark:text-neutral-950'

/**
 * A still (or a recording) with numbered "notice how" callouts, after Rauno Freiberg's
 * interaction design essay. Pointing at a note marks its pin, and the other way round.
 */
export function AnnotatedCapture() {
  const [active, setActive] = useState<number | null>(null)
  const id = useId().replace(/[^\w-]/g, '')
  return (
    <figure aria-label="A placeholder capture with numbered notes" className="py-6">
      <div className={cn('rounded-2xl p-3 sm:p-6', stageFill)}>
        <div className="relative overflow-hidden rounded-xl bg-white ring-1 ring-black/8 dark:bg-neutral-800 dark:ring-white/8">
          <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" aria-hidden="true">
            <defs>
              <clipPath id={`capture-panel-${id}`}>
                <rect x={150} y={64} width={180} height={140} rx={18} />
              </clipPath>
              <linearGradient
                id={`capture-fade-${id}`}
                x1={0}
                y1={64}
                x2={0}
                y2={204}
                gradientUnits="userSpaceOnUse"
              >
                <stop offset={0.55} stopColor="white" />
                <stop offset={1} stopColor="white" stopOpacity={0} />
              </linearGradient>
              <mask id={`capture-rows-${id}`}>
                <rect x={150} y={64} width={180} height={140} fill={`url(#capture-fade-${id})`} />
              </mask>
            </defs>
            <rect
              x={150}
              y={64}
              width={180}
              height={140}
              rx={18}
              className="fill-neutral-100 dark:fill-neutral-700"
            />
            <g clipPath={`url(#capture-panel-${id})`} mask={`url(#capture-rows-${id})`}>
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <rect
                  key={row}
                  x={172}
                  y={84 + row * 22}
                  width={row === 1 ? 136 : row % 2 ? 92 : 112}
                  height={10}
                  rx={5}
                  className={
                    row === 1 ? 'fill-neutral-500' : 'fill-neutral-300 dark:fill-neutral-600'
                  }
                />
              ))}
            </g>
            <rect
              x={190}
              y={218}
              width={100}
              height={30}
              rx={15}
              className="fill-neutral-900 dark:fill-neutral-100"
            />
          </svg>
          {callouts.map((callout, index) => (
            <span
              key={callout.text}
              aria-hidden="true"
              onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(index)}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
              className="absolute -translate-1/2 p-1.5"
              style={{
                left: `${(callout.x / width) * 100}%`,
                top: `${(callout.y / height) * 100}%`,
              }}
            >
              <span
                className={cn(
                  badge,
                  'size-6 text-xs shadow-[0_1px_3px_rgb(0_0_0/0.2)] ring-2 ring-white transition-[scale,opacity] motion-reduce:transition-none dark:shadow-[0_1px_3px_rgb(0_0_0/0.4)] dark:ring-neutral-800',
                  active === index && 'scale-125',
                  active !== null && active !== index && 'opacity-35',
                )}
                style={{
                  transitionDuration: `${grow.duration}s`,
                  transitionTimingFunction: grow.easing,
                }}
              >
                {index + 1}
              </span>
            </span>
          ))}
          <span className="absolute top-2.5 left-2.5 rounded-full bg-black/5 px-2 text-[0.6875rem] leading-5 font-semibold text-neutral-500 dark:bg-white/8 dark:text-neutral-400">
            Placeholder capture
          </span>
        </div>
      </div>
      <ol className="mt-3 grid gap-0.5 text-sm leading-normal">
        {callouts.map((callout, index) => (
          <li key={callout.text}>
            <button
              type="button"
              aria-pressed={active === index}
              onClick={() => setActive(active === index ? null : index)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(index)}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
              className={cn(
                'flex w-full cursor-default items-start gap-3 rounded-xl px-3 py-1.5 text-left transition-colors duration-180 outline-none focus-visible:ring-1 focus-visible:ring-focus-ring motion-reduce:transition-none',
                active === index
                  ? 'bg-black/4 text-neutral-900 dark:bg-white/5 dark:text-neutral-100'
                  : active !== null && 'text-neutral-400 dark:text-neutral-500',
              )}
            >
              <span
                className={cn(
                  badge,
                  'mt-px size-5 shrink-0 text-[0.6875rem] transition-opacity duration-180 motion-reduce:transition-none',
                  active !== null && active !== index && 'opacity-35',
                )}
              >
                {index + 1}
              </span>
              {callout.text}
            </button>
          </li>
        ))}
      </ol>
    </figure>
  )
}
