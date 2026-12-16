import { useEffect, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'

import './ink.css'

// The "ink" batch's pen: paths that draw and erase like the site's signature and wand hint, a
// seeded wobble for hand-drawn marks, and what the batch measures and asks of the page.

/** When an accent moves: the lab's "after the paragraph has come in", in ms after mount. */
export const LAND_AT = 700

/** The pen's curve: the shaft's quick stroke. */
const penEase = 'cubic-bezier(0.4, 0, 0.7, 1)'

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

// ---------------------------------------------------------------------------------------------
// Measuring

/** A zero-size mark on the baseline, which a word's measure reads (`[data-ink-baseline]`). */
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

const isDark = () => document.documentElement.classList.contains('dark')

/** Whether the page is in its dark theme (`.dark` on the root), followed as it changes. */
export function useDark() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const read = () => setDark(isDark())
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return dark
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
