import { LinkButton } from '#/components/ui/link-button'

import { Lead, Para, aboutCopy, companyLogos } from '../kit'
import type { InlineConcept } from '../kit'

// The About section as it ships, to compare every idea against.
function Today() {
  return (
    <div className="space-y-8">
      <Lead>{aboutCopy.intro}</Lead>
      <Para>
        I’m a software engineer at{' '}
        <LinkButton href="https://docdraft.ai" logoSrc={companyLogos.docdraft}>
          DocDraft
        </LinkButton>
        , building experiences that help Americans through high-stress, anxious legal situations.
        Before that, I was a UX engineer at{' '}
        <LinkButton href="https://meeting.ai" logoSrc={companyLogos.meetingAi}>
          Meeting.ai
        </LinkButton>
        , where I designed and built apps across web and mobile that use AI before, during, and
        after meetings.
      </Para>
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'baseline-today',
    name: 'Today’s About',
    lens: 'Baseline',
    note: 'What ships now: plain prose and the static-glass company pills.',
    Demo: Today,
  },
]
