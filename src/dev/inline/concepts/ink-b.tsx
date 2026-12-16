import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

import { LinkButton } from '#/components/ui/link-button'

import { Glyph } from '../ink/field'
import {
  BaselineProbe,
  LAND_AT,
  around,
  drawStroke,
  reducedMotion,
  useCanHover,
  useOnScreen,
  wobbleLine,
} from '../ink/pen'
import { Para, aboutCopy, companyLogos } from '../kit'
import type { InlineConcept } from '../kit'

const cancelAll = (animations: (Animation | null | undefined)[]) => {
  for (const animation of animations) animation?.cancel()
}

/** A word's box and baseline in `root`'s pixels, from the baseline probe inside it. */
function wordGeometry(root: Element, word: Element) {
  const origin = root.getBoundingClientRect()
  const rect = word.getBoundingClientRect()
  const probe = word.querySelector('[data-ink-baseline]')
  const baseline = probe ? probe.getBoundingClientRect().top : rect.bottom - rect.height * 0.25
  return {
    left: rect.left - origin.left,
    right: rect.right - origin.left,
    top: rect.top - origin.top,
    baseline: baseline - origin.top,
    size: Number.parseFloat(getComputedStyle(word).fontSize) || 16,
  }
}
type WordGeometry = ReturnType<typeof wordGeometry>

/** Measures `words` in `root` as it lays out, resizes and its fonts load. */
export function useWords(
  root: RefObject<HTMLElement | null>,
  words: RefObject<HTMLElement | null>[],
) {
  const [geometry, setGeometry] = useState<WordGeometry[] | null>(null)
  const list = useRef(words)
  useLayoutEffect(() => {
    const container = root.current
    if (!container) return
    const measure = () => {
      const elements = list.current.map((ref) => ref.current)
      if (elements.some((element) => !element)) return
      // SAFETY: every element was checked above.
      setGeometry(elements.map((element) => wordGeometry(container, element as HTMLElement)))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [root])
  return geometry
}

// =============================================================================================
// Before, during, after: a pen timeline

const [workHead, workTail] = around(aboutCopy.work, 'DocDraft')
const [afterDocDraft] = around(workTail, 'Meeting.ai')
const [meetingTail] = around(workTail.slice(workTail.indexOf('Meeting.ai') + 10), 'before, during')

/** How far under the baseline the line runs, in em: under the descenders, so never through a g. */
const DROP = 0.42
/** The check's size against the pen's first, smaller one. */
const CHECK = 1.25
/** The ripple: how fast its crest runs (px a second), how wide it is, and how far it leads in. */
export const RIPPLE_SPEED = 250
export const RIPPLE_WIDTH = 15
export const RIPPLE_LEAD = 46
export const RIPPLE_WEIGHT = 310
export const SHINE_HALF = 34
export const bell = (distance: number, width: number) =>
  Math.exp(-(distance * distance) / (2 * width * width))

/**
 * The line as a reader follows it: one run when the three words share a line, else one under
 * each word, laid end to end. `start` is how far along the whole a run begins.
 */
type Run = { left: number; right: number; y: number; start: number }
export function trackOf(words: WordGeometry[]) {
  const [first, , last] = words
  const end = (word: WordGeometry) => word.right + 1
  const oneLine = words.every((word) => Math.abs(word.baseline - first.baseline) < 2)
  const spans = oneLine
    ? [{ left: first.left, right: end(last), y: first.baseline + first.size * DROP }]
    : words.map((word, index) => ({
        left: word.left,
        right: index === 2 ? end(word) : word.right,
        y: word.baseline + word.size * DROP,
      }))
  let start = 0
  const runs: Run[] = spans.map((span) => {
    const run = { ...span, start }
    start += span.right - span.left
    return run
  })
  return { oneLine, runs, length: start }
}
type Track = ReturnType<typeof trackOf>

/** How far along the track the point (x, y) is: on the nearest run of its own line. */
export function along(track: Track, x: number, y: number) {
  let best = track.runs[0]
  let nearest = Number.POSITIVE_INFINITY
  for (const run of track.runs) {
    const offLine = Math.abs(run.y - y) > 14 ? 1000 : 0
    const distance = offLine + Math.max(run.left - x, 0, x - run.right)
    if (distance < nearest) {
      nearest = distance
      best = run
    }
  }
  return best.start + (x - best.left)
}

export function TimelineBracket() {
  const root = useRef<HTMLDivElement>(null)
  const before = useRef<HTMLSpanElement>(null)
  const during = useRef<HTMLSpanElement>(null)
  const after = useRef<HTMLSpanElement>(null)
  const words = useWords(root, [before, during, after])
  const frame = useRef(0)
  const canHover = useCanHover()
  const onScreen = useOnScreen(root)
  const id = useId()

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // A ripple runs along the phrase, left to right: under its crest the letters turn heavier and
  // brighter, the line shines and each mark swells as it passes. One at a time.
  const ripple = () => {
    const container = root.current
    if (!container || !words || frame.current || reducedMotion()) return
    const track = trackOf(words)
    const origin = container.getBoundingClientRect()
    const letters = [...container.querySelectorAll<HTMLElement>('[data-ripple] [data-glyph]')].map(
      (glyph) => {
        const rect = (glyph.parentElement ?? glyph).getBoundingClientRect()
        const x = rect.left + rect.width / 2 - origin.left
        return { glyph, at: along(track, x, rect.bottom - origin.top) }
      },
    )
    const marks = [...container.querySelectorAll<SVGElement>('[data-mark]')].map((mark) => ({
      mark,
      at: Number(mark.dataset.mark),
    }))
    const shines = [...container.querySelectorAll<SVGLinearGradientElement>('[data-shine]')]
    const began = performance.now()
    const travel = track.length + RIPPLE_LEAD * 2
    const step = (now: number) => {
      const crest = -RIPPLE_LEAD + ((now - began) / 1000) * RIPPLE_SPEED
      const done = crest >= travel - RIPPLE_LEAD
      for (const { glyph, at } of letters) {
        const lift = done ? 0 : bell(at - crest, RIPPLE_WIDTH)
        glyph.style.fontWeight = lift > 0.004 ? String(Math.round(400 + RIPPLE_WEIGHT * lift)) : ''
        glyph.style.color =
          lift > 0.004
            ? `color-mix(in oklab, var(--ink-bright) ${(lift * 100).toFixed(1)}%, currentColor)`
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
  const hover = {
    onPointerEnter: (event: ReactPointerEvent) => {
      if (canHover && event.pointerType === 'mouse') ripple()
    },
  }

  const word = (text: string, ref: RefObject<HTMLSpanElement | null>, tail = '') => (
    <span className="whitespace-nowrap">
      <span ref={ref}>
        <RippleText text={text} />
        <BaselineProbe />
      </span>
      <RippleText text={tail} />
    </span>
  )

  return (
    <div ref={root} className="relative">
      <Para>
        {workHead}
        <LinkButton href="https://docdraft.ai" logoSrc={companyLogos.docdraft}>
          DocDraft
        </LinkButton>
        {afterDocDraft}
        <span {...hover} onFocus={ripple}>
          <LinkButton href="https://meeting.ai" logoSrc={companyLogos.meetingAi}>
            Meeting.ai
          </LinkButton>
        </span>
        {meetingTail}
        <span className="sr-only">before, during, and after</span>
        {/* A tap sends the ripple too, where there is no pointer to hover with. */}
        <span
          data-ripple
          {...hover}
          onPointerDown={(event) => {
            if (event.pointerType !== 'mouse' || !canHover) ripple()
          }}
        >
          {word('before', before, ',')} {word('during', during, ',')}{' '}
          <span className="whitespace-nowrap">
            <RippleText text="and" />
          </span>{' '}
          {word('after', after)}
        </span>{' '}
        meetings.
      </Para>
      {words && <Timeline words={words} breathing={onScreen} id={id} />}
    </div>
  )
}

/** Text as letters the ripple can lift, each holding its regular width however heavy it gets. */
export function RippleText({ text }: { text: string }) {
  return text.split('').map((char, index) => <Glyph key={index} char={char} />)
}

export function Timeline({
  words,
  breathing,
  id,
}: {
  words: WordGeometry[]
  breathing: boolean
  id: string
}) {
  const ref = useRef<SVGSVGElement>(null)
  const track = trackOf(words)
  const [, middle, last] = words
  const firstRun = track.runs[0]
  const middleRun = track.runs[track.oneLine ? 0 : 1]
  const lastRun = track.runs[track.oneLine ? 0 : 2]
  const dotX = (middle.left + middle.right) / 2 - middle.size * 0.2
  const dotY = middleRun.y
  const checkX = lastRun.right
  const checkY = lastRun.y
  const lineEnd = checkX - 4.4 * CHECK
  // One line when the words share one, else a stroke under each.
  const segments = track.oneLine
    ? [
        wobbleLine([firstRun.left, firstRun.y], [dotX, dotY + 0.4], { seed: 3, wobble: 0.5 }),
        wobbleLine([dotX, dotY + 0.4], [last.left + 2, checkY - 0.2], { seed: 4, wobble: 0.5 }),
        wobbleLine([last.left + 2, checkY - 0.2], [lineEnd, checkY], { seed: 5, wobble: 0.5 }),
      ].map((d) => ({ d, run: 0 }))
    : track.runs.map((run, index) => ({
        d: wobbleLine([run.left, run.y], [index === 2 ? lineEnd : run.right, run.y], {
          seed: 3 + index,
          wobble: 0.5,
        }),
        run: index,
      }))
  // The start of the line: a short down-tick, as on a ruler.
  const tickX = firstRun.left + 0.5
  const tick = `M${tickX} ${firstRun.y - 3.2} L${tickX + 0.4} ${firstRun.y + 3.2}`
  const k = CHECK
  const circle = `M${checkX + 3.6 * k} ${checkY - k} C${checkX + 4.2 * k} ${checkY + 3 * k} ${checkX - 3.8 * k} ${checkY + 4 * k} ${checkX - 3.7 * k} ${checkY - 0.3 * k} C${checkX - 3.6 * k} ${checkY - 4.4 * k} ${checkX + 3.2 * k} ${checkY - 4.6 * k} ${checkX + 4 * k} ${checkY - 0.2 * k}`
  const check = `M${checkX - 1.8 * k} ${checkY + 0.1 * k} L${checkX - 0.4 * k} ${checkY + 1.7 * k} L${checkX + 2.6 * k} ${checkY - 2.4 * k}`
  const markAt = (run: Run, x: number) => run.start + (x - run.left)
  const swell = { transformBox: 'fill-box', transformOrigin: 'center' } as const

  // The pen draws it once, as the paragraph comes in: tick, line, light, check.
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || reducedMotion()) return
    const animations: Animation[] = []
    const each = 200
    for (const [index, path] of [...svg.querySelectorAll('[data-segment]')].entries())
      animations.push(
        drawStroke(path, { delay: LAND_AT + index * each, duration: each, easing: 'linear' }),
      )
    const [tickPath, circlePath, checkPath, light] = ['tick', 'circle', 'check', 'light'].map(
      (name) => svg.querySelector(`[data-${name}]`),
    )
    if (tickPath) animations.push(drawStroke(tickPath, { delay: LAND_AT - 90, duration: 90 }))
    if (circlePath)
      animations.push(drawStroke(circlePath, { delay: LAND_AT + each * 3, duration: 180 }))
    if (checkPath)
      animations.push(drawStroke(checkPath, { delay: LAND_AT + each * 3 + 200, duration: 140 }))
    if (light)
      animations.push(
        light.animate(
          [
            { scale: 0.6, opacity: 0 },
            { scale: 1.15, opacity: 1, offset: 0.45 },
            { scale: 0.96, offset: 0.75 },
            { scale: 1, opacity: 1 },
          ],
          { delay: LAND_AT + each * 1.4, duration: 520, easing: 'ease-out', fill: 'backwards' },
        ),
      )
    return () => cancelAll(animations)
  }, [])

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible text-[color:var(--ink-blue)]"
    >
      <defs>
        {track.runs.map((_, index) => (
          <linearGradient
            key={index}
            data-shine
            id={`${id}-shine-${index}`}
            gradientUnits="userSpaceOnUse"
            x1={-1100}
            x2={-1000}
            y1={0}
            y2={0}
          >
            <stop offset={0} stopColor="var(--ink-shine)" stopOpacity={0} />
            <stop offset={0.5} stopColor="var(--ink-shine)" />
            <stop offset={1} stopColor="var(--ink-shine)" stopOpacity={0} />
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
        {segments.map(({ d }) => (
          <path key={d} data-segment d={d} pathLength={1} strokeDasharray="1 1" />
        ))}
        <path
          data-tick
          data-mark={markAt(firstRun, tickX)}
          d={tick}
          pathLength={1}
          strokeDasharray="1 1"
          style={swell}
        />
        <g data-mark={markAt(lastRun, checkX)} style={swell}>
          <path data-circle d={circle} pathLength={1} strokeDasharray="1 1" strokeWidth={1.3} />
          <path data-check d={check} pathLength={1} strokeDasharray="1 1" />
        </g>
      </g>
      {/* The ripple's shine: the same line again, lit only where its gradient is. */}
      <g fill="none" strokeWidth={2.8} strokeLinecap="round">
        {segments.map(({ d, run }) => (
          <path key={d} d={d} stroke={`url(#${id}-shine-${run})`} />
        ))}
      </g>
      {/* The recording light: a red dot that pings, slowly. */}
      <g data-light style={swell}>
        <circle
          cx={dotX}
          cy={dotY}
          r={4.2}
          fill="none"
          stroke="var(--ink-red)"
          strokeWidth={1.1}
          className="ink-ping"
          style={{ animationPlayState: breathing ? 'running' : 'paused' }}
        />
        <circle
          data-mark={markAt(middleRun, dotX)}
          cx={dotX}
          cy={dotY}
          r={2.9}
          fill="var(--ink-red)"
          style={swell}
        />
      </g>
    </svg>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-timeline-bracket',
    name: 'Before, during, after: a pen timeline',
    lens: 'Hand-drawn',
    note: 'A blue pen line under “before, during, and after”: a tick, a red recording light that pings, a check. Hover the words or the Meeting.ai pill (or tab to it) and a ripple runs left to right: the letters turn heavier and brighter under it, the line shines and each mark swells as it passes.',
    Demo: TimelineBracket,
  },
]
