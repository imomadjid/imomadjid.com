import type { InlineConcept } from '../kit'
import { Disciplines } from '../type/disciplines'
import { FigmaHow } from '../type/figma-how'
import { GeistHearts } from '../type/hearts'

// The type batch, part one: hearts in the dots, the three disciplines and their conclusion, and a
// word left selected in Figma.

export const concepts: InlineConcept[] = [
  {
    id: 'type-geist-hearts',
    name: 'Hearts in the dots',
    lens: 'Type play',
    note: '“design engineer.” is set in Geist Serif with rose hearts for its dots (the font’s ELSH axis), each about a third of the lowercase’s height across, so they read as hearts with nothing touched. They pop in one after another as the paragraph lands and then beat slowly, each a moment after the one before. Hover or focus the phrase and the hearts swell and hold. A click turns them into plain dots and the next brings them back; every visit starts with hearts.',
    credits: 'Geist Serif by Vercel (SIL OFL 1.1).',
    Demo: GeistHearts,
  },
  {
    id: 'type-recursive-trio',
    name: 'Three disciplines, one conclusion',
    lens: 'Type play',
    note: 'Design, engineering and product are each set in a face of their trade and led by a small drawn mark in rose: design in Newsreader’s italic after a curve between two anchor points, engineering in Geist Mono after code brackets, product in Allo bold after a packed box. The sentence then ends on “design engineer.” set as Hearts in the dots sets it, Geist Serif with rose hearts for its dots, so the one accent runs from the first mark to the last heart. As the paragraph lands the marks pop onto the line one after another and the hearts follow and beat. Hover a discipline and its mark lifts; the hearts swell under the pointer, and a click turns them into plain dots and back, as in their own concept.',
    changed:
      'One treatment now, with no chips: the serif + mono faces led by the Marks variation’s marks, and the conclusion is the Hearts in the dots phrase in place of the orange-red pair. The marks take the hearts’ rose, so the sentence has one accent.',
    credits:
      'Newsreader by Production Type, Geist Mono and Geist Serif by Vercel (all SIL OFL 1.1). The marks are original drawings.',
    Demo: Disciplines,
  },
  {
    id: 'type-figma-how',
    name: 'Figma selection on “how” (font picker)',
    lens: 'Type play',
    note: '“how” always sits in Figma’s blue selection frame, handles at its corners, as if it were still selected. Hover or tab to it and the face’s name and style appear on the frame’s blue tab, with a small glass toolbar under it: ‹ ›, B and I. Click the word, the ‹ › buttons or the arrow keys to roll through eight faces (Averia, Fraunces, Instrument Serif, Avara, Corben, Katagami, kaeru kaeru, Allo); the left arrow steps back. B makes it bold where the face has a bold, and I sets it upright or italic where the face has both (Allo, which has no italic, slants as an oblique); where a face has only one, its button is dimmed and shows which. The picks are kept for the session.',
    changed:
      'An I button sits beside B and switches the word between upright and italic where the face has both. The tab now names the style too (“Fraunces Bold Italic”), and B and I show what the word is set in.',
    credits:
      'Averia Serif Libre, Fraunces, Corben via Google Fonts (OFL); Instrument Serif (OFL); Avara (Velvetyne, OFL); Katagami by Kevin Liu (OFL); kaeru kaeru (OFL); Departure Mono (OFL).',
    Demo: FigmaHow,
  },
]
