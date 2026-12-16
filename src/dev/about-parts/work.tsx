import { RevealCopy } from '#/components/about/shared/copy'
import { CompanyPill } from '#/components/about/work/pill'
import { PillPreviews } from '#/components/about/work/previews'
import { WorkParagraph } from '#/components/about/work/work-paragraph'
import { aboutCopy } from '#/lib/about/copy'

import type { AboutPart } from '../about-parts-fixture'

// The work package: the Work paragraph as the homepage sets it, and the Academy pill the academy
// package wraps in its stickers, here bare, sharing the Work pills' one browser window.

function Work() {
  return (
    <PillPreviews>
      <WorkParagraph className="[--enter-index:2]" />
    </PillPreviews>
  )
}

function WithAcademy() {
  return (
    <PillPreviews>
      <WorkParagraph className="[--enter-index:2]" />
      <p className="[--enter-index:3]">
        <RevealCopy
          text={aboutCopy.academy}
          anchors={{
            'Apple Developer Academy': <CompanyPill company="apple" windowBelow />,
          }}
        />
      </p>
    </PillPreviews>
  )
}

export const parts: AboutPart[] = [
  {
    id: 'work-paragraph',
    name: 'Work',
    note: 'The pills are sketched in by the pen, then become the glass pill; rest the pointer on one (or tab to it) for its site’s window, which follows the cursor. The page after “situations” drafts itself, again every 12 s in view and on a press. Hover “before, during, and after”, tap it, or tab to Meeting.ai for the ripple.',
    Demo: Work,
  },
  {
    id: 'work-academy-pill',
    name: 'Work and the Academy pill',
    note: 'The Academy pill (<CompanyPill company="apple" windowBelow />) shares the Work pills’ window, which opens under it, where the academy package’s stickers don’t stand.',
    Demo: WithAcademy,
  },
]
