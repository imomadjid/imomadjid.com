import type { InlineConcept } from '../kit'
import { PenSketchPill } from '../work/pen-sketch'

// The "work" batch, part two: a pen.

export const concepts: InlineConcept[] = [
  {
    id: 'work-pen-sketch-pill',
    name: 'Pen sketch that becomes the pill',
    lens: 'Hand-drawn',
    note: 'An entrance only. As the paragraph comes into view, each pill is first a quick ballpoint sketch of itself: a wobbly outline in two passes, a loose trace of the company’s logo (DocDraft’s sheet and spark, Meeting.ai’s face under headphones, the apple and its leaf), a zig-zag for the name. Then the real glass pill comes into focus as the pen’s lines go, and what is left is the homepage’s pill exactly, with no hover effect of its own. Replay draws it again.',
    changed:
      'The sketch is now only the entrance: the blue outline no longer stays or breathes, and the drawing is taken out once the glass pill has arrived. The hover that turned a logo back into its sketch is gone, and the pills draw when the paragraph scrolls into view, not on load.',
    Demo: PenSketchPill,
  },
]
