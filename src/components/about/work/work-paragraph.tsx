import { useRef } from 'react'

import { RevealCopy } from '#/components/about/shared/copy'
import { aboutCopy } from '#/lib/about/copy'
import { cn } from '#/lib/utils'

import { DraftingPage } from './drafting-page'
import { CompanyPill } from './pill'
import { timelineInk, useTimeline } from './timeline'

/**
 * The About section's Work paragraph: the DocDraft and Meeting.ai pills sketched in by the pen,
 * the page that drafts itself after “legal situations”, and the pen timeline under “before,
 * during, and after”. `className` sets its `--enter-index` slot. Inside <PillPreviews>, the pills
 * open their browser window.
 */
export function WorkParagraph({ className }: { className?: string }) {
  const root = useRef<HTMLParagraphElement>(null)
  const timeline = useTimeline(root)
  return (
    <p ref={root} className={cn('relative', timelineInk, className)}>
      <RevealCopy
        text={aboutCopy.work}
        anchors={{
          DocDraft: <CompanyPill company="docdraft" />,
          // The page stays on the line with the word and its full stop.
          'situations.': (
            <span className="whitespace-nowrap">
              situations
              <DraftingPage />.
            </span>
          ),
          // Tabbing to the pill sends the ripple, as hovering the words does.
          'Meeting.ai': (
            <span onFocus={timeline.ripple}>
              <CompanyPill company="meetingAi" />
            </span>
          ),
          'before, during, and after': timeline.phrase,
        }}
      />
      {timeline.line}
    </p>
  )
}
