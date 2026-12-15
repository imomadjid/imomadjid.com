import type { InlineConcept } from '../kit'
import { AcademySeal } from '../work/academy-seal'
import { MeetingScrubber } from '../work/meeting-scrubber'
import { PillFlip } from '../work/pill-flip'
import { ProofStack } from '../work/proof-stack'
import { SelectedStamp } from '../work/selected-stamp'

// The "work" batch, part two: the copy's own words, scrubbed, stamped, sealed and flipped.

export const concepts: InlineConcept[] = [
  {
    id: 'work-meeting-scrubber',
    name: 'Before, during, after: a meeting playhead',
    lens: 'Motion',
    note: 'A hairline draws under “before, during, and after” and a playhead walks the three words, brightening each as it reaches it. Drag along the phrase to scrub; let go and it snaps to the nearest word. It’s a slider too: focus it and use the arrow keys. “speaker” adds a little timecode that rides the playhead.',
    credits: 'Departure Mono (OFL).',
    Demo: MeetingScrubber,
  },
  {
    id: 'work-academy-seal',
    name: 'Academy seal',
    lens: 'Work & proof',
    note: 'Hover the Academy pill: an embossed paper medallion rises out of it, lettered “Apple Developer Academy · Selected” around its ring with the Apple logo pressed into its middle. The ring turns once, slowing to a stop. Click the seal for a tap. “cohort and year” swaps in placeholders for the cohort.',
    needs:
      'The cohort name or year for the ring ([cohort], [year]), or keep “Selected”; whether the Apple logo may sit on a seal-like mark.',
    Demo: AcademySeal,
  },
  {
    id: 'work-selected-stamp',
    name: '“Selected” rubber stamp',
    lens: 'Work & proof',
    note: 'A red rubber stamp, SELECTED, presses down over “get selected” as the paragraph lands, the way the footer’s postmarks do, the words still readable through the ink. Hover it to lift it and press again; click to stamp it afresh at a new angle.',
    Demo: SelectedStamp,
  },
  {
    id: 'work-pill-flip',
    name: 'Pills flip to their role',
    lens: 'Work & proof',
    note: 'Every pill has a back. DocDraft flips over once by itself a second in, as a hint; hover or tab to any pill to flip it, split-flap style, to the role Imo held there (Software engineer, now; UX engineer, before; Selected). The sentence never reflows: each pill keeps its wider face’s width. “dates” swaps in placeholders for the years.',
    needs:
      'Dates for each role and the Academy ([years], [year]) if wanted; otherwise only now and before.',
    credits: 'Departure Mono (OFL).',
    Demo: PillFlip,
  },
  {
    id: 'work-proof-stack',
    name: 'Proof stack after “design engineer”',
    lens: 'Work & proof',
    note: 'Three tiny favicon tiles, stacked like avatars, back up “design engineer”. They fan out once as a hint; hover to fan them and see each name, click one to jump to its pill below, which glows for a moment.',
    Demo: ProofStack,
  },
]
