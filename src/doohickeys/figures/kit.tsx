import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import {
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { iconShown, iconSwap } from '#/lib/icon-swap'
import { swiftui } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// The shared pieces of the essays' figures, and of the /dev/writing-blocks catalogue they were
// proposed in: a figure's frame, the controls under it, and the clock that plays a figure only
// while it's on screen. They mirror what the essay already has: the column and type of
// `DoohickeyText`, the figure spacing of `GlassCompare` and the pills of its toggle.

/** The doohickey card's faint fill (`cardFill`, src/doohickeys/list.ts), for a figure's stage. */
const stageFill = tw('bg-black/4 dark:bg-white/4')

/** What a figure draws its subject in: the text's own ink. */
export const ink = tw('bg-neutral-900 dark:bg-neutral-100')

/** What a figure draws its hidden layers in (outlines, springs, targets): iOS's system blue. */
export const guide = tw('text-blue-500 dark:text-blue-400')

/** One dashed line for every guide a figure draws: long round-capped dashes. */
export const dashed = {
  strokeWidth: 1.5,
  strokeDasharray: '7 6',
  strokeLinecap: 'round',
} as const

const reducedQuery = '(prefers-reduced-motion: reduce)'

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(reducedQuery)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** Whether the reader asks for reduced motion, following the setting live. */
export function useReducedMotionLive() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  )
}

/**
 * A figure's clock: `t` seconds into a `duration`-second move, advanced on animation frames only
 * while it plays and `ref`'s figure is on screen (an IntersectionObserver, no layout reads), at
 * `rate` times real time (½ and ¼ for slow-mo). It stops at the end; `play` from the end starts
 * again; scrubbing sets `t` and pauses. With `autoplay` it plays once the first time the figure
 * comes on screen, unless the reader has pressed or scrubbed it first. With `loop` it starts at 0
 * and runs round and round instead of stopping at the end.
 */
export function useFigureClock(
  ref: RefObject<Element | null>,
  {
    duration,
    rate = 1,
    autoplay = false,
    loop = false,
  }: { duration: number; rate?: number; autoplay?: boolean; loop?: boolean },
) {
  const [t, setT] = useState(loop ? 0 : duration)
  const [playing, setPlaying] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const time = useRef(loop ? 0 : duration)
  const rateRef = useRef(rate)
  const autoplayRef = useRef(autoplay)
  // Any press or scrub counts as the reader's own, so the first autoplay never overrides it.
  const touched = useRef(false)
  useEffect(() => {
    rateRef.current = rate
    autoplayRef.current = autoplay
  }, [rate, autoplay])

  const moveTo = useCallback((to: number) => {
    time.current = to
    setT(to)
  }, [])

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      setOnScreen(entry.isIntersecting)
      if (!entry.isIntersecting || !autoplayRef.current || touched.current) return
      touched.current = true
      moveTo(0)
      setPlaying(true)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, moveTo])

  useEffect(() => {
    if (!playing || !onScreen) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const next = time.current + ((now - last) / 1000) * rateRef.current
      last = now
      if (next < duration || loop) {
        moveTo(next % duration)
        frame = requestAnimationFrame(tick)
      } else {
        moveTo(duration)
        setPlaying(false)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, onScreen, duration, loop, moveTo])

  const play = useCallback(() => {
    touched.current = true
    if (time.current >= duration) moveTo(0)
    setPlaying(true)
  }, [duration, moveTo])
  const replay = useCallback(() => {
    touched.current = true
    moveTo(0)
    setPlaying(true)
  }, [moveTo])
  const pause = useCallback(() => {
    touched.current = true
    setPlaying(false)
  }, [])
  const seek = useCallback(
    (to: number) => {
      touched.current = true
      setPlaying(false)
      moveTo(to)
    },
    [moveTo],
  )

  return { t, playing, play, replay, pause, seek }
}

/**
 * A figure in the essay: 24 px more room above and below than the text's blocks, as
 * `GlassCompare` has it, a stage in the card's faint fill, and its controls centred under it.
 * A `caption` is for words that change with the figure (a step's name and sentence), centred
 * 12 px under the controls; a figure that stands still has none.
 */
export function Figure({
  label,
  stage,
  controls,
  caption,
  className,
  stageRef,
}: {
  label: string
  stage: ReactNode
  controls?: ReactNode
  caption?: ReactNode
  className?: string
  stageRef?: RefObject<HTMLDivElement | null>
}) {
  return (
    <figure aria-label={label} className="py-6">
      <div
        ref={stageRef}
        className={cn('relative overflow-hidden rounded-2xl select-none', stageFill, className)}
      >
        {stage}
      </div>
      {controls && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{controls}</div>
      )}
      {caption && (
        <figcaption className="mt-3 px-4 text-center text-sm leading-5 text-pretty">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}

/** How the highlight under the chosen option slides: SwiftUI's `.smooth`, sampled for CSS, as
 *  `BackdropToggle` has it. */
const slide = cssSpring(swiftui.smooth)

/**
 * Every control under a figure is 36 px tall, so a row of them reads as one set: a standalone
 * button is a 36 px pill (or circle, holding only an icon), a segmented control a 36 px track
 * whose options are 28 px pills inside its 4 px padding, so their radii stay concentric.
 */
const control = tw(
  'relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-xs font-semibold outline-none select-none focus-visible:ring-1 focus-visible:ring-focus-ring disabled:cursor-default motion-reduce:transition-none',
)

/**
 * A standalone button: the toggle's faint track, darker under the pointer and while pressed
 * (`aria-pressed`, as Layers is), pulling in a touch as it's pressed, out over 180 ms on the
 * glass press's curve (DESIGN.md, Static glass) and in over 80 ms. Its label is an action, so it
 * is the text's own ink rather than an unchosen option's grey.
 */
const pillButton = cn(
  control,
  tw(
    'bg-black/4 text-neutral-700 transition-[background-color,color,scale] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] not-disabled:hover:bg-black/7 not-disabled:hover:text-neutral-950 not-disabled:active:scale-[0.94] not-disabled:active:bg-black/9 not-disabled:active:duration-80 disabled:opacity-40 aria-pressed:bg-black/8 aria-pressed:text-neutral-950 dark:bg-white/5 dark:text-neutral-300 dark:not-disabled:hover:bg-white/9 dark:not-disabled:hover:text-white dark:not-disabled:active:bg-white/12 dark:aria-pressed:bg-white/11 dark:aria-pressed:text-white',
  ),
  // Tabler draws at 24 and sizes to 16 here. A chevron's weight sits toward its open side, so
  // each is nudged toward its point to look centred in the circle.
  tw(
    '[&_.tabler-icon-chevron-left]:-translate-x-[0.5px] [&_.tabler-icon-chevron-right]:translate-x-[0.5px] [&_svg]:size-4 [&_svg]:shrink-0',
  ),
)

/** A text button's padding, a little less on the side its icon is (Replay); an icon-only one is a
 *  36 px circle. */
const pillText = tw('h-9 gap-1.5 px-4 has-[svg]:pl-3.5')
const pillIcon = tw('size-9')

/**
 * A single control under a figure (Play, Replay, Layers). Give an icon-only button its `label`
 * and the icon alone as its child, and it is drawn as a circle.
 */
export function Pill({
  children,
  onClick,
  pressed,
  label,
  disabled,
}: {
  children: ReactNode
  onClick: () => void
  pressed?: boolean
  label?: string
  disabled?: boolean
}) {
  const iconOnly = label !== undefined && isValidElement(children)
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      data-cuelume-select
      data-cuelume-emphasis="subtle"
      onClick={onClick}
      className={cn(pillButton, iconOnly ? pillIcon : pillText)}
    >
      {children}
    </button>
  )
}

/** Play or Pause for a figure's clock, one icon swapping for the other in place. */
export function PlayPause({
  playing,
  onPlay,
  onPause,
}: {
  playing: boolean
  onPlay: () => void
  onPause: () => void
}) {
  return (
    <Pill onClick={playing ? onPause : onPlay} label={playing ? 'Pause' : 'Play'}>
      <span className="relative grid size-4 place-items-center">
        <span className={cn(iconSwap, 'inset-0 translate-x-px', !playing && iconShown)}>
          <IconPlayerPlayFilled aria-hidden="true" />
        </span>
        <span className={cn(iconSwap, 'inset-0', playing && iconShown)}>
          <IconPlayerPauseFilled aria-hidden="true" />
        </span>
      </span>
    </Pill>
  )
}

/** An option in a segmented control: grey until chosen, then the text's ink. */
const segment = cn(
  control,
  tw(
    'h-7 px-3 text-neutral-500 tabular-nums transition-colors duration-180 not-aria-pressed:hover:text-neutral-800 not-aria-pressed:active:text-neutral-950 aria-pressed:text-neutral-950 dark:text-neutral-400 dark:not-aria-pressed:hover:text-neutral-200 dark:not-aria-pressed:active:text-white dark:aria-pressed:text-white',
  ),
)

/**
 * Two to five options in a faint track, one shared highlight sliding to the one pressed on
 * `.smooth`: the Pseudo Glass essay's `BackdropToggle` (src/doohickeys/pseudo-glass/
 * glass-compare.tsx) for any options. Each option is as wide as the widest, so the highlight
 * moves by its own width.
 */
export function Segmented<Value extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string
  options: readonly { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
}) {
  const at = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  return (
    <fieldset className="relative grid h-9 w-fit shrink-0 auto-cols-fr grid-flow-col rounded-full bg-black/4 p-1 dark:bg-white/5">
      <legend className="sr-only">{legend}</legend>
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-full bg-black/7 transition-[translate] motion-reduce:transition-none dark:bg-white/11"
        style={{
          translate: `${at * 100}% 0`,
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transitionDuration: `${slide.duration}s`,
          transitionTimingFunction: slide.easing,
        }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          data-cuelume-select
          data-cuelume-emphasis="subtle"
          onClick={() => onChange(option.value)}
          className={segment}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

/**
 * A scrubber, 36 px tall like the buttons beside it: a native range input, unseen, over a drawn
 * track, so a pointer, a finger and the arrow keys all move it. A 2 px line, the part played in
 * ink, and a 14 px round thumb that grows a little under the pointer and while held; its marks
 * (numbered moments) sit along the line. The thumb and the played part move by transforms only.
 *
 * A drag moves by the fine `step`; an arrow key moves by `keyStep` (a 24th of the timeline unless
 * given, five times that with Shift), so a press visibly moves the figure. Home and End stay
 * native. `format` gives the value its words for a screen reader, seconds unless given.
 */
export function Scrub({
  label,
  value,
  max,
  onChange,
  marks = [],
  step = 0.001,
  keyStep = max / 24,
  format = (seconds) => `${seconds.toFixed(2)} seconds`,
  className,
}: {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
  marks?: readonly { at: number; label: string }[]
  step?: number
  keyStep?: number
  format?: (value: number) => string
  className?: string
}) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction =
      event.key === 'ArrowRight' || event.key === 'ArrowUp'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
          ? -1
          : 0
    if (direction === 0) return
    event.preventDefault()
    const by = keyStep * (event.shiftKey ? 5 : 1)
    // Round to the step so repeated presses land on whole key steps, not float drift.
    const next = Math.round((value + direction * by) / step) * step
    onChange(Math.min(max, Math.max(0, next)))
  }
  return (
    <div
      className={cn(
        'group/scrub relative h-9 min-w-32 flex-1 overflow-clip rounded-full bg-black/4 transition-colors duration-180 hover:bg-black/6 has-[input:focus-visible]:ring-1 has-[input:focus-visible]:ring-focus-ring motion-reduce:transition-none dark:bg-white/5 dark:hover:bg-white/7',
        className,
      )}
    >
      {/* The line runs between the thumb's centres at either end, 16 px in from the pill's. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-4 inset-y-0">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-black/12 dark:bg-white/14" />
        <span
          className="absolute inset-x-0 top-1/2 h-0.5 origin-left -translate-y-1/2 rounded-full bg-neutral-900 dark:bg-neutral-100"
          style={{ scale: `${share} 1` }}
        />
        {marks.map((mark) => (
          <span
            key={mark.label}
            className="absolute top-1/2 grid size-5 -translate-1/2 place-items-center rounded-full bg-surface-1 text-[0.6875rem] font-semibold text-neutral-500 tabular-nums ring-1 ring-black/12 dark:text-neutral-400 dark:ring-white/14"
            style={{ left: `${(mark.at / max) * 100}%` }}
          >
            {mark.label}
          </span>
        ))}
        <span className="absolute inset-0" style={{ translate: `${share * 100}% 0` }}>
          <span className="absolute top-1/2 left-0 size-3.5 -translate-1/2 rounded-full bg-neutral-900 shadow-[0_0_0_2px_var(--surface-1)] transition-[scale] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/scrub:scale-115 group-has-[input:active]/scrub:scale-125 motion-reduce:transition-none dark:bg-neutral-100" />
        </span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={0}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onKeyDown={onKeyDown}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  )
}

/** A link out of the site, as `TextLink` in src/doohickeys/writing.tsx draws it. */
export function SampleLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-neutral-900 underline decoration-neutral-300 decoration-1 underline-offset-[0.2em] transition-[color,text-decoration-color] duration-180 hover:decoration-current motion-reduce:transition-none dark:text-neutral-100 dark:decoration-neutral-600"
    >
      {children}
    </a>
  )
}

/** Marks wording on this page that is placeholder, not Imo's. */
export function PlaceholderTag() {
  return (
    <span className="mr-2 inline-block rounded-full bg-amber-500/15 px-2 align-[0.1em] text-[0.6875rem] leading-5 font-semibold text-amber-700 dark:text-amber-300">
      Placeholder text
    </span>
  )
}
