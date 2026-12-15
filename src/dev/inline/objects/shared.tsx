import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { useMediaQuery } from '#/lib/media-query'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import './objects.css'

// Shared pieces for the "objects" batch: its stylesheet, Jakarta's clock, the floating label and
// the small labelled chips a demo offers.

/** Whether the primary pointer hovers (a mouse or trackpad, not a touch screen). */
export const useCanHover = () => useMediaQuery('(hover: hover)')

/** True once `ms` have passed since mount: "after the paragraph lands" is about 700 ms. */
export function useAfter(ms: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return done
}

/** A small labelled toggle under a demo, for variants and previews. */
export function Chip({
  on,
  onToggle,
  children,
}: {
  on: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        'rounded-full border border-neutral-500/20 px-2.5 py-0.5 text-xs leading-5 text-neutral-500 transition-colors outline-none hover:bg-neutral-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
        on && 'border-neutral-500/40 bg-neutral-500/10 text-neutral-800 dark:text-neutral-200',
      )}
    >
      {children}
    </button>
  )
}

/** The row of chips under a demo. */
export function Chips({ children }: { children: ReactNode }) {
  return <div className="mt-5 flex flex-wrap items-center gap-2">{children}</div>
}

const jakartaClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Jakarta's time now: its hour, minute and "14:32". */
export function jakartaTime(now = new Date()) {
  const parts = jakartaClock.formatToParts(now)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0)
  return {
    hour,
    minute,
    label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  }
}

/**
 * The surface of a small label that floats over the text (a time, a caption): static glass over
 * a near-opaque fill, so the words under it don't read through.
 */
export const floatingPill = tw(
  'pointer-events-none absolute left-1/2 z-10 block rounded-full bg-white/90 px-2.5 py-1 text-xs leading-4 font-medium whitespace-nowrap text-neutral-800 shadow-[0_2px_8px_rgb(0_0_0/0.08),0_0_0_0.5px_rgb(0_0_0/0.08)] backdrop-blur-md dark:bg-neutral-800/90 dark:text-neutral-100 dark:shadow-[0_2px_8px_rgb(0_0_0/0.4),0_0_0_0.5px_rgb(255_255_255/0.1)]',
)
