import type { PointerEvent } from 'react'
import { useCallback, useRef, useState } from 'react'

import { PlaceholderTag, SampleLink } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { springOf, springStep } from '#/lib/flight-springs'
import { spring } from '#/lib/transition'
import { cn } from '#/lib/utils'

// The text-level pieces of /dev/writing-blocks: a table, a number you drag, sources, a pull quote
// and an aside. All wording here is placeholder, not Imo's.

const lineup = [
  { name: 'Model A', tier: 'Large', versions: '3', effort: 'Low, Medium, High' },
  { name: 'Model B', tier: 'Medium', versions: '2', effort: 'Low, Medium, High' },
  { name: 'Model C', tier: 'Small', versions: '1', effort: 'None' },
] as const

/**
 * A small table in the column, its figures tabular. It fits a phone's column, its last column
 * wrapping; only if it still can't does it scroll sideways, and while it runs past an edge, that
 * edge fades, so it reads as more to scroll rather than cut off.
 */
export function DataTable() {
  const [edges, setEdges] = useState({ start: false, end: false })
  const measure = (element: HTMLDivElement) => {
    const { scrollLeft, scrollWidth, clientWidth } = element
    const next = { start: scrollLeft > 1, end: scrollLeft + clientWidth < scrollWidth - 1 }
    setEdges((now) => (now.start === next.start && now.end === next.end ? now : next))
  }
  const scroller = useCallback((element: HTMLDivElement | null) => {
    if (!element) return
    const observer = new ResizeObserver(() => measure(element))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const fade = '1.5rem'
  const mask = `linear-gradient(to right, ${edges.start ? 'transparent' : 'black'}, black ${fade}, black calc(100% - ${fade}), ${edges.end ? 'transparent' : 'black'})`
  return (
    <figure aria-label="A placeholder lineup">
      <div
        ref={scroller}
        onScroll={(event) => measure(event.currentTarget)}
        className="overflow-x-auto overscroll-x-contain"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        <table className="w-full text-left text-sm leading-normal">
          <thead>
            <tr className="border-b border-black/8 text-[0.8125rem] text-neutral-500 dark:border-white/10">
              <th className="pt-0 pr-3 pb-2 font-medium whitespace-nowrap sm:pr-4">Model</th>
              <th className="pt-0 pr-3 pb-2 font-medium sm:pr-4">Tier</th>
              <th className="pt-0 pr-4 pb-2 text-right font-medium sm:pr-6">Versions</th>
              <th className="pt-0 pb-2 font-medium">Effort</th>
            </tr>
          </thead>
          <tbody>
            {lineup.map((row) => (
              <tr
                key={row.name}
                className="border-b border-black/5 last:border-b-0 dark:border-white/6"
              >
                <td className="py-2.5 pr-3 align-baseline font-medium whitespace-nowrap text-neutral-900 sm:pr-4 dark:text-neutral-100">
                  {row.name}
                </td>
                <td className="py-2.5 pr-3 align-baseline sm:pr-4">{row.tier}</td>
                <td className={cn('py-2.5 pr-4 text-right align-baseline sm:pr-6', figuresClass)}>
                  {row.versions}
                </td>
                <td className="py-2.5 align-baseline text-pretty">{row.effort}</td>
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
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ x: number; from: number } | null>(null)
  const clamp = (value: number) => Math.min(1.5, Math.max(0.1, Math.round(value * 100) / 100))

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, from: response }
    setDragging(true)
  }
  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (!drag.current) return
    setResponse(clamp(drag.current.from + (event.clientX - drag.current.x) / 200))
  }
  const onPointerEnd = () => {
    drag.current = null
    setDragging(false)
  }
  return (
    <p>
      <PlaceholderTag />A spring with a response{' '}
      {/* The value is kept on the line with the word before it, so the chip never starts a line,
          where its fill would hang past the column and push its figures in from the text edge. */}
      <span className="whitespace-nowrap">
        of{' '}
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
          {/* Coloured like the quantity it is rather than underlined like a link, on a faint fill
            that says it can be moved (darker under the pointer and while held), with a hit area
            taller than the line. */}
          <span
            aria-hidden="true"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            className={cn(
              "relative cursor-ew-resize touch-pan-y rounded-md bg-blue-500/8 px-1 py-0.5 font-semibold text-blue-600 transition-colors duration-180 select-none peer-focus-visible:ring-1 peer-focus-visible:ring-focus-ring peer-focus-visible:ring-inset before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:bg-blue-500/14 motion-reduce:transition-none dark:bg-blue-400/10 dark:text-blue-400 dark:hover:bg-blue-400/16",
              dragging && 'bg-blue-500/18 dark:bg-blue-400/22',
              figuresClass,
            )}
          >
            {response.toFixed(2)} s
          </span>
        </span>
      </span>{' '}
      and no bounce settles to within a thousandth of its target in{' '}
      <span className={cn('font-semibold text-neutral-900 dark:text-neutral-100', figuresClass)}>
        {settleTime(response).toFixed(2)} s
      </span>
      .
    </p>
  )
}

const sources = [
  {
    href: 'https://developer.apple.com/design/human-interface-guidelines/materials',
    title: 'Materials',
    by: 'Apple',
  },
  {
    href: 'https://www.raphaelsalaja.com/work/apple',
    title: 'The Apple Doesn’t Fall Far From the Tree',
    by: 'Raphael Salaja',
  },
] as const

/**
 * A note's number in the sentence: small and raised without opening up the line, a blue figure
 * whose box hugs it, so it sits as tight to its word as to the punctuation after it. Under the
 * pointer a faint circle is drawn round it, centred on the figure rather than sizing its box;
 * keyboard focus rings the figure's own box. Its hit area grows past the glyph to a finger's size.
 */
function NoteMark({ number }: { number: number }) {
  return (
    <a
      href={`#writing-blocks-source-${number}`}
      aria-label={`Source ${number}`}
      className={cn(
        "relative -top-[0.45em] rounded-sm px-px align-baseline text-[0.6875rem] leading-none font-semibold text-blue-600 no-underline outline-none before:absolute before:-inset-2 before:content-[''] after:pointer-events-none after:absolute after:top-1/2 after:left-1/2 after:size-4 after:-translate-1/2 after:rounded-full after:bg-blue-500/12 after:opacity-0 after:transition-opacity after:duration-180 after:content-[''] hover:after:opacity-100 focus-visible:ring-1 focus-visible:ring-focus-ring motion-reduce:after:transition-none dark:text-blue-300 dark:after:bg-blue-400/18",
        figuresClass,
      )}
    >
      {number}
    </a>
  )
}

/** A numbered note in the text, linking down to its source at the foot of the essay. */
export function Sources() {
  return (
    <>
      <p>
        <PlaceholderTag />
        Lorem ipsum dolor sit amet, as the guidelines put it
        <NoteMark number={1} />, consectetur adipiscing elit, and the recordings show it too
        <NoteMark number={2} />.
      </p>
      <ol className="mt-5 grid gap-1 border-t border-black/8 pt-3 text-sm leading-normal dark:border-white/10">
        {sources.map((source, index) => (
          <li
            key={source.href}
            id={`writing-blocks-source-${index + 1}`}
            className="-mx-2 flex scroll-mt-24 gap-3 rounded-lg px-2 py-1 transition-colors duration-500 target:bg-blue-500/8 motion-reduce:transition-none dark:target:bg-blue-400/10"
          >
            <span className={cn('w-3 shrink-0 text-right text-neutral-400', figuresClass)}>
              {index + 1}
            </span>
            <span>
              <SampleLink href={source.href}>{source.title}</SampleLink>
              <span className="text-neutral-500">, {source.by}</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

/**
 * A line of the essay lifted out and set large, its opening quote hung in the margin at about
 * three times the line's size, faint, its top on the cap height. No closing quote, which reads as
 * a stray mark after the full stop; and none on a phone, whose gutter is too narrow to hang it in.
 */
export function PullQuote() {
  return (
    <figure className="py-4">
      <PlaceholderTag />
      <blockquote className="relative mt-3 text-[1.375rem] leading-[1.4] font-medium tracking-[-0.01em] text-balance text-neutral-900 dark:text-neutral-100">
        <span
          aria-hidden="true"
          className="absolute top-0 right-full pr-[0.04em] text-[4rem] leading-none text-neutral-300 select-none max-sm:hidden dark:text-neutral-600"
        >
          “
        </span>
        Lorem ipsum dolor sit amet, consectetur adipiscing.
      </blockquote>
    </figure>
  )
}

/** A short side note set apart from the text, in the card's faint fill. */
export function Aside() {
  return (
    <aside className="rounded-2xl bg-black/4 p-4 text-sm leading-relaxed text-pretty sm:px-5 dark:bg-white/4">
      <PlaceholderTag />
      Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut
      labore.
    </aside>
  )
}
