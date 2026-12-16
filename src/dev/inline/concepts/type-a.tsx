import type { InlineConcept } from '../kit'
import { Disciplines } from '../type/disciplines'
import { FigmaHow } from '../type/figma-how'
import { GeistHearts } from '../type/hearts'

// The type batch, part one: hearts in the dots, the three disciplines set apart, and a word left
// selected in Figma.

export const concepts: InlineConcept[] = [
  {
    id: 'type-geist-hearts',
    name: 'Hearts in the dots',
    lens: 'Type play',
    note: '“design engineer.” is set in Geist Serif with rose hearts for its dots (the font’s ELSH axis), each about a third of the lowercase’s height across, so they read as hearts with nothing touched. They pop in one after another as the paragraph lands and then beat slowly, each a moment after the one before. Hover or focus the phrase and the hearts swell and hold. A click turns them into plain dots and the next brings them back; every visit starts with hearts.',
    changed:
      'The hearts are drawn at more than twice the size, so at rest they are plainly hearts where they used to read as rose dots until hovered. They grow from the dot’s foot, so they still sit on the stem and the baseline. Turning them off with a click is no longer remembered: it always opens with hearts.',
    credits: 'Geist Serif by Vercel (SIL OFL 1.1).',
    Demo: GeistHearts,
  },
  {
    id: 'type-recursive-trio',
    name: 'Three disciplines, one conclusion',
    lens: 'Type play',
    note: 'Four quiet ways to set design, engineering and product apart and let “design engineer” land as what they add up to, on chips. Each keeps the three words in the text’s own colour and spends one accent, an orange-red, on the conclusion. Serif + mono (the default): design in Newsreader’s italic, engineering in Geist Mono, product in Allo bold, and “design engineer” is the first two set side by side in the accent. It is the default because the faces alone do the telling, with no added object, and the conclusion is literally made of its parts. One family: the same roles cut from Recursive alone (casual italic, mono, bold), turning out of its plain sans as the paragraph lands. Marks: Allo throughout, each word led by a small drawn mark (a curve between two anchor points, code brackets, a box), the first two paired before the conclusion. Underlines: a loose pencil stroke, a dashed measure between ticks and a solid bar draw in under the words, and under the conclusion the loose stroke straightens into a ruled line. Nothing moves by itself. Hover a discipline and its half of the conclusion keeps the accent while the other half gives it up.',
    changed:
      'The three colours and the swaying are gone. It is now four restrained variations on chips, each in the text’s colour with one accent, and “design engineer” is set as the conclusion of the three words, which round 2 left plain.',
    credits:
      'Newsreader by Production Type, Geist Mono by Vercel and Recursive by Arrow Type (all SIL OFL 1.1), via Google Fonts. The marks and underlines are original drawings.',
    Demo: Disciplines,
  },
  {
    id: 'type-figma-how',
    name: 'Figma selection on “how” (font picker)',
    lens: 'Type play',
    note: '“how” always sits in Figma’s blue selection frame, handles at its corners, as if it were still selected. Hover or tab to it and the face’s name appears on the frame’s blue tab, with a small glass toolbar of three buttons under it. Click the word, the ‹ › buttons or the arrow keys to roll through eight faces (Averia, Fraunces, Instrument Serif, Avara, Corben, Katagami, kaeru kaeru, Allo); the left arrow steps back, and the B button makes it bold where the face has a bold. The pick is kept for the session.',
    changed:
      'The glass toolbar no longer repeats the face’s name: the blue tab says it, and the bar is just ‹ › and B.',
    credits:
      'Averia Serif Libre, Fraunces, Corben via Google Fonts (OFL); Instrument Serif (OFL); Avara (Velvetyne, OFL); Katagami by Kevin Liu (OFL); kaeru kaeru (OFL); Departure Mono (OFL).',
    Demo: FigmaHow,
  },
]
