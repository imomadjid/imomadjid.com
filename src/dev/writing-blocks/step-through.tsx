import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { LazyMotion, domAnimation, m } from 'motion/react'
import { useState } from 'react'

import { Figure, Pill, Segmented, guide, ink, useReducedMotionLive } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

/** A sketch of a detent wheel's turn onto the next row, in rows of scroll and of wheel. */
const moments = [
  { label: '1', name: 'Rest', scroll: 0, shown: 0, lean: 0, note: 'The wheel sits on its row.' },
  {
    label: '2',
    name: 'Strain',
    scroll: 0.4,
    shown: 0.18,
    lean: 6,
    note: 'The scroll runs ahead; the wheel follows less than half as far.',
  },
  {
    label: '3',
    name: 'Break away',
    scroll: 0.58,
    shown: 0.26,
    lean: 10,
    note: 'Past the midpoint, the hold lets go.',
  },
  {
    label: '4',
    name: 'Click',
    scroll: 0.62,
    shown: 1,
    lean: 10,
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
/** The scroll's track: 160 px, with a tick, labelled, where the turn starts and where it ends.
 *  It draws a row at 128 px, so the strain's 0.22 rows still part the ring from the thumb by
 *  28 px between centres, a clear gap rather than one blob. */
const track = 160
const trackPitch = 128
const ticks = [-0.5, 0.5].map((at) => track / 2 + at * trackPitch)
/** The moment it opens on, and rests on as its still: the click, where the wheel has turned and
 *  the scroll hasn't caught up. */
const firstStep = 3

/** A column's name over its value in rows, under the column, keyed by its mark on the track: the
 *  wheel's blue ring or the scroll's ink dot. The value is drawn in the guide's blue when it
 *  changed from the moment before, so each step shows what moved. */
function Reading({
  name,
  rows,
  changed,
  marker,
}: {
  name: string
  rows: number
  changed: boolean
  marker: 'ring' | 'dot'
}) {
  return (
    <span className="flex flex-col items-center text-xs leading-4">
      <span className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
        <span
          aria-hidden="true"
          className={cn(
            'size-2 rounded-full',
            marker === 'ring' ? cn('border-[1.5px] border-current', guide) : ink,
          )}
        />
        {name}
      </span>
      <span
        className={cn(
          'font-medium transition-colors duration-200 motion-reduce:transition-none',
          changed ? guide : 'text-neutral-900 dark:text-neutral-100',
          figuresClass,
        )}
      >
        {rows.toFixed(2)} rows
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
  const [step, setStep] = useState(firstStep)
  const moment = moments[step]
  const before = step > 0 ? moments[step - 1] : moment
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
                {/* Each tick reaches past the wheel's ring, so it still shows under the thumb, and
                    its label clears the ring by 7 px: 18 px from the track's centre, left of it. */}
                {ticks.map((top, index) => (
                  <span key={top} className="absolute left-1/2 h-px" style={{ top }}>
                    <span className="absolute left-0 h-px w-7 -translate-x-1/2 bg-black/25 dark:bg-white/30" />
                    <span
                      className={cn(
                        'absolute right-4.5 -translate-y-1/2 text-[0.6875rem] leading-4 font-medium whitespace-nowrap text-neutral-500 dark:text-neutral-400',
                        figuresClass,
                      )}
                    >
                      {index}
                    </span>
                  </span>
                ))}
                {/* Where the wheel has got to, on the scroll's scale: the gap to the thumb is the
                    strain, and it closes when the two agree. */}
                <m.span
                  aria-hidden="true"
                  className={cn(
                    'absolute top-0 left-1/2 z-10 -mt-[0.6875rem] -ml-[0.6875rem] size-5.5 rounded-full border-2 border-current',
                    guide,
                  )}
                  initial={false}
                  animate={{ y: ticks[0] + moment.shown * trackPitch }}
                  transition={quick}
                />
                <m.span
                  className={cn(
                    'absolute top-0 left-1/2 -mt-2 -ml-2 size-4 rounded-full shadow-[0_0_0_3px_var(--surface-1)]',
                    ink,
                  )}
                  initial={false}
                  animate={{ y: ticks[0] + moment.scroll * trackPitch }}
                  transition={slow}
                />
              </div>
              <Reading
                name="Scroll"
                rows={moment.scroll}
                changed={moment.scroll !== before.scroll}
                marker="dot"
              />
            </div>
            <div className="flex flex-col items-center gap-3">
              <div className="relative">
                {/* Where the popover rests, dashed, and how far it leans from there. Drawn over the
                    card, so the whole ghost shows and not only the sliver the card leaves. */}
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute inset-0 z-10 rounded-[1.25rem] border border-dashed border-current transition-opacity duration-200 motion-reduce:transition-none',
                    guide,
                    moment.lean ? 'opacity-60' : 'opacity-0',
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute bottom-full left-0 mb-3 flex items-center text-[0.6875rem] leading-4 font-medium whitespace-nowrap transition-opacity duration-200 motion-reduce:transition-none',
                    guide,
                    figuresClass,
                    moment.lean ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  ↑ {moment.lean || before.lean} px
                </span>
                <m.div
                  className="relative w-36 overflow-hidden rounded-[1.25rem] bg-white shadow-[0_4px_16px_rgb(0_0_0/0.08)] ring-1 ring-black/8 dark:bg-neutral-800 dark:shadow-[0_4px_16px_rgb(0_0_0/0.4)] dark:ring-white/10"
                  style={{ height: track }}
                  initial={false}
                  animate={{ y: -moment.lean }}
                  transition={slow}
                >
                  {/* The band the chosen row rests in: the card's radius less its 8 px inset. */}
                  <span className="absolute inset-x-2 top-1/2 h-9 -translate-y-1/2 rounded-xl bg-black/5 dark:bg-white/8" />
                  {/* The rows fade out 21 px before the card's edges, over a long ramp, so a row
                      fades as a whole and one the turn pushes past the edge is gone before the
                      edge can cut it. */}
                  <div className="absolute inset-0 mask-[linear-gradient(transparent_13%,black_40%,black_60%,transparent_87%)]">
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
                  {/* Inset 16 px from the top, so the dashed rest outline, 10 px down the card at
                      the most lean, passes above it rather than through it. */}
                  <m.span
                    aria-hidden={step !== 3}
                    className={cn(
                      'absolute top-4 right-3 rounded-full bg-blue-500/10 px-1.5 text-[0.6875rem] leading-4 font-semibold backdrop-blur-[10px] dark:bg-blue-400/15',
                      guide,
                    )}
                    initial={false}
                    animate={{
                      opacity: step === 3 ? 1 : 0,
                      scale: step === 3 || reduced ? 1 : 0.8,
                    }}
                    transition={fade}
                  >
                    tick
                  </m.span>
                </m.div>
              </div>
              <Reading
                name="Wheel"
                rows={moment.shown}
                changed={moment.shown !== before.shown}
                marker="ring"
              />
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
