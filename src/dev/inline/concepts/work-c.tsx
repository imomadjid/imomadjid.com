import type { InlineConcept } from '../kit'
import { PenSketchPill } from '../work/pen-sketch'

// The "work" batch, part three: a pen.

export const concepts: InlineConcept[] = [
  {
    id: 'work-pen-sketch-pill',
    name: 'Pen sketch that becomes the pill',
    lens: 'Hand-drawn',
    note: 'Each pill arrives as a quick ballpoint sketch of itself: a wobbly outline in two passes, a loose trace of the company’s logo (DocDraft’s sheet and spark, Meeting.ai’s face under headphones, the apple and its leaf), a zig-zag for the name. Then the real glass pill comes into focus as the logo and the zig-zag erase: from sketch to shipped. The blue outline stays on, breathing slowly. Rest the pointer on a pill (or tab to it) and its logo turns back into the sketch of it.',
    changed:
      'The sketch’s logo is now a loose pen trace of each company’s real mark, not a circle. The pen is ballpoint blue and its outline stays around the pill at rest; hovering swaps the logo for its sketch instead of ghosting the whole wireframe.',
    Demo: PenSketchPill,
  },
]
