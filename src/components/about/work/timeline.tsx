import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactElement, ReactNode, RefObject } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { along, bell, timelineDrawing } from '#/lib/about/work-timeline'
import type { WordBox } from '#/lib/about/work-timeline'
import { cn } from '#/lib/utils'

// The pen timeline under “before, during, and after”: a blue pen line with a tick where it
// starts, a red recording light under “during” that pings, slowly, and a circled check at its
// end (src/lib/about/work-timeline.ts draws it). The pen draws it once its words have come into
// focus. Hovering the words (a tap, on a touch screen) or tabbing to the Meeting.ai pill sends a
// ripple along it, left to right: under its crest the letters turn heavier and brighter, the line
// shines and each mark swells as it passes.

// The ripple: how fast its crest runs (px a second), how wide it is, how far it leads in, how
// much heavier it makes a letter, and half its shine's width.
const RIPPLE_SPEED = 250
const RIPPLE_WIDTH = 15
const RIPPLE_LEAD = 46
const RIPPLE_WEIGHT = 310
const SHINE_HALF = 34

/** The pen's curve: the shaft's quick stroke. */
const PEN_EASE = 'cubic-bezier(0.4, 0, 0.7, 1)'

/** The ink's colours, set on the paragraph: vivid on the light wall, bright on the dark one. */
export const timelineInk = cn(
  '[--work-ink-blue:oklch(0.56_0.21_260)] [--work-ink-bright:oklch(0.16_0_0)] [--work-ink-red:oklch(0.62_0.23_27)] [--work-ink-shine:oklch(0.72_0.17_215)]',
  'dark:[--work-ink-blue:oklch(0.72_0.17_256)] dark:[--work-ink-bright:oklch(1_0_0)] dark:[--work-ink-red:oklch(0.72_0.21_27)] dark:[--work-ink-shine:oklch(0.96_0.05_215)]',
)

/** A word's box and baseline in `root`'s pixels, from the baseline mark inside it. */
function wordBox(root: Element, word: Element): WordBox {
  const origin = root.getBoundingClientRect()
  const rect = word.getBoundingClientRect()
  const probe = word.querySelector('[data-work-baseline]')
  const baseline = probe ? probe.getBoundingClientRect().top : rect.bottom - rect.height * 0.25
  return {
    left: rect.left - origin.left,
    right: rect.right - origin.left,
    baseline: baseline - origin.top,
    size: Number.parseFloat(getComputedStyle(word).fontSize) || 16,
  }
}

type Words = [WordBox, WordBox, WordBox]

/** Measures the three words in `root` as it lays out, resizes and its face loads. */
function useWords(root: RefObject<HTMLElement | null>, words: RefObject<HTMLElement | null>[]) {
  const [boxes, setBoxes] = useState<Words | null>(null)
  const list = useRef(words)
  useLayoutEffect(() => {
    const container = root.current
    if (!container) return
    let live = true
    const measure = () => {
      if (!live) return
      const [before, during, after] = list.current.map((ref) => ref.current)
      if (!before || !during || !after) return
      const next: Words = [
        wordBox(container, before),
        wordBox(container, during),
        wordBox(container, after),
      ]
      // Only a change re-renders: a resize that moves nothing leaves the drawing alone.
      setBoxes((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => {
      live = false
      observer.disconnect()
    }
  }, [root])
  return boxes
}

/**
 * One letter whose box never changes: an unseen copy at the regular weight holds its place in the
 * line, and the letter you see is centred over it, free to turn heavier.
 */
function RippleText({ text }: { text: string }) {
  return text.split('').map((char, index) => (
    <span key={index} aria-hidden="true" className="relative inline-block whitespace-pre">
      <span className="invisible">{char}</span>
      <span data-work-glyph className="absolute top-0 left-1/2 -translate-x-1/2">
        {char}
      </span>
    </span>
  ))
}

/** A zero-size mark on the baseline, which a word's measure reads. */
const Baseline = () => (
  <span data-work-baseline aria-hidden="true" className="inline-block h-0 w-0 align-baseline" />
)

type Timeline = {
  /** “before, during, and after”, to set in the paragraph as an anchor. */
  phrase: ReactElement
  /** The pen's line and marks, to render in the paragraph, which `root` holds and positions. */
  line: ReactNode
  /** Sends the ripple along the phrase, as a hover on it does. */
  ripple: () => void
}

/** The timeline under “before, during, and after” in the paragraph `root`, which is `relative`. */
export function useTimeline(root: RefObject<HTMLElement | null>): Timeline {
  const before = useRef<HTMLSpanElement>(null)
  const during = useRef<HTMLSpanElement>(null)
  const after = useRef<HTMLSpanElement>(null)
  const phrase = useRef<HTMLSpanElement>(null)
  const words = useWords(root, [before, during, after])
  const calm = useCalm()
  const canHover = useCanHover()
  const onScreen = useOnScreen(phrase, '0px')
  const inFocus = useInFocus(phrase)
  // Drawn once, the first time its words are in focus and on screen.
  const [drawn, setDrawn] = useState(false)
  if (inFocus && onScreen && !drawn) setDrawn(true)
  const frame = useRef(0)
  const id = useId()

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // One ripple at a time.
  const ripple = () => {
    const container = root.current
    if (!container || !words || frame.current || calm) return
    const { track } = timelineDrawing(words)
    const origin = container.getBoundingClientRect()
    const letters = [...container.querySelectorAll<HTMLElement>('[data-work-glyph]')].map(
      (glyph) => {
        const rect = (glyph.parentElement ?? glyph).getBoundingClientRect()
        const x = rect.left + rect.width / 2 - origin.left
        return { glyph, at: along(track, x, rect.bottom - origin.top) }
      },
    )
    const marks = [...container.querySelectorAll<SVGElement>('[data-work-mark]')].map((mark) => ({
      mark,
      at: Number(mark.dataset.workMark),
    }))
    const shines = [...container.querySelectorAll<SVGLinearGradientElement>('[data-work-shine]')]
    const began = performance.now()
    const travel = track.length + RIPPLE_LEAD * 2
    const step = (now: number) => {
      const crest = -RIPPLE_LEAD + ((now - began) / 1000) * RIPPLE_SPEED
      const done = crest >= travel - RIPPLE_LEAD
      for (const { glyph, at } of letters) {
        const lift = done ? 0 : bell(at - crest, RIPPLE_WIDTH)
        const shown = lift > 0.004
        glyph.style.fontWeight = shown ? String(Math.round(400 + RIPPLE_WEIGHT * lift)) : ''
        glyph.style.color = shown
          ? `color-mix(in oklab, var(--work-ink-bright) ${(lift * 100).toFixed(1)}%, currentColor)`
          : ''
      }
      for (const { mark, at } of marks) {
        const lift = done ? 0 : bell(at - crest, RIPPLE_WIDTH * 1.2)
        mark.style.scale = lift > 0.004 ? (1 + 0.4 * lift).toFixed(3) : ''
      }
      for (const [index, shine] of shines.entries()) {
        const run = track.runs[index]
        const x = done || !run ? -1000 : run.left + crest - run.start
        shine.setAttribute('x1', String(x - SHINE_HALF))
        shine.setAttribute('x2', String(x + SHINE_HALF))
      }
      frame.current = done ? 0 : requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const word = (text: string, ref: RefObject<HTMLSpanElement | null>, tail = '') => (
    <span className="whitespace-nowrap">
      <span ref={ref}>
        <RippleText text={text} />
        <Baseline />
      </span>
      <RippleText text={tail} />
    </span>
  )

  return {
    phrase: (
      <span ref={phrase}>
        <span className="sr-only">before, during, and after</span>
        {/* A tap sends the ripple too, where there is no pointer to hover with. */}
        <span
          onPointerEnter={(event: PointerEvent) => {
            if (canHover && event.pointerType === 'mouse') ripple()
          }}
          onPointerDown={(event: PointerEvent) => {
            if (event.pointerType !== 'mouse' || !canHover) ripple()
          }}
        >
          {word('before', before, ',')} {word('during', during, ',')}{' '}
          <span className="whitespace-nowrap">
            <RippleText text="and" />
          </span>{' '}
          {word('after', after)}
        </span>
      </span>
    ),
    line: words && (
      <TimelineLine
        words={words}
        draw={drawn && !calm}
        hidden={!drawn && !calm}
        breathing={onScreen && !calm}
        id={id}
      />
    ),
    ripple,
  }
}

const swell = { transformBox: 'fill-box', transformOrigin: 'center' } as const

function TimelineLine({
  words,
  draw,
  hidden,
  breathing,
  id,
}: {
  words: Words
  /** The pen draws it now. */
  draw: boolean
  /** Not drawn yet. */
  hidden: boolean
  /** The recording light pings. */
  breathing: boolean
  id: string
}) {
  const ref = useRef<SVGSVGElement>(null)
  const ring = useRef<HTMLSpanElement>(null)
  const { track, segments, tick, light, check } = timelineDrawing(words)

  // The pen draws it once: tick, line, light, check. Before paint, so it never shows whole first.
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || !draw) return
    const each = 200
    const stroke = (element: Element | null, delay: number, duration: number, easing = PEN_EASE) =>
      element?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        delay,
        duration,
        easing,
        fill: 'backwards',
      })
    const start = 90
    const animations = [
      stroke(svg.querySelector('[data-work-tick]'), 0, start),
      ...[...svg.querySelectorAll('[data-work-segment]')].map((path, index) =>
        stroke(path, start + index * each, each, 'linear'),
      ),
      stroke(svg.querySelector('[data-work-circle]'), start + each * 3, 180),
      stroke(svg.querySelector('[data-work-check]'), start + each * 3 + 200, 140),
      ...[svg.querySelector('[data-work-light]'), ring.current].map((light) =>
        light?.animate(
          [
            { scale: 0.6, opacity: 0 },
            { scale: 1.15, opacity: 1, offset: 0.45 },
            { scale: 0.96, offset: 0.75 },
            { scale: 1, opacity: 1 },
          ],
          { delay: start + each * 1.4, duration: 520, easing: 'ease-out', fill: 'backwards' },
        ),
      ),
    ]
    return () => {
      for (const animation of animations) animation?.cancel()
    }
  }, [draw])

  return (
    <>
      <svg
        ref={ref}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 size-full overflow-visible text-(color:--work-ink-blue)',
          hidden && 'invisible',
        )}
      >
        <defs>
          {track.runs.map((_, index) => (
            <linearGradient
              key={index}
              data-work-shine
              id={`${id}-shine-${index}`}
              gradientUnits="userSpaceOnUse"
              x1={-1100}
              x2={-1000}
              y1={0}
              y2={0}
            >
              <stop offset={0} stopColor="var(--work-ink-shine)" stopOpacity={0} />
              <stop offset={0.5} stopColor="var(--work-ink-shine)" />
              <stop offset={1} stopColor="var(--work-ink-shine)" stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {segments.map(({ d }, index) => (
            <path key={index} data-work-segment d={d} pathLength={1} strokeDasharray="1 1" />
          ))}
          <path
            data-work-tick
            data-work-mark={tick.at}
            d={tick.d}
            pathLength={1}
            strokeDasharray="1 1"
            style={swell}
          />
          <g data-work-mark={check.at} style={swell}>
            <path
              data-work-circle
              d={check.circle}
              pathLength={1}
              strokeDasharray="1 1"
              strokeWidth={1.3}
            />
            <path data-work-check d={check.tick} pathLength={1} strokeDasharray="1 1" />
          </g>
        </g>
        {/* The ripple's shine: the same line again, lit only where its gradient is. */}
        <g fill="none" strokeWidth={2.8} strokeLinecap="round">
          {segments.map(({ d, run }, index) => (
            <path key={index} d={d} stroke={`url(#${id}-shine-${run})`} />
          ))}
        </g>
        {/* The recording light: a red dot that pings, slowly (its ring is below). */}
        <g data-work-light style={swell}>
          <circle
            data-work-mark={light.at}
            cx={light.x}
            cy={light.y}
            r={2.9}
            fill="var(--work-ink-red)"
            style={swell}
          />
        </g>
      </svg>
      {/* The light's ring, outside the drawing: an animated circle in it repainted the whole
        paragraph's drawing every frame, where an element of its own scales on the compositor.
        It comes in with the light; centred on it, as wide as a 4.2 px circle's 1.1 px stroke. */}
      <span
        ref={ring}
        aria-hidden="true"
        className={cn('pointer-events-none absolute size-0', hidden && 'invisible')}
        style={{ left: light.x, top: light.y }}
      >
        <span
          className="work-ping absolute -inset-[4.75px] rounded-full border-[1.1px] border-(--work-ink-red)"
          style={{ animationPlayState: breathing ? 'running' : 'paused' }}
        />
      </span>
    </>
  )
}
