import { useEffect, useId, useRef, useState } from 'react'

import { Figure } from '#/doohickeys/figures/kit'
import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

// The capture is drawn in a 480 by 248 box, of which a 340 by 218 window round the panel and the
// pill is shown, so the subject fills over half the capture's width; each pin sits on what its note is about (the pill's
// left cap, the panel's edge just above the pill, the edge where the rows fade), placed by its
// share of the box shown so it stays put as the capture scales, and drawn in HTML so it keeps its
// size (and its number stays legible) on a phone. On a column narrower than `cropBelow`, that
// window would shrink the pill to about the width of three pins, so the box shown is cropped
// tighter to the panel and the pill, which then draw larger still.
const full = { x: 70, y: 18, width: 340, height: 218 }
const cropped = { x: 110, y: 14, width: 260, height: 222 }
const cropBelow = 440

const callouts = [
  { x: 194, y: 205, text: 'Notice how the pill keeps its height as it opens.' },
  { x: 278, y: 176, text: 'Notice how the panel grows out of the pill, not the middle.' },
  { x: 150, y: 146, text: 'Notice how the rows past the edge fade rather than cut.' },
] as const

/** How a pin grows when its note is pointed at: SwiftUI's `.snappy`, sampled for CSS. */
const grow = cssSpring(swiftui.snappy)

/** A pin's and a note's number: iOS's system blue, white figures. */
const badge =
  'grid place-items-center rounded-full bg-blue-500 font-semibold text-white tabular-nums dark:bg-blue-400 dark:text-neutral-950'

/**
 * A still (or a recording) with numbered "notice how" callouts, after Rauno Freiberg's
 * interaction design essay. Pointing at a note marks its pin, and the other way round: the note
 * takes the row's fill and its pin grows, the others staying as they were, since they are the
 * figure's text. The capture sits 8 px inside the kit's stage, its corners 8 px so they nest in
 * the stage's 16.
 */
export function AnnotatedCapture() {
  const [active, setActive] = useState<number | null>(null)
  const id = useId().replace(/[^\w-]/g, '')
  const capture = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState(full)
  useEffect(() => {
    const element = capture.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setBox(entry.contentRect.width < cropBelow ? cropped : full),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <Figure
      label="A placeholder capture with numbered notes"
      className="p-2"
      stage={
        <div
          ref={capture}
          className="relative overflow-hidden rounded-lg bg-white ring-1 ring-black/6 dark:bg-neutral-800 dark:ring-white/6"
        >
          <svg
            viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
            className="block w-full"
            aria-hidden="true"
          >
            <defs>
              <clipPath id={`capture-panel-${id}`}>
                <rect x={150} y={48} width={180} height={128} rx={18} />
              </clipPath>
              <linearGradient
                id={`capture-fade-${id}`}
                x1={0}
                y1={48}
                x2={0}
                y2={176}
                gradientUnits="userSpaceOnUse"
              >
                <stop offset={0.55} stopColor="white" />
                <stop offset={1} stopColor="white" stopOpacity={0} />
              </linearGradient>
              <mask id={`capture-rows-${id}`}>
                <rect x={150} y={48} width={180} height={128} fill={`url(#capture-fade-${id})`} />
              </mask>
            </defs>
            <rect
              x={150}
              y={48}
              width={180}
              height={128}
              rx={18}
              className="fill-neutral-100 dark:fill-neutral-700"
            />
            <g clipPath={`url(#capture-panel-${id})`} mask={`url(#capture-rows-${id})`}>
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <rect
                  key={row}
                  x={172}
                  y={68 + row * 22}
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
              y={190}
              width={100}
              height={30}
              rx={15}
              className="fill-neutral-900 dark:fill-neutral-100"
            />
            {/* The pill's content, the same short neutral bar it carries in the other figures. */}
            <rect
              x={220}
              y={202}
              width={40}
              height={6}
              rx={3}
              className="fill-white/45 dark:fill-black/35"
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
                left: `${((callout.x - box.x) / box.width) * 100}%`,
                top: `${((callout.y - box.y) / box.height) * 100}%`,
              }}
            >
              <span
                className={cn(
                  badge,
                  'size-6 text-xs shadow-[0_1px_3px_rgb(0_0_0/0.2)] ring-2 ring-white transition-[scale] motion-reduce:transition-none dark:shadow-[0_1px_3px_rgb(0_0_0/0.4)] dark:ring-neutral-800',
                  active === index && 'scale-125',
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
          <span className="absolute top-2.5 left-2.5 rounded-full bg-black/5 px-2 text-[0.6875rem] leading-5 font-semibold text-neutral-500 backdrop-blur-[10px] dark:bg-white/8 dark:text-neutral-400">
            Placeholder capture
          </span>
        </div>
      }
      controls={
        <ol className="grid w-full gap-0.5 text-sm leading-normal">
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
                  active === index &&
                    'bg-black/4 text-neutral-900 dark:bg-white/5 dark:text-neutral-100',
                )}
              >
                <span className={cn(badge, 'mt-px size-5 shrink-0 text-[0.6875rem]')}>
                  {index + 1}
                </span>
                {callout.text}
              </button>
            </li>
          ))}
        </ol>
      }
    />
  )
}
