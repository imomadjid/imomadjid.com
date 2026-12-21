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

import { Button } from '#/components/ui/button'
import { Tabs, TabsItem } from '#/components/ui/tabs'
import type { IconComponent } from '#/lib/icon-context'
import { iconShown, iconSwap } from '#/lib/icon-swap'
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

/**
 * A single control under a figure (Play, Replay, Layers): Fluid Functionalism's secondary Button,
 * 36 px tall, a pill around a label or a circle around an icon alone, its surface pulling in 1 px
 * per side as it's pressed. Give an icon-only one its `label` and the icon alone as its child, and
 * a labelled one its icon as `icon` (Replay), which FF sets before the label and thickens on hover.
 * `pressed` (Layers on) draws it as FF's primary Button, the solid fill, since secondary's pressed
 * colours are its resting ones, and sets `aria-pressed`.
 */
export function Pill({
  children,
  onClick,
  pressed,
  label,
  icon,
  disabled,
}: {
  children: ReactNode
  onClick: () => void
  pressed?: boolean
  label?: string
  icon?: IconComponent
  disabled?: boolean
}) {
  const iconOnly = label !== undefined && isValidElement(children)
  return (
    <Button
      leadingIcon={icon}
      type="button"
      variant={pressed ? 'primary' : 'secondary'}
      size={iconOnly ? 'icon' : 'default'}
      aria-pressed={pressed}
      aria-label={label}
      disabled={disabled}
      data-cuelume-select
      data-cuelume-emphasis="subtle"
      onClick={onClick}
      className={cn(pillLabel, (icon || iconOnly) && iconAsLabel)}
    >
      {children}
    </Button>
  )
}

// Semibold, as the figures' controls were before they were FF's: the label is an action. Tabler
// draws at 24 and sizes to 16 here; a chevron's weight sits toward its open side, so each is
// nudged toward its point to look centred in the circle.
// An icon beside the label draws its strokes as thick as the label's stems (DESIGN.md, Icons):
// Allo's semibold stems are 1.64 px at 13 px, and Tabler's 24 grid at 16 px takes 2.5 for 1.67 px.
// Held there on hover too, over FF's thickening, since the label doesn't get bolder either.
// An icon on its own, Replay's, is drawn the same, to sit with the semibold labels beside it.
const iconAsLabel = tw('[&_svg]:stroke-[2.5]!')

const pillLabel = tw(
  'font-semibold [&_.tabler-icon-chevron-left]:-translate-x-[0.5px] [&_.tabler-icon-chevron-right]:translate-x-[0.5px]',
)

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

/**
 * Two to five options, one chosen: Fluid Functionalism's Tabs drawn as a segmented control. A
 * 36 px faint track, like the buttons beside it, holds 28 px options in its 4 px padding so their
 * radii stay concentric. Each option is as wide as its label, and the chosen option's pill
 * stretches or shrinks to the next one as it moves. The pill glides on `.smooth` and a fainter one follows the pointer (the site's springs,
 * in tabs.tsx). The speed under the A/B and the Pseudo Glass comparison's Photo or Solid both use
 * it. `legend` names the set for a screen reader.
 */
// The track replaces Tabs' own outset (kept for a focus ring under its sideways scroll) with
// 4 px of padding the ring fits in, and lays the options out side by side, each its label's width.
const segmentedTrack = tw(
  'm-0 flex h-9 w-fit max-w-full shrink-0 gap-0 rounded-full bg-black/4 p-1 dark:bg-white/5',
)
// Semibold like the buttons beside it, chosen or not, as the segmented control was before it was
// FF's: the chosen one reads by its ink and pill, not a heavier weight. FF's Tabs sets its labels'
// weight inline (550 chosen, 400 the rest, on a fixed optical size), so this clears that.
const segmentedOption = tw(
  'h-7 justify-center px-3 font-semibold tabular-nums [&_span]:[font-variation-settings:normal]!',
)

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
    <Tabs
      aria-label={legend}
      selectedIndex={at}
      onSelect={(index) => onChange(options[index].value)}
      className={segmentedTrack}
    >
      {options.map((option, index) => (
        <TabsItem
          key={option.value}
          index={index}
          label={option.label}
          data-cuelume-select
          data-cuelume-emphasis="subtle"
          className={segmentedOption}
        />
      ))}
    </Tabs>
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
