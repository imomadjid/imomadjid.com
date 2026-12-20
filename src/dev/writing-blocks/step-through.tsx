import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { LazyMotion, domAnimation, m } from 'motion/react'
import { useState } from 'react'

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

const pitch = 36
const rows = ['Row 1', 'Row 2', 'Row 3', 'Row 4', 'Row 5']

/**
 * A gesture as numbered moments you step through, on a sketch of a wheel: the scroll on the
 * left, what the wheel shows on the right, inside a popover that leans.
 */
export function StepThrough() {
  const reduced = useReducedMotionLive()
  const [step, setStep] = useState(0)
  const moment = moments[step]
  const quick = reduced ? { duration: 0 } : toMotion(spring(0.2, 0.1))
  const slow = reduced ? { duration: 0 } : toMotion(swiftui.smooth)
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A wheel's turn onto the next row in five moments"
        stage={
          <div className="relative flex h-64 items-center justify-center gap-10">
            <div className="flex flex-col items-center gap-2">
              <div className="relative h-40 w-2 rounded-full bg-neutral-300 dark:bg-neutral-700">
                {[0, 1, 2].map((row) => (
                  <span
                    key={row}
                    className="absolute left-1/2 h-px w-4 -translate-x-1/2 bg-neutral-400 dark:bg-neutral-500"
                    style={{ top: `${20 + row * pitch + pitch / 2}px` }}
                  />
                ))}
                <m.span
                  className={cn('absolute left-1/2 size-4 rounded-full', ink)}
                  style={{ top: 20 + pitch / 2, x: '-50%' }}
                  initial={false}
                  animate={{ y: moment.scroll * pitch - 8 }}
                  transition={slow}
                />
              </div>
              <span className="text-xs text-neutral-500">Scroll</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <m.div
                className="relative h-40 w-36 overflow-hidden rounded-[1.25rem] bg-white shadow-[0_4px_16px_rgb(0_0_0/0.1)] ring-1 ring-black/8 dark:bg-neutral-800 dark:ring-white/12"
                initial={false}
                animate={{ y: -moment.lean }}
                transition={slow}
              >
                <span className="absolute inset-x-2 top-1/2 h-9 -translate-y-1/2 rounded-full bg-black/5 dark:bg-white/8" />
                <m.div
                  className="absolute inset-x-0 top-1/2"
                  initial={false}
                  animate={{ y: -pitch / 2 - moment.shown * pitch }}
                  transition={quick}
                >
                  {rows.map((row, index) => (
                    <span
                      key={row}
                      className={cn(
                        'flex h-9 items-center justify-center text-sm transition-colors duration-200',
                        index === Math.round(moment.shown)
                          ? 'font-medium text-neutral-900 dark:text-neutral-100'
                          : 'text-neutral-400 dark:text-neutral-500',
                      )}
                    >
                      {row}
                    </span>
                  ))}
                </m.div>
                {step === 3 && (
                  <span
                    className={cn('absolute top-2 right-3 text-[0.6875rem] font-semibold', guide)}
                  >
                    tick
                  </span>
                )}
              </m.div>
              <span className="text-xs text-neutral-500">Wheel</span>
            </div>
            <p className="absolute inset-x-4 bottom-3 text-center text-xs text-neutral-500">
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                {moment.label}. {moment.name}
              </span>{' '}
              {moment.note}
            </p>
          </div>
        }
        controls={
          <>
            <Pill
              onClick={() => setStep(Math.max(0, step - 1))}
              label="Previous moment"
              disabled={step === 0}
            >
              <IconChevronLeft size={14} stroke={2} aria-hidden="true" />
            </Pill>
            <Segmented
              legend="Moment"
              options={moments.map((m, index) => ({ value: String(index), label: m.label }))}
              value={String(step)}
              onChange={(value) => setStep(Number(value))}
            />
            <Pill
              onClick={() => setStep(Math.min(moments.length - 1, step + 1))}
              label="Next moment"
              disabled={step === moments.length - 1}
            >
              <IconChevronRight size={14} stroke={2} aria-hidden="true" />
            </Pill>
          </>
        }
      />
    </LazyMotion>
  )
}
