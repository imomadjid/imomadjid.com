import type { ReactNode } from 'react'

import { cn } from '#/lib/utils'

// The lab's preview chips: small toggles under a demo that switch one of its variants on.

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
