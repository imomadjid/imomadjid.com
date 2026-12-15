import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import type { TransitionConfig } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import './type.css'

/** When an accent moves: the lab's "after the paragraph has come in". */
export const LAND_AT = 700

/**
 * Allo's x-height over its em (1118 of 2048). An accent set to it with `font-size-adjust` lines its
 * lowercase up with the paragraph's, whatever its own proportions: `from-font` would read the
 * accent's own face, not Allo's.
 */
export const ALLO_EX = 0.546

/** Variation axes as `font-variation-settings`: `{ wght: 600, opsz: 14 }` → `'wght' 600, 'opsz' 14`. */
export const axes = (values: Record<string, number>) =>
  Object.entries(values)
    .map(([tag, value]) => `'${tag}' ${Number(value.toFixed(2))}`)
    .join(', ')

/**
 * A word or phrase set in another face, its x-height matched to Allo's, its axes in
 * `font-variation-settings`, and any change of axes on `motion`'s spring (a CSS `linear()`).
 */
export function Accent({
  family,
  values,
  motion,
  className,
  style,
  children,
  ...rest
}: {
  family: string
  values?: Record<string, number>
  motion?: TransitionConfig
  className?: string
  style?: CSSProperties
  children: ReactNode
} & Omit<React.HTMLAttributes<HTMLSpanElement>, 'style' | 'className' | 'children'>) {
  const timing = useMemo(() => (motion ? cssSpring(motion) : undefined), [motion])
  return (
    <span
      {...rest}
      className={className}
      style={{
        fontFamily: family,
        fontSizeAdjust: `ex-height ${ALLO_EX}`,
        fontVariationSettings: values ? axes(values) : undefined,
        transition: timing
          ? `font-variation-settings ${timing.duration}s ${timing.easing}`
          : undefined,
        ...style,
      }}
    >
      {children}
    </span>
  )
}

/**
 * A phrase split into letters, each its own element for `letter` to style, without moving the
 * line: each word is an inline grid over a hidden copy set as `sizer` says (its heaviest or its
 * resting state), so the word's box keeps that copy's width whatever its letters do, and words
 * still wrap at their spaces. Screen readers read the phrase once, from a visually hidden copy.
 */
export function Letters({
  text,
  letter,
  sizer,
  className,
  align = 'start',
}: {
  text: string
  /** Renders letter `index` (counted across the phrase, spaces left out). */
  letter: (char: string, index: number) => ReactNode
  /** The hidden copy's style, which sets each word's box. */
  sizer?: CSSProperties
  className?: string
  /** Where the letters sit in a box their state makes narrower or wider. */
  align?: 'start' | 'center'
}) {
  const words = text.split(' ')
  // Each word's first letter's index across the phrase.
  const starts = words.map((_, w) => words.slice(0, w).join('').length)
  return (
    <span className={className}>
      <span aria-hidden="true">
        {words.map((word, w) => {
          const letters = word
            .split('')
            .map((char, offset) => letter(char, (starts[w] ?? 0) + offset))
          return (
            <span key={`${word}-${w}`}>
              {w > 0 && ' '}
              <span
                className={cn(
                  'inline-grid whitespace-nowrap [&>*]:[grid-area:1/1]',
                  align === 'center' ? 'justify-items-center' : 'justify-items-start',
                )}
              >
                <span className="invisible" style={sizer}>
                  {word}
                </span>
                <span>{letters}</span>
              </span>
            </span>
          )
        })}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  )
}

/** The letters of `text` without spaces, as `Letters` counts them. */
export const lettersOf = (text: string) => text.replaceAll(' ', '').split('')

let registered = false
/**
 * Registers the batch's animatable custom properties once (where the browser can), so a gradient
 * stop or a mix can transition: `--type-sweep`, `--type-band`, `--type-ink`, `--type-mix` as
 * percentages, `--type-angle` as an angle, `--type-solid` as a colour.
 */
export function registerTypeProperties() {
  if (registered || !('registerProperty' in CSS)) return
  registered = true
  const props: [string, string, string][] = [
    ['--type-sweep', '<percentage>', '-30%'],
    ['--type-band', '<percentage>', '-20%'],
    ['--type-ink', '<percentage>', '0%'],
    ['--type-mix', '<percentage>', '65%'],
    ['--type-reveal', '<percentage>', '0%'],
    ['--type-angle', '<angle>', '0deg'],
    ['--type-solid', '<color>', 'transparent'],
    ['--type-color', '<color>', 'black'],
  ]
  for (const [name, syntax, initialValue] of props) {
    try {
      CSS.registerProperty({ name, syntax, inherits: true, initialValue })
    } catch {
      // Already registered by an earlier mount (a hot reload).
    }
  }
}

/** True from `delay` ms after mount. */
export function useAfter(delay: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setDone(true), delay)
    return () => window.clearTimeout(timer)
  }, [delay])
  return done
}

const darkListeners = new Set<() => void>()
let darkObserver: MutationObserver | undefined
const subscribeDark = (listener: () => void) => {
  darkListeners.add(listener)
  if (!darkObserver) {
    darkObserver = new MutationObserver(() => {
      for (const each of darkListeners) each()
    })
    darkObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  }
  return () => {
    darkListeners.delete(listener)
  }
}
/** Whether the page is dark (`.dark` on `<html>`), following theme changes. */
export const useDark = () =>
  useSyncExternalStore(
    subscribeDark,
    () => document.documentElement.classList.contains('dark'),
    () => false,
  )

const hoverQuery = '(hover: hover) and (pointer: fine)'
const subscribeHover = (listener: () => void) => {
  const query = window.matchMedia(hoverQuery)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
/** Whether the pointer hovers (a mouse or trackpad), so hover effects are only theirs. */
export const useCanHover = () =>
  useSyncExternalStore(
    subscribeHover,
    () => window.matchMedia(hoverQuery).matches,
    () => true,
  )

const sessionListeners = new Set<() => void>()
const subscribeSession = (listener: () => void) => {
  sessionListeners.add(listener)
  return () => {
    sessionListeners.delete(listener)
  }
}
/** A value kept in sessionStorage under `inline-lab:type-<key>`, so it survives Replay. */
export function useSessionValue(key: string, fallback: string) {
  const storageKey = `inline-lab:type-${key}`
  const value = useSyncExternalStore(
    subscribeSession,
    () => window.sessionStorage.getItem(storageKey) ?? fallback,
    () => fallback,
  )
  const set = (next: string) => {
    window.sessionStorage.setItem(storageKey, next)
    for (const listener of sessionListeners) listener()
  }
  return [value, set] as const
}

const chipClass = tw(
  'rounded-full px-2.5 py-0.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-500/10 hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring aria-pressed:bg-neutral-500/12 aria-pressed:text-neutral-800 dark:hover:text-neutral-200 dark:aria-pressed:text-neutral-100',
)

/** A small labelled chip under a demo: a variant, a preview, or a demo action. */
export function Chip({
  children,
  pressed,
  onClick,
}: {
  children: ReactNode
  pressed?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" aria-pressed={pressed} className={chipClass} onClick={onClick}>
      {children}
    </button>
  )
}

/** A row of chips under the paragraph, with an optional label before them. */
export function ChipRow({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-1 text-xs">
      {label && <span className="mr-1 text-neutral-400 dark:text-neutral-500">{label}</span>}
      {children}
    </div>
  )
}

/** A chip choice: one of `options`, by label. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string
  options: readonly T[]
  value: T
  onChange: (next: T) => void
}) {
  return (
    <ChipRow label={label}>
      {options.map((option) => (
        <Chip key={option} pressed={option === value} onClick={() => onChange(option)}>
          {option}
        </Chip>
      ))}
    </ChipRow>
  )
}

/** A spring as a CSS transition of `properties`, memoised. */
export function useSpringTransition(config: TransitionConfig, ...properties: string[]) {
  const key = properties.join(',')
  return useMemo(() => {
    const { duration, easing } = cssSpring(config)
    return key
      .split(',')
      .map((property) => `${property} ${duration}s ${easing}`)
      .join(', ')
  }, [config, key])
}

/** Custom properties as an inline style: `cssVars({ '--grade-l': 'red' })`. */
export const cssVars = (values: Record<`--${string}`, string | undefined>): CSSProperties =>
  // SAFETY: every key is a custom property name, which an inline style takes as a string value.
  values as CSSProperties
