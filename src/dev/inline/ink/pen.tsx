import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject, SVGProps } from 'react'

import { tw } from '#/lib/tw'

import { useGoogleFonts } from '../kit'

import './ink.css'

// The "ink" batch's pen: paths that draw and erase like the site's signature and wand hint, a
// seeded wobble for hand-drawn marks, and a handwriting reveal.

/** When an accent moves: the lab's "after the paragraph has come in", in ms after mount. */
export const LAND_AT = 700

/** The pen's curves: the shaft's quick stroke and the handwriting's even pace. */
const penEase = 'cubic-bezier(0.4, 0, 0.7, 1)'
export const writeEase = 'cubic-bezier(0.3, 0.1, 0.6, 1)'

// ---------------------------------------------------------------------------------------------
// Seeded wobble

/** A small, fast seeded generator (mulberry32): the same seed draws the same mark. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Point = [number, number]
type Random = () => number

/** A number in [-1, 1) from `random`. */
export const jitter = (random: Random) => random() * 2 - 1

const round = (value: number) => Number(value.toFixed(2))

/** Points smoothed into a path through every one of them (Catmull-Rom as cubic Béziers). */
export function smoothPath(points: readonly Point[], tension = 1) {
  if (points.length < 2) return ''
  const [first] = points
  let d = `M${round(first[0])} ${round(first[1])}`
  for (let index = 0; index < points.length - 1; index++) {
    const p0 = points[index - 1] ?? points[index]
    const p1 = points[index]
    const p2 = points[index + 1]
    const p3 = points[index + 2] ?? p2
    const c1: Point = [
      p1[0] + ((p2[0] - p0[0]) / 6) * tension,
      p1[1] + ((p2[1] - p0[1]) / 6) * tension,
    ]
    const c2: Point = [
      p2[0] - ((p3[0] - p1[0]) / 6) * tension,
      p2[1] - ((p3[1] - p1[1]) / 6) * tension,
    ]
    d += ` C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`
  }
  return d
}

/** A straight stroke from `from` to `to`, wavering by `wobble` px across it. */
export function wobbleLine(
  from: Point,
  to: Point,
  { seed, wobble = 0.6, segments = 4 }: { seed: number; wobble?: number; segments?: number },
) {
  const random = mulberry32(seed)
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy) || 1
  const nx = -dy / length
  const ny = dx / length
  const points: Point[] = []
  for (let index = 0; index <= segments; index++) {
    const t = index / segments
    const off =
      index === 0 || index === segments ? jitter(random) * wobble * 0.3 : jitter(random) * wobble
    points.push([from[0] + dx * t + nx * off, from[1] + dy * t + ny * off])
  }
  return smoothPath(points)
}

/** A wavy underline `width` wide, about `waves` crests, each crest's height jittered. */
export function squiggle(
  width: number,
  {
    seed,
    waves = 5,
    amplitude = 1.6,
    jitterY = 1.2,
    y = 0,
  }: {
    seed: number
    waves?: number
    amplitude?: number
    jitterY?: number
    y?: number
  },
) {
  const random = mulberry32(seed)
  const points: Point[] = [[0, y + jitter(random) * 0.4]]
  const steps = waves * 2
  for (let index = 1; index <= steps; index++) {
    const x = (index / steps) * width + jitter(random) * (width / steps) * 0.18
    const crest = index % 2 === 0 ? amplitude : -amplitude
    const last = index === steps
    points.push([last ? width : x, y + (last ? 0 : crest + jitter(random) * jitterY)])
  }
  return smoothPath(points, 0.9)
}

// ---------------------------------------------------------------------------------------------
// Drawing and erasing

/** Whether the visitor asks for reduced motion. Client only: call it in effects and handlers. */
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Draws a `pathLength={1}` stroke on, as the pen does. Its resting state is drawn. */
export function drawStroke(
  element: Element,
  { delay = 0, duration, easing = penEase }: { delay?: number; duration: number; easing?: string },
) {
  return element.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
    delay,
    duration,
    easing,
    fill: 'backwards',
  })
}

/** Writes text in left to right, as the wand hint does. Its resting state is written. */
export function writeIn(
  element: Element,
  { delay = 0, duration }: { delay?: number; duration: number },
) {
  return element.animate(
    [{ clipPath: 'inset(-20% 100% -20% -5%)' }, { clipPath: 'inset(-20% -5% -20% -5%)' }],
    { delay, duration, easing: writeEase, fill: 'backwards' },
  )
}

/** Wipes written text away at an even speed, left to right, and holds it gone. */
export function wipeOut(
  element: Element,
  { delay = 0, duration }: { delay?: number; duration: number },
) {
  return element.animate(
    [{ clipPath: 'inset(-20% -5% -20% -5%)' }, { clipPath: 'inset(-20% -5% -20% 105%)' }],
    { delay, duration, easing: 'linear', fill: 'forwards' },
  )
}

type PenPathProps = Omit<SVGProps<SVGPathElement>, 'ref'> & {
  d: string
  /** ms after mount. */
  delay?: number
  duration?: number
  easing?: string
}

/**
 * A pen stroke that draws itself on as it mounts: `pathLength` 1, round caps and joins, in
 * `currentColor`. Remount it (a new `key`) to draw it again. Reduced motion shows it drawn.
 */
export function PenPath({
  d,
  delay = 0,
  duration = 400,
  easing = penEase,
  strokeWidth = 1.5,
  ...rest
}: PenPathProps) {
  const ref = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    const path = ref.current
    if (!path || reducedMotion() || duration <= 0) return
    const animation = drawStroke(path, { delay, duration, easing })
    return () => animation.cancel()
  }, [d, delay, duration, easing])
  return (
    <path
      ref={ref}
      d={d}
      pathLength={1}
      strokeDasharray="1 1"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    />
  )
}

// ---------------------------------------------------------------------------------------------
// Handwriting

/**
 * Loads Caveat for the notes. The site's own Caveat is pinned at 500 and cut to lowercase, so
 * the notes ask for 460, which only Google's variable face covers: digits and capitals work.
 */
export function useHand() {
  useGoogleFonts('Caveat:wght@400..700')
}

/** The notes' face: Caveat at 460 (see useHand). */
export const handFont = tw("[font-family:'Caveat',cursive] [font-weight:460]")

// ---------------------------------------------------------------------------------------------
// Measuring

export type Box = { width: number; height: number; baseline: number; fontSize: number }

/**
 * The size of an inline-block word and where its baseline sits, measured from a zero-size probe
 * on the baseline (`<BaselineProbe />` inside it), kept up to date as fonts load and the column
 * resizes.
 */
export function useBox(ref: RefObject<HTMLElement | null>) {
  const [box, setBox] = useState<Box | null>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => {
      const probe = element.querySelector<HTMLElement>('[data-ink-baseline]')
      const rect = element.getBoundingClientRect()
      const baseline = probe ? probe.getBoundingClientRect().top - rect.top : rect.height * 0.7
      const fontSize = Number.parseFloat(getComputedStyle(element).fontSize) || 16
      setBox((last) =>
        last &&
        Math.abs(last.width - rect.width) < 0.25 &&
        Math.abs(last.height - rect.height) < 0.25 &&
        Math.abs(last.baseline - baseline) < 0.25
          ? last
          : { width: rect.width, height: rect.height, baseline, fontSize },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [ref])
  return box
}

/** A zero-size mark on the baseline, which useBox reads. */
export function BaselineProbe() {
  return (
    <span data-ink-baseline aria-hidden="true" className="inline-block h-0 w-0 align-baseline" />
  )
}

// ---------------------------------------------------------------------------------------------
// Pointer and screen

const hoverQuery = '(hover: hover) and (pointer: fine)'
const subscribeHover = (listener: () => void) => {
  const query = window.matchMedia(hoverQuery)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** Whether the pointer can hover (a mouse or trackpad), so hover effects don't fire on taps. */
export function useCanHover() {
  return useSyncExternalStore(
    subscribeHover,
    () => window.matchMedia(hoverQuery).matches,
    () => false,
  )
}

/** Whether `ref`'s element is on screen. */
export function useOnScreen(ref: RefObject<Element | null>) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver((entries) =>
      setVisible(!!entries.at(-1)?.isIntersecting),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return visible
}

/** Splits the copy around `phrase`: what comes before and after its first appearance. */
export function around(text: string, phrase: string) {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}
