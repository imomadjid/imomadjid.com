import { useState } from 'react'

import { cn } from '#/lib/utils'

import { guide } from './kit'

const callouts = [
  { x: 240, y: 214, text: 'Notice how the pill keeps its height as it opens.' },
  { x: 330, y: 92, text: 'Notice how the panel grows out of the pill, not the middle.' },
  { x: 150, y: 128, text: 'Notice how the rows past the edge fade rather than cut.' },
] as const

/**
 * A still (or a recording) with numbered "notice how" callouts, after Rauno Freiberg's
 * interaction design essay. Pointing at a note marks its pin, and the other way round.
 */
export function AnnotatedCapture() {
  const [active, setActive] = useState<number | null>(null)
  return (
    <figure aria-label="A placeholder capture with numbered notes" className="py-6">
      <div className="relative overflow-hidden rounded-2xl bg-black/4 dark:bg-white/4">
        <svg viewBox="0 0 480 260" className="block w-full" aria-hidden="true">
          <rect
            x={24}
            y={20}
            width={432}
            height={224}
            rx={14}
            className="fill-white stroke-black/8 dark:fill-neutral-800 dark:stroke-white/10"
          />
          <rect
            x={150}
            y={60}
            width={180}
            height={124}
            rx={18}
            className="fill-neutral-100 dark:fill-neutral-700"
          />
          {[0, 1, 2, 3].map((row) => (
            <rect
              key={row}
              x={174}
              y={80 + row * 24}
              width={row === 1 ? 132 : 100}
              height={10}
              rx={5}
              className={row === 1 ? 'fill-neutral-500' : 'fill-neutral-300 dark:fill-neutral-600'}
              opacity={row === 3 ? 0.4 : 1}
            />
          ))}
          <rect
            x={190}
            y={198}
            width={100}
            height={30}
            rx={15}
            className="fill-neutral-900 dark:fill-neutral-100"
          />
          {callouts.map((callout, index) => (
            <g
              key={callout.text}
              className={cn('transition-opacity duration-200', guide)}
              opacity={active === null || active === index ? 1 : 0.35}
            >
              <circle cx={callout.x} cy={callout.y} r={11} className="fill-current" />
              <text
                x={callout.x}
                y={callout.y + 4}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                className="fill-white"
              >
                {index + 1}
              </text>
            </g>
          ))}
        </svg>
        <span className="absolute right-3 bottom-3 rounded-full bg-black/6 px-2.5 py-0.5 text-xs text-neutral-500 dark:bg-white/8">
          Placeholder capture
        </span>
      </div>
      <ol className="mt-3 grid gap-1 text-sm leading-normal">
        {callouts.map((callout, index) => (
          <li key={callout.text}>
            <button
              type="button"
              aria-pressed={active === index}
              onClick={() => setActive(active === index ? null : index)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(index)}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
              className={cn(
                'flex w-full cursor-default gap-2 rounded-lg px-2 py-1 text-left outline-none focus-visible:ring-1 focus-visible:ring-focus-ring',
                active === index && 'bg-black/4 dark:bg-white/4',
              )}
            >
              <span className={cn('font-semibold', guide)}>{index + 1}</span>
              {callout.text}
            </button>
          </li>
        ))}
      </ol>
    </figure>
  )
}
