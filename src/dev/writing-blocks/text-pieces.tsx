import type { PointerEvent } from 'react'
import { useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { springOf, springStep } from '#/lib/flight-springs'
import { spring } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { PlaceholderTag, SampleLink } from './kit'

// The text-level pieces of /dev/writing-blocks: a table, a number you drag, sources, a pull quote
// and an aside. All wording here is placeholder, not Imo's.

const lineup = [
  { name: 'Model A', tier: 'Large', versions: '3', effort: 'Low, Medium, High' },
  { name: 'Model B', tier: 'Medium', versions: '2', effort: 'Low, Medium, High' },
  { name: 'Model C', tier: 'Small', versions: '1', effort: 'None' },
] as const

/** A small table in the column, its figures tabular, scrolling sideways on a narrow screen. */
export function DataTable() {
  return (
    <figure aria-label="A placeholder lineup">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm leading-normal">
          <thead>
            <tr className="border-b border-black/8 text-xs text-neutral-500 dark:border-white/10">
              <th className="py-2 pr-4 font-semibold">Model</th>
              <th className="py-2 pr-4 font-semibold">Tier</th>
              <th className="py-2 pr-4 text-right font-semibold">Versions</th>
              <th className="py-2 font-semibold">Effort</th>
            </tr>
          </thead>
          <tbody>
            {lineup.map((row) => (
              <tr key={row.name} className="border-b border-black/4 dark:border-white/6">
                <td className="py-2 pr-4 font-medium text-neutral-900 dark:text-neutral-100">
                  {row.name}
                </td>
                <td className="py-2 pr-4">{row.tier}</td>
                <td className={cn('py-2 pr-4 text-right', figuresClass)}>{row.versions}</td>
                <td className="py-2">{row.effort}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}

/** When a spring of `response` seconds settles to within 0.1%, sampled every millisecond. */
function settleTime(response: number) {
  const s = springOf(spring(response))
  let settled = 0
  for (let t = 0; t <= 4; t += 0.001) if (1 - springStep(s, t).value > 0.001) settled = t
  return settled
}

/**
 * A number in a sentence you drag sideways (or step with the arrow keys) to change, the sentence
 * working out what follows from it, after Bret Victor's Tangle and Red Blob Games.
 */
export function ScrubNumber() {
  const [response, setResponse] = useState(0.5)
  const drag = useRef<{ x: number; from: number } | null>(null)
  const clamp = (value: number) => Math.min(1.5, Math.max(0.1, Math.round(value * 100) / 100))

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, from: response }
  }
  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return
    setResponse(clamp(drag.current.from + (event.clientX - drag.current.x) / 200))
  }
  return (
    <p>
      <PlaceholderTag />A spring with a response of{' '}
      <span className="relative inline-block">
        {/* The keyboard's and screen reader's way in: a range input, unseen. */}
        <input
          type="range"
          aria-label="Response in seconds"
          min={0.1}
          max={1.5}
          step={0.01}
          value={response}
          onChange={(event) => setResponse(clamp(Number(event.currentTarget.value)))}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          className={cn(
            'cursor-ew-resize touch-pan-y rounded-sm font-medium text-blue-600 underline decoration-dotted decoration-1 underline-offset-[0.25em] select-none peer-focus-visible:ring-1 peer-focus-visible:ring-focus-ring dark:text-blue-400',
            figuresClass,
          )}
        >
          {response.toFixed(2)} s
        </span>
      </span>{' '}
      and no bounce settles to within a thousandth of its target in{' '}
      <span className={cn('font-medium text-neutral-900 dark:text-neutral-100', figuresClass)}>
        {settleTime(response).toFixed(2)} s
      </span>
      .
    </p>
  )
}

/** A numbered note in the text, linking down to its source at the foot of the essay. */
export function Sources() {
  return (
    <>
      <p>
        <PlaceholderTag />
        Lorem ipsum dolor sit amet, as the guidelines put it
        <sup>
          <a
            href="#writing-blocks-source-1"
            className="ml-0.5 text-[0.75em] font-semibold text-blue-600 no-underline dark:text-blue-400"
          >
            1
          </a>
        </sup>
        , consectetur adipiscing elit, and the recordings show it too
        <sup>
          <a
            href="#writing-blocks-source-2"
            className="ml-0.5 text-[0.75em] font-semibold text-blue-600 no-underline dark:text-blue-400"
          >
            2
          </a>
        </sup>
        .
      </p>
      <ol className="mt-4 border-t border-black/8 pt-3 text-sm leading-normal dark:border-white/10">
        <li id="writing-blocks-source-1" className="flex gap-2">
          <span className={cn('text-neutral-500', figuresClass)}>1</span>
          <SampleLink href="https://developer.apple.com/design/human-interface-guidelines/materials">
            Apple, Materials
          </SampleLink>
        </li>
        <li id="writing-blocks-source-2" className="flex gap-2">
          <span className={cn('text-neutral-500', figuresClass)}>2</span>
          <SampleLink href="https://www.raphaelsalaja.com/work/apple">
            Raphael Salaja, The Apple Doesn’t Fall Far From the Tree
          </SampleLink>
        </li>
      </ol>
    </>
  )
}

/** A line of the essay lifted out and set large. */
export function PullQuote() {
  return (
    <blockquote className="py-4 text-xl leading-snug font-medium text-neutral-900 dark:text-neutral-100">
      <PlaceholderTag />
      Lorem ipsum dolor sit amet, consectetur adipiscing.
    </blockquote>
  )
}

/** A short side note set apart from the text, in the card's faint fill. */
export function Aside() {
  return (
    <aside className="rounded-2xl bg-black/4 px-4 py-3 text-sm leading-relaxed dark:bg-white/4">
      <PlaceholderTag />
      Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut
      labore.
    </aside>
  )
}
