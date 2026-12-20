import type { ReactNode, RefObject } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Figure, guide, ink, useFigureClock, useReducedMotionLive } from '#/doohickeys/figures/kit'
import { at, overshootOf, settleOf, percent, seconds } from '#/doohickeys/figures/spring-math'
import { figuresClass } from '#/lib/figures'
import { spring } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

const duration = 1.6
const min = 0
const max = 0.6
/** The value the slider starts on: the one the thing really uses (here a placeholder spring). */
const picked = 0.3
// Where the box starts and stops along its line, as shares of it: the span centred, with room past
// the stop for the furthest overshoot (about 25% of the span at the top bounce, to 0.92) and the
// box's own half width on a phone.
const from = 0.22
const to = 0.78
/** Under this the peak sits on the stop mark, so it isn't marked, and the readout says the box
 *  barely goes past rather than give a share under 1%. */
const visibleOvershoot = 0.01
/** Under this the overshoot rounds to 0.0%, so the readout says the box doesn't go past. */
const unseenOvershoot = 0.0005
/** Under this many px the peak's dimension line would be shorter than its caps are tall, so the
 *  stop mark's dashes end in a short solid foot that reaches out to the peak instead, its label
 *  set from the stop mark. */
const shortestDimension = 20
/** The thumb's radius pressed (14 px at 1.25), the dot's own 2 and a 4 px gap: the started-on dot
 *  hides inside this so it never peeks out beside or under the thumb. */
const thumbClearance = 15

const markLabel = tw(
  'pointer-events-none absolute -translate-x-1/2 text-[0.6875rem] leading-4 font-medium whitespace-nowrap',
)

/**
 * One slider for one quantity, a spring's bounce, with what it works out to read out live in a
 * sentence (its damping ratio, overshoot and when it settles) and a box that moves on it. At rest
 * the stage shows where the box set off, where it stops and how far past that it went. After
 * Josh Comeau's spring sandbox and Bartosz Ciechanowski's sliders.
 */
export function OneSlider() {
  const ref = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const lineWidth = useWidth(line)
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
  const peaks = readout.overshoot >= visibleOvershoot
  const place = (share: number) => from + (to - from) * share
  const peakShare = place(1 + readout.overshoot)
  const dimensioned = (peakShare - to) * lineWidth >= shortestDimension
  // A move with reduced motion lands where the value puts it; otherwise it plays again.
  const rerun = () => (reduced ? clock.seek(duration) : clock.replay())

  return (
    <Figure
      label="A spring's bounce on a slider, with what it works out to"
      stageRef={ref}
      stage={
        <div className="px-6 pt-6 pb-5 sm:px-8">
          <div ref={line} className="relative h-36">
            {/* The line the box rides; its start and stop marked and named above it, the peak it
                reached measured and named below, the debugger's way. */}
            <span className="absolute inset-x-0 top-1/2 h-px bg-neutral-300 dark:bg-neutral-700" />
            <span aria-hidden="true" className={cn('absolute inset-0', guide)}>
              <Tick share={from} />
              <Tick share={to} />
              <Label share={from} above>
                start
              </Label>
              <Label share={to} above>
                stop
              </Label>
              {peaks &&
                (dimensioned ? (
                  <>
                    {/* How far past the stop it went, as a dimension line from the stop's mark. */}
                    <span
                      className="absolute top-[calc(50%+1.75rem)] h-px bg-current"
                      style={{ left: `${to * 100}%`, width: `${(peakShare - to) * 100}%` }}
                    />
                    <Tick share={peakShare} below />
                    <Label share={peakShare}>
                      peak <span className={figuresClass}>+{percent(readout.overshoot)}</span>
                    </Label>
                  </>
                ) : (
                  <>
                    {/* Too short to draw as a distance: the stop mark's dashes end in a solid
                        foot that reaches out to the peak, so the two read as one mark that
                        extends past the stop. */}
                    <span
                      className="absolute top-[calc(50%+2rem-1px)] h-px bg-current"
                      style={{
                        left: `calc(${to * 100}% - 0.5px)`,
                        width: `calc(${(peakShare - to) * 100}% + 1px)`,
                      }}
                    />
                    <Label share={to} start>
                      peak <span className={figuresClass}>+{percent(readout.overshoot)}</span>
                    </Label>
                  </>
                ))}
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
            <Figures>{(1 - bounce).toFixed(2)}</Figures>: the box{' '}
            {readout.overshoot < unseenOvershoot ? (
              'stops without going past'
            ) : peaks ? (
              <>
                goes <Figures>{percent(readout.overshoot)}</Figures> past where it stops
              </>
            ) : (
              'barely goes past where it stops'
            )}{' '}
            and settles in <Figures>{seconds(readout.settle)}</Figures>.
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

/** A dashed mark across the line, 64 px tall; the peak's is a short solid cap below it, clear of
 *  the box, ending the dimension line from the stop. */
function Tick({ share, below = false }: { share: number; below?: boolean }) {
  return (
    <span
      className={cn(
        'absolute w-px -translate-x-1/2 border-l border-dashed border-current',
        below ? 'top-[calc(50%+1.5rem)] h-2 border-solid' : 'top-[calc(50%-2rem)] h-16',
      )}
      style={{ left: `${share * 100}%` }}
    />
  )
}

/** A mark's name, 11 px, above the top of the marks or below the foot of them; centred on its
 *  mark, or set from it. */
function Label({
  share,
  above = false,
  start = false,
  children,
}: {
  share: number
  above?: boolean
  start?: boolean
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        markLabel,
        above ? 'bottom-[calc(50%+2.25rem)]' : 'top-[calc(50%+2.25rem)]',
        start && 'translate-x-0',
      )}
      style={{ left: `${share * 100}%` }}
    >
      {children}
    </span>
  )
}

/**
 * The slider, in the figure controls' own family: a 36 px pill like the kit's scrubber, its name
 * at the left and its value at the right in fixed-width figures, a 2 px line between them with
 * the part up to the value in ink, a 14 px thumb, and a 4 px dot at the value it started on. A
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
  const pickedShare = (picked - min) / (max - min)
  const track = useRef<HTMLSpanElement>(null)
  const trackWidth = useWidth(track)
  const underThumb = Math.abs(share - pickedShare) * trackWidth < thumbClearance
  return (
    <div className="group/slider relative flex h-9 w-full max-w-96 items-center gap-3 overflow-clip rounded-full bg-black/4 px-4 transition-colors duration-180 hover:bg-black/6 has-[input:focus-visible]:ring-1 has-[input:focus-visible]:ring-focus-ring motion-reduce:transition-none dark:bg-white/5 dark:hover:bg-white/7">
      <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Bounce</span>
      <span className="relative h-full flex-1">
        <span
          ref={track}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 inset-y-0"
        >
          <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-black/12 dark:bg-white/14" />
          <span
            className="absolute inset-x-0 top-1/2 h-0.5 origin-left -translate-y-1/2 rounded-full bg-neutral-900 dark:bg-neutral-100"
            style={{ scale: `${share} 1` }}
          />
          {/* The value it started on: a 4 px dot on the line, grey so it reads on the ink and off
              it, gone while the thumb is over it. */}
          <span
            className={cn(
              'absolute top-1/2 size-1 -translate-1/2 rounded-full bg-neutral-400 transition-opacity duration-180 motion-reduce:transition-none dark:bg-neutral-500',
              underThumb && 'opacity-0',
            )}
            style={{ left: `${pickedShare * 100}%` }}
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

/** An element's width in px, kept as it resizes; 0 until it's measured. */
function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}
