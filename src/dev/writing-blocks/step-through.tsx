import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { LazyMotion, domAnimation, m } from 'motion/react'
import { useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, Pill, Segmented, guide, ink, useReducedMotionLive } from './kit'

/** A sketch of a detent wheel's turn onto the next row, in rows of scroll and of wheel. */
const moments = [
  { label: '1', name: 'Rest', scroll: 0, shown: 0, lean: 0, note: 'The wheel sits on its row.' },
  {
    label: '2',
    name: 'Strain',
    scroll: 0.4,
    shown: 0.18,
    lean: 4,
    note: 'The scroll runs ahead; the wheel follows less than half as far.',
  },
  {
    label: '3',
    name: 'Break away',
    scroll: 0.58,
    shown: 0.26,
    lean: 6,
    note: 'Past the midpoint, the hold lets go.',
  },
  {
    label: '4',
    name: 'Click',
    scroll: 0.62,
    shown: 1,
    lean: 6,
    note: 'The wheel snaps onto the next row, with a tick.',
  },
  {
    label: '5',
    name: 'Settle',
    scroll: 1,
    shown: 1,
    lean: 0,
    note: 'The scroll catches up and the lean springs back.',
  },
] as const

/** One row of the wheel, and of the scroll beside it. */
const pitch = 36
/** A row above the one it rests on, so the wheel reads as a drum turning, not a list's top. */
const rows = ['Row 1', 'Row 2', 'Row 3', 'Row 4', 'Row 5', 'Row 6']
const restRow = 1
/** The scroll's track: 160 px, its rows' ticks spread evenly about the middle. */
const track = 160
const ticks = [-1.5, -0.5, 0.5, 1.5].map((at) => track / 2 + at * pitch)

/** A column's name over its value in rows, under the column. */
function Reading({ name, rows }: { name: string; rows: number }) {
  return (
    <span className="flex flex-col items-center text-xs leading-4">
      <span className="text-neutral-500 dark:text-neutral-400">{name}</span>
      <span className={cn('font-medium text-neutral-900 dark:text-neutral-100', figuresClass)}>
        {rows.toFixed(2)} {rows === 1 ? 'row' : 'rows'}
      </span>
    </span>
  )
}

/**
 * A gesture as numbered moments you step through, on a sketch of a wheel: the scroll on the
 * left, what the wheel shows on the right, inside a popover that leans. Each moment's name and
 * sentence are the figure's caption, under the controls.
 */
export function StepThrough() {
  const reduced = useReducedMotionLive()
  const [step, setStep] = useState(0)
  const moment = moments[step]
  const shown = restRow + moment.shown
  // The click is a release, so it lands with a little bounce; the rest move into place on
  // `.smooth` (DESIGN.md, How the site applies it).
  const quick = reduced ? { duration: 0 } : toMotion(spring(0.2, 0.1))
  const slow = reduced ? { duration: 0 } : toMotion(swiftui.smooth)
  const fade = reduced ? { duration: 0.12 } : { duration: 0.18, ease: [0.23, 1, 0.32, 1] as const }
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A wheel's turn onto the next row in five moments"
        stage={
          <div className="flex h-72 items-center justify-center gap-12 sm:gap-16">
            <div className="flex flex-col items-center gap-3">
              <div
                className="relative w-1.5 rounded-full bg-black/10 dark:bg-white/12"
                style={{ height: track }}
              >
                {ticks.map((top) => (
                  <span
                    key={top}
                    className="absolute left-1/2 h-px w-3.5 -translate-x-1/2 bg-black/25 dark:bg-white/30"
                    style={{ top }}
                  />
                ))}
                <m.span
                  className={cn(
                    'absolute top-0 left-1/2 -mt-2 -ml-2 size-4 rounded-full shadow-[0_0_0_3px_var(--surface-1)]',
                    ink,
                  )}
                  initial={false}
                  animate={{ y: ticks[1] + moment.scroll * pitch }}
                  transition={slow}
                />
              </div>
              <Reading name="Scroll" rows={moment.scroll} />
            </div>
            <div className="flex flex-col items-center gap-3">
              <m.div
                className="relative w-36 overflow-hidden rounded-[1.25rem] bg-white shadow-[0_4px_16px_rgb(0_0_0/0.08)] ring-1 ring-black/8 dark:bg-neutral-800 dark:shadow-[0_4px_16px_rgb(0_0_0/0.4)] dark:ring-white/10"
                style={{ height: track }}
                initial={false}
                animate={{ y: -moment.lean }}
                transition={slow}
              >
                {/* The band the chosen row rests in: the card's radius less its 8 px inset. */}
                <span className="absolute inset-x-2 top-1/2 h-9 -translate-y-1/2 rounded-xl bg-black/5 dark:bg-white/8" />
                <div className="absolute inset-0 mask-[linear-gradient(transparent_6%,black_36%,black_64%,transparent_94%)]">
                  <m.div
                    className="absolute inset-x-0 top-1/2"
                    initial={false}
                    animate={{ y: -pitch / 2 - shown * pitch }}
                    transition={quick}
                  >
                    {rows.map((row, index) => (
                      <span
                        key={row}
                        className={cn(
                          'flex h-9 items-center justify-center text-sm transition-colors duration-200 motion-reduce:transition-none',
                          index === Math.round(shown)
                            ? 'font-medium text-neutral-900 dark:text-neutral-100'
                            : 'text-neutral-400 dark:text-neutral-500',
                        )}
                      >
                        {row}
                      </span>
                    ))}
                  </m.div>
                </div>
                <m.span
                  aria-hidden={step !== 3}
                  className={cn(
                    'absolute top-2 right-2 rounded-full bg-blue-500/10 px-1.5 text-[0.6875rem] leading-4 font-semibold dark:bg-blue-400/15',
                    guide,
                  )}
                  initial={false}
                  animate={{ opacity: step === 3 ? 1 : 0, scale: step === 3 || reduced ? 1 : 0.8 }}
                  transition={fade}
                >
                  tick
                </m.span>
              </m.div>
              <Reading name="Wheel" rows={moment.shown} />
            </div>
          </div>
        }
        controls={
          <>
            <Pill
              onClick={() => setStep(Math.max(0, step - 1))}
              label="Previous moment"
              disabled={step === 0}
            >
              <IconChevronLeft stroke={2} aria-hidden="true" />
            </Pill>
            <Segmented
              legend="Moment"
              options={moments.map((each, index) => ({ value: String(index), label: each.label }))}
              value={String(step)}
              onChange={(value) => setStep(Number(value))}
            />
            <Pill
              onClick={() => setStep(Math.min(moments.length - 1, step + 1))}
              label="Next moment"
              disabled={step === moments.length - 1}
            >
              <IconChevronRight stroke={2} aria-hidden="true" />
            </Pill>
          </>
        }
        caption={
          // Three lines are kept on a phone and two wider, so the controls above never move.
          <span aria-live="polite" className="block min-h-15 sm:min-h-10">
            <m.span
              key={step}
              className="block"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={fade}
            >
              <span className="font-medium text-neutral-900 dark:text-neutral-100">
                <span className={figuresClass}>{moment.label}</span> · {moment.name}
              </span>
              <span className="block text-neutral-500 dark:text-neutral-400">{moment.note}</span>
            </m.span>
          </span>
        }
      />
    </LazyMotion>
  )
}
