import { useCallback, useEffect, useId, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { labAsset } from '../kit'

import './stickers.css'

/** A baked die-cut sticker from `public/inline-lab/stickers/`: 256 px, rim and shadow included. */
export const stickerSrc = (name: string) => labAsset(`stickers/${name}-sticker.png`)

/** When a sticker lands: the lab's "after the paragraph has come in". */
export const LAND_AT = 700

/** True from `delay` ms after mount. */
export function useAfter(delay: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setDone(true), delay)
    return () => window.clearTimeout(timer)
  }, [delay])
  return done
}

const finePointer = '(hover: hover) and (pointer: fine)'
const subscribeFine = (listener: () => void) => {
  const query = window.matchMedia(finePointer)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** Whether the pointer hovers (a mouse or trackpad), so hover effects are only theirs. */
export const useFinePointer = () =>
  useSyncExternalStore(
    subscribeFine,
    () => window.matchMedia(finePointer).matches,
    () => true,
  )

/** An id safe inside `url(#...)`. */
export function useSvgId(prefix: string) {
  return `${prefix}-${useId().replaceAll(/[^a-zA-Z0-9_-]/g, '')}`
}

/**
 * A value kept in sessionStorage under `inline-lab:<key>`, so a peeled or placed sticker stays
 * put through Replay and reloads, until its Reset chip. It is read after mount, as the server
 * renders the fallback; `write` and `read` turn it into the stored string and back.
 */
export function useSessionState<T>(
  key: string,
  fallback: T,
  write: (value: T) => string,
  read: (raw: string) => T | undefined,
) {
  const storageKey = `inline-lab:${key}`
  const [value, setValue] = useState<T>(fallback)
  useEffect(() => {
    const raw = window.sessionStorage.getItem(storageKey)
    const stored = raw === null ? undefined : read(raw)
    if (stored !== undefined) setValue(stored)
    // Read once, as the demo mounts.
    // eslint-disable-next-line react/exhaustive-deps
  }, [storageKey])
  const set = useCallback(
    (next: T | undefined) => {
      setValue(next ?? fallback)
      if (next === undefined) window.sessionStorage.removeItem(storageKey)
      else window.sessionStorage.setItem(storageKey, write(next))
    },
    [fallback, storageKey, write],
  )
  return [value, set] as const
}

export type Point = { x: number; y: number }

/** A point stored as `x,y`. */
export const writePoint = ({ x, y }: Point) =>
  `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`
export function readPoint(raw: string): Point | undefined {
  const [x, y] = raw.split(',').map(Number)
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined
}

export const writeFlag = (value: boolean) => (value ? '1' : '0')
export const readFlag = (raw: string) => raw === '1'

const chipClass = tw(
  'rounded-full px-2.5 py-0.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-500/10 hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring aria-pressed:bg-neutral-500/12 aria-pressed:text-neutral-800 dark:hover:text-neutral-200 dark:aria-pressed:text-neutral-100',
)

/** A small labelled chip under a demo: a variant, a preview, or Reset. */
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

/** The class an element takes to sit in a sentence without moving its 1.8 leading. */
export const inlineBox = (className?: string) => cn('relative inline-block', className)
