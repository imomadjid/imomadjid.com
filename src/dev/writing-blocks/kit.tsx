import type { ReactNode, RefObject } from 'react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// The shared pieces of /dev/writing-blocks: an entry's label, a figure's frame, the controls that
// sit under a figure, and the clock that plays a figure only while it is on screen. Each demo is
// a proposal for the essay's writing, so these mirror what the essay already has: the column and
// type of `DoohickeyText`, the figure spacing of `GlassCompare` and the pills of its toggle.

/** The doohickey card's faint fill (`cardFill`, src/doohickeys/list.ts), for a figure's stage. */
const stageFill = tw('bg-black/4 dark:bg-white/4')

/** What a figure draws its subject in: the text's own ink. */
export const ink = tw('bg-neutral-900 dark:bg-neutral-100')

/** What a figure draws its hidden layers in (outlines, springs, targets): iOS's system blue. */
export const guide = tw('text-blue-500 dark:text-blue-400')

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
 * comes on screen, unless the reader has pressed or scrubbed it first.
 */
export function useFigureClock(
  ref: RefObject<Element | null>,
  { duration, rate = 1, autoplay = false }: { duration: number; rate?: number; autoplay?: boolean },
) {
  const [t, setT] = useState(duration)
  const [playing, setPlaying] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const time = useRef(duration)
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
      if (next < duration) {
        moveTo(next)
        frame = requestAnimationFrame(tick)
      } else {
        moveTo(duration)
        setPlaying(false)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, onScreen, duration, moveTo])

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
 */
export function Figure({
  label,
  stage,
  controls,
  className,
  stageRef,
}: {
  label: string
  stage: ReactNode
  controls?: ReactNode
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
    </figure>
  )
}

const pillButton = tw(
  'relative inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-neutral-500 transition-colors duration-180 outline-none hover:text-neutral-900 focus-visible:ring-1 focus-visible:ring-focus-ring disabled:cursor-default disabled:opacity-40 aria-pressed:text-neutral-950 motion-reduce:transition-none dark:hover:text-neutral-100 dark:aria-pressed:text-white',
)

/** A single control under a figure (Play, Replay), in the toggle's faint track. */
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
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      data-cuelume-select
      data-cuelume-emphasis="subtle"
      onClick={onClick}
      className={cn(pillButton, 'bg-black/4 dark:bg-white/4')}
    >
      {children}
    </button>
  )
}

/**
 * Two to four options in a faint track, one shared highlight sliding to the one pressed: the
 * Pseudo Glass essay's `BackdropToggle` (src/doohickeys/pseudo-glass/glass-compare.tsx) for any
 * options. Each option is as wide as the widest, so the highlight moves by its own width.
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
    <fieldset className="relative grid w-fit auto-cols-fr grid-flow-col rounded-full bg-black/4 p-1 dark:bg-white/4">
      <legend className="sr-only">{legend}</legend>
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-full bg-black/6 transition-[translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none dark:bg-white/10"
        style={{ translate: `${at * 100}% 0`, width: `calc((100% - 0.5rem) / ${options.length})` }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          data-cuelume-select
          data-cuelume-emphasis="subtle"
          onClick={() => onChange(option.value)}
          className={pillButton}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

/**
 * A scrubber: a native range input, unseen, over a drawn track, so a pointer, a finger and the
 * arrow keys all move it. Its marks (numbered moments) sit along the track.
 */
export function Scrub({
  label,
  value,
  max,
  onChange,
  marks = [],
  step = 0.001,
  className,
}: {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
  marks?: readonly { at: number; label: string }[]
  step?: number
  className?: string
}) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <div
      className={cn(
        'relative h-7 min-w-32 flex-1 rounded-full bg-black/4 outline-offset-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-[-webkit-focus-ring-color] dark:bg-white/4',
        className,
      )}
    >
      <span className="pointer-events-none absolute inset-x-3 top-1/2 h-px -translate-y-1/2 bg-neutral-300 dark:bg-neutral-700" />
      {marks.map((mark) => (
        <span
          key={mark.label}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 grid size-4 -translate-1/2 place-items-center rounded-full bg-surface-1 text-[0.625rem] font-semibold text-neutral-500 tabular-nums ring-1 ring-neutral-300 dark:ring-neutral-700"
          style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${mark.at / max})` }}
        >
          {mark.label}
        </span>
      ))}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 h-4 w-1 -translate-1/2 rounded-full bg-neutral-900 dark:bg-neutral-100"
        style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${share})` }}
      />
      <input
        type="range"
        aria-label={label}
        min={0}
        max={max}
        step={step}
        value={value}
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
