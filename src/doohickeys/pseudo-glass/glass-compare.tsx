import { IconSelector } from '@tabler/icons-react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { CompareStageName } from '#/doohickeys/pseudo-glass/glass-compare-layout'
import { compareStages, photosLayout } from '#/doohickeys/pseudo-glass/glass-compare-layout'
import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// The Pseudo Glass essay's comparison: iOS 27's Liquid Glass captured in the simulator against
// pseudo glass drawn here, with a line to drag between them, after bencho.dev's Image compare.
// The scene is the iOS 27 Photos viewer's controls over Imo's photo of a street in Tokyo. Both
// halves share the photo and the simulator's SF Symbols and title (tools/glass-compare captures
// them apart, the symbols with their alpha), so the glass is all that differs. Each theme shows
// its own captures, and the CSS glass follows the theme on its own; a phone shows a stage cut
// for its width and anything from `sm` up a wider one.

const files = import.meta.glob<string>('../../assets/glass-compare/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
})

function capture(name: string) {
  const url = files[`../../assets/glass-compare/${name}.webp`]
  if (url === undefined) throw new Error(`No glass capture ${name}`)
  return url
}

/** Whether the iOS half has been captured over the plain wall for every stage and theme
 *  (tools/glass-compare's glass-solid shots). Until it has, the comparison shows the photo only. */
const solidCaptured = (['phone', 'desktop'] as const).every((stage) =>
  (['light', 'dark'] as const).every(
    (theme) => files[`../../assets/glass-compare/${stage}-${theme}-ios-solid.webp`] !== undefined,
  ),
)

const frame = tw('pointer-events-none absolute inset-0 size-full select-none')

/** What the glass sits on: Imo's photo, or the site's plain wall, where pseudo glass is meant to
 *  sit and the two should all but match. */
type CompareBackdrop = 'photo' | 'solid'

/** A layer shown for one backdrop, crossfading as the toggle switches over 300 ms on a curve (a
 *  switch has no momentum), or switching at once with reduced motion. No blur: the iOS half is one
 *  capture with its glass baked in, so a blur would soften its controls along with the backdrop. */
const backdropLayer = (shown: boolean) =>
  cn(
    'transition-opacity duration-300 ease-out motion-reduce:transition-none',
    !shown && 'opacity-0',
  )

/** A capture for each theme, one shown at a time; the hidden one isn't loaded. */
function Themed({
  stage,
  layer,
  className,
}: {
  stage: CompareStageName
  layer: string
  className?: string
}) {
  return (
    <span className={cn('absolute inset-0', className)}>
      <img
        src={capture(`${stage}-light-${layer}`)}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${frame} dark:hidden`}
      />
      <img
        src={capture(`${stage}-dark-${layer}`)}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`${frame} hidden dark:block`}
      />
    </span>
  )
}

/** The CSS half: the photo, the same in both themes, the site's static glass where the
 *  fixture's controls are, then the symbols. Lengths are in stage points, scaled to the box by
 *  `--u`. */
function PseudoGlassStage({
  stage,
  backdrop,
}: {
  stage: CompareStageName
  backdrop: CompareBackdrop
}) {
  const at = (points: number) => `calc(var(--u) * ${points})`
  return (
    <>
      <span className={cn(frame, 'bg-surface-1')} />
      <img
        src={capture(`${stage}-backdrop`)}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className={cn(frame, backdropLayer(backdrop === 'photo'))}
      />
      {photosLayout(compareStages[stage]).map((control) => (
        <span
          key={`${control.x},${control.y}`}
          className="glass-surface absolute rounded-full"
          style={{
            left: at(control.x),
            top: at(control.y),
            width: at(control.width),
            height: at(control.height),
          }}
        />
      ))}
      <Themed stage={stage} layer="ink" />
    </>
  )
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** The cut between the halves, a quadratic from (top, 0) through (x, 0.5) to (top, 1), as a
 *  polygon in percentages, so it needs no measuring. */
function cut(x: number, bend: number) {
  const top = x - bend
  const points = Array.from({ length: 13 }, (_, index) => {
    const t = index / 12
    return `${((top + 4 * t * (1 - t) * bend) * 100).toFixed(3)}% ${(t * 100).toFixed(3)}%`
  })
  return `polygon(0 0, ${points.join(', ')}, 0 100%)`
}

type Motion = {
  /** Where the line crosses the middle, as a share of the width. */
  at: number
  /** Where a glide is headed, if one is. */
  target: number | null
  /** The line's ends, which trail the middle on a spring, and how fast they move. */
  ends: number
  velocity: number
  frame: number
}

/**
 * A line to drag across two pictures of the same size: `before` shows left of it, `after`
 * right. The knob stays under the pointer while the line's ends trail it on an underdamped
 * spring, so a quick swing bows the line and the cut with it; a flick glides to the edge it was
 * thrown at. A touch drag starts only once it moves sideways, so the page still scrolls under a
 * vertical swipe. With reduced motion the line only jumps.
 */
function CompareSlider({
  before,
  after,
  tags,
  label,
  aspect,
}: {
  before: ReactNode
  after: ReactNode
  tags: [string, string]
  label: string
  aspect: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const beforeLayer = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPathElement>(null)
  const grip = useRef<HTMLSpanElement>(null)
  const tagRefs = useRef<(HTMLSpanElement | null)[]>([])
  const motion = useRef<Motion>({ at: 0.5, target: null, ends: 0.5, velocity: 0, frame: 0 })
  const drag = useRef<{ pointer: number; last: number; time: number; speed: number } | null>(null)

  const paint = () => {
    const state = motion.current
    const width = root.current?.clientWidth ?? 0
    // The bow, at most 9 px either way, as a share of the width.
    const bend = width > 0 ? clamp((state.at - state.ends) * 0.5, -9 / width, 9 / width) : 0
    beforeLayer.current?.style.setProperty('clip-path', cut(state.at, bend))
    line.current?.setAttribute(
      'd',
      `M ${(state.at - bend) * 100} 0 Q ${(state.at + bend) * 100} 50 ${(state.at - bend) * 100} 100`,
    )
    grip.current?.style.setProperty('left', `${state.at * 100}%`)
    if (input.current) input.current.value = String(Math.round(state.at * 100))
    // Each tag goes the moment the line reaches it.
    tagRefs.current[0]?.toggleAttribute('data-off', state.at < 0.3)
    tagRefs.current[1]?.toggleAttribute('data-off', state.at > 0.7)
  }

  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // One loop for both motions, the glide and the ends catching up; it stops once all is still.
  const run = () => {
    const state = motion.current
    if (state.frame !== 0) return
    let previous = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.033, (now - previous) / 1000)
      previous = now
      if (state.target !== null) {
        state.at += (state.target - state.at) * (1 - 0.0004 ** dt)
        if (Math.abs(state.target - state.at) < 0.0005) {
          state.at = state.target
          state.target = null
        }
      }
      state.velocity += ((state.at - state.ends) * 620 - state.velocity * 44) * dt
      state.ends += state.velocity * dt
      const settled =
        state.target === null &&
        Math.abs(state.at - state.ends) < 0.0006 &&
        Math.abs(state.velocity) < 0.002
      if (settled) {
        state.ends = state.at
        state.velocity = 0
        state.frame = 0
      } else {
        state.frame = requestAnimationFrame(step)
      }
      paint()
    }
    state.frame = requestAnimationFrame(step)
  }

  const glide = (to: number) => {
    const state = motion.current
    if (still()) {
      state.at = to
      state.ends = to
      state.target = null
      paint()
      return
    }
    state.target = to
    run()
  }

  const place = (to: number) => {
    const state = motion.current
    state.target = null
    state.at = to
    if (still()) state.ends = to
    paint()
    if (!still()) run()
  }

  useEffect(() => {
    const state = motion.current
    return () => cancelAnimationFrame(state.frame)
  }, [])

  const share = (clientX: number) => {
    const box = root.current?.getBoundingClientRect()
    return box ? clamp((clientX - box.left) / box.width, 0, 1) : 0.5
  }

  const hold = (held: boolean) => root.current?.toggleAttribute('data-held', held)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const at = share(event.clientX)
    drag.current = { pointer: event.pointerId, last: at, time: performance.now(), speed: 0 }
    // A mouse takes the line where it presses; a touch waits to see which way it goes.
    if (event.pointerType === 'mouse') {
      event.currentTarget.setPointerCapture(event.pointerId)
      hold(true)
      glide(at)
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (current?.pointer !== event.pointerId) return
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.setPointerCapture(event.pointerId)
      hold(true)
    }
    const at = share(event.clientX)
    const now = performance.now()
    current.speed = (at - current.last) / Math.max(1, now - current.time)
    current.last = at
    current.time = now
    place(at)
  }

  const release = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const current = drag.current
    if (current?.pointer !== event.pointerId) return
    drag.current = null
    hold(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    // A flick carries it to the edge it was thrown at.
    if (!cancelled && Math.abs(current.speed) > 0.0025) glide(current.speed > 0 ? 1 : 0)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const state = motion.current
    const from = state.target ?? state.at
    const to =
      event.key === 'ArrowLeft'
        ? from - 0.1
        : event.key === 'ArrowRight'
          ? from + 0.1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? 1
              : null
    if (to === null) return
    // The open doohickey steps on the arrow keys; here they move the line instead.
    event.preventDefault()
    event.stopPropagation()
    glide(clamp(to, 0, 1))
  }

  const tag = tw(
    'pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-black/36 px-3 py-1 text-xs font-medium text-white backdrop-blur-[10px] transition-opacity duration-120 data-off:opacity-0 motion-reduce:transition-none',
  )

  return (
    <div
      ref={root}
      className="group/compare relative w-full cursor-ew-resize touch-pan-y overflow-hidden rounded-2xl outline-offset-2 select-none has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-[-webkit-focus-ring-color]"
      style={{ aspectRatio: aspect }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => release(event, false)}
      onPointerCancel={(event) => release(event, true)}
    >
      {/* The keyboard and screen readers move the line through a range; it moves only as
          onKeyDown says, so the arrows don't also step the open doohickey. */}
      <input
        ref={input}
        type="range"
        min={0}
        max={100}
        step={10}
        defaultValue={50}
        aria-label={label}
        aria-valuetext={`${tags[0]} on the left, ${tags[1]} on the right`}
        className="sr-only"
        onKeyDown={onKeyDown}
        onChange={(event) => glide(Number(event.currentTarget.value) / 100)}
      />
      <div className="absolute inset-0">{after}</div>
      <div ref={beforeLayer} className="absolute inset-0" style={{ clipPath: cut(0.5, 0) }}>
        {before}
      </div>
      <span
        ref={(element) => {
          tagRefs.current[0] = element
        }}
        className={`${tag} left-3`}
      >
        {tags[0]}
      </span>
      <span
        ref={(element) => {
          tagRefs.current[1] = element
        }}
        className={`${tag} right-3`}
      >
        {tags[1]}
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full overflow-visible drop-shadow-[0_0_6px_rgb(255_255_255/0.5)]"
      >
        <path
          ref={line}
          d="M 50 0 Q 50 50 50 100"
          fill="none"
          stroke="white"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span ref={grip} className="pointer-events-none absolute inset-y-0 left-1/2 w-0">
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-1/2 place-items-center rounded-full bg-white text-neutral-900 shadow-[0_2px_12px_rgb(23_24_26/0.25)] transition-[scale] duration-220 ease-[cubic-bezier(0.24,1.34,0.38,1)] group-hover/compare:scale-108 group-data-held/compare:scale-90 motion-reduce:transition-none">
          <IconSelector size={18} stroke={2} className="rotate-90" aria-hidden="true" />
        </span>
      </span>
    </div>
  )
}

// One stage point in the box's own width, which the CSS half's lengths are counted in.
const stageUnit = {
  phone: tw('[--u:calc(100cqw/362)]'),
  desktop: tw('[--u:calc(100cqw/544)]'),
} satisfies Record<CompareStageName, string>

function CompareStageView({
  stage,
  backdrop,
}: {
  stage: CompareStageName
  backdrop: CompareBackdrop
}) {
  const { width, height } = compareStages[stage]
  return (
    <div className={`@container ${stageUnit[stage]}`}>
      <CompareSlider
        label="Compare iOS 27’s Liquid Glass with pseudo glass"
        tags={['iOS 27', 'Pseudo glass']}
        aspect={`${width} / ${height}`}
        before={
          <>
            {solidCaptured && (
              <Themed
                stage={stage}
                layer="ios-solid"
                className={backdropLayer(backdrop === 'solid')}
              />
            )}
            <Themed stage={stage} layer="ios" className={backdropLayer(backdrop === 'photo')} />
          </>
        }
        after={<PseudoGlassStage stage={stage} backdrop={backdrop} />}
      />
    </div>
  )
}

/** The toggle's highlight slides on SwiftUI's `.smooth` (DESIGN.md): it lands in place, so no
 *  bounce, sampled into a CSS easing. */
const slide = cssSpring(swiftui.smooth)

const backdrops = [
  { value: 'photo', label: 'Photo' },
  { value: 'solid', label: 'Solid' },
] as const satisfies readonly { value: CompareBackdrop; label: string }[]

/**
 * Switches what the glass sits on: a photo, where iOS's glass bends and frosts what's behind it
 * and pseudo glass can't, or the site's plain wall, where pseudo glass is meant to sit and the two
 * should all but match. Two pills in a faint track, concentric with it, under the figure.
 */
function BackdropToggle({
  value,
  onChange,
}: {
  value: CompareBackdrop
  onChange: (value: CompareBackdrop) => void
}) {
  const at = backdrops.findIndex((option) => option.value === value)
  return (
    <fieldset className="relative mx-auto mt-3 grid w-fit grid-cols-2 rounded-full bg-black/4 p-1 dark:bg-white/4">
      <legend className="sr-only">Background behind the glass</legend>
      {/* One highlight shared by both, sliding to the one pressed: the buttons are as wide as
          each other, so it moves by its own width. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-black/6 transition-[translate] motion-reduce:transition-none dark:bg-white/10"
        style={{
          translate: `${at * 100}% 0`,
          transitionDuration: `${slide.duration}s`,
          transitionTimingFunction: slide.easing,
        }}
      />
      {backdrops.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          data-cuelume-select
          data-cuelume-emphasis="subtle"
          onClick={() => onChange(option.value)}
          className="relative h-7 cursor-pointer rounded-full px-3 text-xs font-semibold text-neutral-500 transition-colors duration-180 outline-none hover:text-neutral-900 focus-visible:ring-1 focus-visible:ring-focus-ring aria-pressed:text-neutral-950 dark:hover:text-neutral-100 dark:aria-pressed:text-white"
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

/**
 * The comparison as a figure in the essay, set apart from the text around it by 24 px more above
 * and below (padding, which doesn't collapse into the block's own margin). It has no caption: the
 * tags on each half say which is which, and screen readers hear the same from its label. Under it,
 * a toggle sets both halves on the photo or on the site's plain wall.
 */
export function GlassCompare() {
  const [backdrop, setBackdrop] = useState<CompareBackdrop>('photo')
  return (
    <figure
      aria-label="iOS 27's glass and pseudo glass, over a photo or a plain wall"
      className="py-6"
    >
      <div className="sm:hidden">
        <CompareStageView stage="phone" backdrop={backdrop} />
      </div>
      <div className="hidden sm:block">
        <CompareStageView stage="desktop" backdrop={backdrop} />
      </div>
      {solidCaptured && <BackdropToggle value={backdrop} onChange={setBackdrop} />}
    </figure>
  )
}
