import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import type { CSSProperties } from 'react'

import { glassSurface } from '#/lib/glass'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// The glass toolbar under Figma's selection on “how” (./figma-how.tsx): step the face, or set it
// bold or slanted. It hangs under the word in the paragraph, after it in the tab order, so the
// keyboard reaches it straight from the word. The glass frosts what it covers, since it lies over
// running text that would tangle with its labels.

const toolButton = tw(
  'grid h-6 min-w-6 cursor-pointer place-items-center rounded-full px-1 text-neutral-600 transition-colors hover:bg-neutral-500/12 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-default disabled:opacity-35 aria-pressed:bg-neutral-500/15 aria-pressed:text-neutral-950 dark:text-neutral-300 dark:hover:text-neutral-50 dark:aria-pressed:text-white',
)

export default function HowToolbar({
  className,
  style,
  shown,
  bold,
  canBold,
  slanted,
  canSlant,
  onStep,
  onBold,
  onSlant,
}: {
  className: string
  style: CSSProperties
  shown: boolean
  bold: boolean
  canBold: boolean
  slanted: boolean
  canSlant: boolean
  onStep: (by: 1 | -1) => void
  onBold: () => void
  onSlant: () => void
}) {
  const tabIndex = shown ? 0 : -1
  return (
    <span
      className={cn(
        'absolute top-full left-1/2 z-10 origin-top -translate-x-1/2 pt-1 text-left',
        className,
      )}
      style={style}
    >
      <span className="group relative isolate flex h-7 items-center gap-0.5 rounded-full px-0.5 text-xs leading-none whitespace-nowrap">
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 rounded-[inherit] bg-white/95 backdrop-blur-md dark:bg-neutral-800/95 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none"
        />
        <span
          aria-hidden="true"
          className={cn('absolute -z-10 rounded-[inherit]', glassSurface.rest)}
        />
        <button
          type="button"
          aria-label="Previous typeface"
          tabIndex={tabIndex}
          data-cuelume-select
          className={toolButton}
          onClick={() => onStep(-1)}
        >
          <IconChevronLeft aria-hidden="true" size={14} stroke={2} />
        </button>
        <button
          type="button"
          aria-label="Next typeface"
          tabIndex={tabIndex}
          data-cuelume-select
          className={toolButton}
          onClick={() => onStep(1)}
        >
          <IconChevronRight aria-hidden="true" size={14} stroke={2} />
        </button>
        <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-neutral-500/25" />
        {/* Each shows what the word is set in, so a face with only a bold or only a slanted cut
            shows it pressed, and can't be turned off. */}
        <button
          type="button"
          aria-label="Bold"
          aria-pressed={bold}
          tabIndex={tabIndex}
          disabled={!canBold}
          data-cuelume-toggle
          data-cuelume-emphasis="subtle"
          className={cn(toolButton, 'font-bold')}
          onClick={onBold}
        >
          B
        </button>
        <button
          type="button"
          aria-label="Italic"
          aria-pressed={slanted}
          tabIndex={tabIndex}
          disabled={!canSlant}
          data-cuelume-toggle
          data-cuelume-emphasis="subtle"
          className={cn(toolButton, 'font-serif italic')}
          onClick={onSlant}
        >
          I
        </button>
      </span>
    </span>
  )
}
