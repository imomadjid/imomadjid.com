import type { InlineConcept } from '../kit'
import { AcademySeal } from '../work/academy-seal'

// The "work" batch, part two: the Academy's seal.

export const concepts: InlineConcept[] = [
  {
    id: 'work-academy-seal',
    name: 'Academy seal',
    lens: 'Work & proof',
    note: 'The Academy pill wears a small gold seal where its logo was, a glint crossing its foil now and then. Hover (or tab to) the pill: its glass lifts off the words, which stay where they are, rises and gathers into a circle as the seal grows into it, lettered “Apple Developer Academy · Cohort 8 · 2025” around the apple. Its lettering settles a quarter turn into place as it arrives. Click the seal for a tap.',
    changed:
      'The morph is the pill’s glass lifting off the text and becoming the seal, so the words never blur or get covered. The seal is gold foil now, sits in the pill at rest, and carries the real cohort and year.',
    needs: 'Whether the Apple logo may sit on a seal-like mark.',
    Demo: AcademySeal,
  },
]
