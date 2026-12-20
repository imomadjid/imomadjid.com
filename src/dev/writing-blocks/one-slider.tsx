import { useMemo, useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { spring } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, guide, ink, useFigureClock, useReducedMotionLive } from './kit'
import { at, overshootOf, settleOf, percent, seconds } from './spring-math'

const duration = 1.6
const min = 0
const max = 0.6
/** The value the slider starts on: the one the thing really uses (here a placeholder spring). */
const picked = 0.3
// Where the box starts and stops along its line, as shares of it, leaving room past the stop for
// the furthest overshoot (about 25% at the top bounce) and the box's own half width on a phone.
const from = 0.08
const to = 0.7

/**
 * One slider for one quantity, a spring's bounce, with what it works out to read out live in a
 * sentence (its damping ratio, overshoot and when it settles) and a box that moves on it. At rest
 * the stage shows where the box set off, where it stops and how far past that it went. After
 * Josh Comeau's spring sandbox and Bartosz Ciechanowski's sliders.
 */
export function OneSlider() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [bounce, setBounce] = useState(picked)
  const dragging = useRef(false)
  const config = spring(0.5, bounce)
  const clock = useFigureClock(ref, { duration })
  const readout = useMemo(() => {
    const c = spring(0.5, bounce)
    return { overshoot: overshootOf(c).overshoot, settle: settleOf(c) }
  }, [bounce])
  const p = at(config, clock.t).value
  const place = (share: number) => from + (to - from) * share
  // A move with reduced motion lands where the value puts it; otherwise it plays again.
  const rerun = () => (reduced ? clock.seek(duration) : clock.replay())

  return (
    <Figure
      label="A spring's bounce on a slider, with what it works out to"
      stageRef={ref}
      stage={
        <div className="px-6 pt-6 pb-5 sm:px-8">
          <div className="relative h-28">
            {/* The line the box rides, its start and stop ticked, the peak it reached marked. */}
            <span className="absolute inset-x-0 top-1/2 h-px bg-neutral-300 dark:bg-neutral-700" />
            <span className="absolute inset-0">
              <Tick share={from} className="h-3 bg-neutral-300 dark:bg-neutral-700" />
              <Tick
                share={to}
                className={cn('h-16 border-l border-dashed border-current bg-transparent', guide)}
              />
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-1/2 size-10 -translate-1/2 rounded-xl border border-dashed border-current',
                  guide,
                )}
                style={{ left: `${place(1 + readout.overshoot) * 100}%` }}
              />
            </span>
            {/* The box: a layer the line's width, moved by translate, so no left per frame. */}
            <span
              aria-hidden="true"
              className="absolute inset-0"
              style={{ translate: `${place(p) * 100}% 0` }}
            >
              <span
                className={cn('absolute top-1/2 left-0 size-10 -translate-1/2 rounded-xl', ink)}
              />
            </span>
          </div>
          <p
            className="mx-auto mt-4 max-w-[34rem] text-center text-[0.8125rem] leading-5 text-pretty text-neutral-500 dark:text-neutral-400"
            aria-live="polite"
          >
            A bounce of <Figures>{bounce.toFixed(2)}</Figures> is a damping ratio of{' '}
            <Figures>{(1 - bounce).toFixed(2)}</Figures>: the box goes{' '}
            <Figures>{percent(readout.overshoot)}</Figures> past where it stops and settles in{' '}
            <Figures>{seconds(readout.settle)}</Figures>.
          </p>
        </div>
      }
      controls={
        <BounceSlider
          value={bounce}
          onChange={(value) => {
            setBounce(value)
            if (!dragging.current) rerun()
          }}
          onDrag={(held) => {
            dragging.current = held
            if (!held) rerun()
          }}
        />
      }
    />
  )
}

function Figures({ children }: { children: string }) {
  return (
    <span className={cn('font-semibold text-neutral-900 dark:text-neutral-100', figuresClass)}>
      {children}
    </span>
  )
}

function Tick({ share, className }: { share: number; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('absolute top-1/2 w-px -translate-1/2', className)}
      style={{ left: `${share * 100}%` }}
    />
  )
}

/**
 * The slider, in the figure controls' own family: a 36 px pill like the kit's scrubber, its name
 * at the left and its value at the right in fixed-width figures, a 2 px line between them with
 * the part up to the value in ink, a 14 px thumb, and a small tick at the value it started on. A
 * native range input over it takes the pointer, a finger and the arrow keys; the box plays once
 * a drag lets go, or on each key press.
 */
function BounceSlider({
  value,
  onChange,
  onDrag,
}: {
  value: number
  onChange: (value: number) => void
  onDrag: (held: boolean) => void
}) {
  const share = (value - min) / (max - min)
  return (
    <div className="group/slider relative flex h-9 w-full max-w-96 items-center gap-3 overflow-clip rounded-full bg-black/4 px-4 transition-colors duration-180 hover:bg-black/6 has-[input:focus-visible]:ring-1 has-[input:focus-visible]:ring-focus-ring motion-reduce:transition-none dark:bg-white/5 dark:hover:bg-white/7">
      <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Bounce</span>
      <span className="relative h-full flex-1">
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 inset-y-0">
          <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-black/12 dark:bg-white/14" />
          <span
            className="absolute inset-x-0 top-1/2 h-0.5 origin-left -translate-y-1/2 rounded-full bg-neutral-900 dark:bg-neutral-100"
            style={{ scale: `${share} 1` }}
          />
          <span
            className="absolute top-1/2 h-2 w-px translate-y-1 bg-neutral-400 dark:bg-neutral-500"
            style={{ left: `${((picked - min) / (max - min)) * 100}%` }}
          />
          <span className="absolute inset-0" style={{ translate: `${share * 100}% 0` }}>
            <span className="absolute top-1/2 left-0 size-3.5 -translate-1/2 rounded-full bg-neutral-900 shadow-[0_0_0_2px_var(--surface-1)] transition-[scale] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/slider:scale-115 group-has-[input:active]/slider:scale-125 motion-reduce:transition-none dark:bg-neutral-100" />
          </span>
        </span>
        <input
          type="range"
          aria-label="Bounce"
          min={min}
          max={max}
          step={0.01}
          value={value}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
          onPointerDown={() => onDrag(true)}
          onPointerUp={() => onDrag(false)}
          onPointerCancel={() => onDrag(false)}
          className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </span>
      <span
        className={cn(
          'w-8 text-right text-xs font-semibold text-neutral-900 dark:text-neutral-100',
          figuresClass,
        )}
      >
        {value.toFixed(2)}
      </span>
    </div>
  )
}
