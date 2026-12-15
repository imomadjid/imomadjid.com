import type { InlineConcept } from '../kit'
import { PlayDough } from '../type/dough'
import { FigmaHow } from '../type/figma-how'
import { GeistHearts } from '../type/hearts'
import { RecursiveTrio } from '../type/trio'

// The type batch, part one: weight under the pointer, hearts in the dots, one family's three
// personalities, and a word left selected in Figma.

export const concepts: InlineConcept[] = [
  {
    id: 'type-play-dough',
    name: 'Play-dough weight under the pointer',
    lens: 'Type play',
    note: '“playing around with this site” is set in dough’s colours, berry through coral to tangerine, a little heavy and soft. Every few seconds a sheen passes slowly along it, lifting each letter’s weight a touch as it goes. Move the pointer through the phrase and the letters nearest it swell toward Allo 850 and deepen, like a thumb pressed into dough; the line never reflows. On touch, press and slide, or tap for one firm pass from where you tapped. The chip moves it to “design engineer” in the lead.',
    changed:
      'The phrase now shimmers by itself: a slow sheen crosses it every few seconds, so it looks like something to touch. It also has colour and a softer weight at rest, where it used to be plain text until hovered.',
    Demo: PlayDough,
  },
  {
    id: 'type-geist-hearts',
    name: 'Hearts in the dots',
    lens: 'Type play',
    note: '“design engineer.” is set in Geist Serif with rose hearts for its dots (the font’s ELSH axis), which pop in one after another as the paragraph lands and then beat slowly, each a moment after the one before. Hover or focus the phrase and the hearts swell and hold. Click it to turn the hearts back into plain dots, and again to bring them back; the choice is kept for the session.',
    changed:
      'The intro’s new ending is in (“why I’d call myself a design engineer.”). The hearts are there at rest now, in a clearer rose, and they beat; before, they only showed on hover.',
    credits: 'Geist Serif by Vercel (SIL OFL 1.1).',
    Demo: GeistHearts,
  },
  {
    id: 'type-recursive-trio',
    name: 'Three personalities, one family',
    lens: 'Type play',
    note: 'design, engineering and product are one family, Recursive, in three personalities: a brushy casual in orange, a strict mono in blue and a semi-casual in green. They morph in as the paragraph lands, then each sways slowly along its own axis: the brush leans, the mono thickens, the semi-casual loosens. Hover one to push it to its extreme; the others carry on.',
    changed:
      'Each word has a clear colour of its own instead of a muted tint, and sways slowly at rest. Passing the personalities round by the commas is gone: it changed the words’ widths, which moved the line, and a hover no longer strips the other two.',
    credits: 'Recursive by Arrow Type (SIL OFL 1.1), via Google Fonts.',
    Demo: RecursiveTrio,
  },
  {
    id: 'type-figma-how',
    name: 'Figma selection on “how” (font picker)',
    lens: 'Type play',
    note: '“how” always sits in Figma’s blue selection frame, handles at its corners, as if it were still selected. Hover or tab to it and the face’s name tab and a glass toolbar appear. Click the word, the ‹ › buttons or the arrow keys to roll through eight faces (Averia, Fraunces, Instrument Serif, Avara, Corben, Katagami, kaeru kaeru, Allo); the left arrow steps back, and B toggles bold where the face has it. The pick is kept for the session.',
    changed:
      'The blue frame is there at rest and is the only hint: the “go on, pick one” copy and the chips are gone. The word’s place is now as wide as its widest face, so changing face no longer moves the sentence.',
    credits:
      'Averia Serif Libre, Fraunces, Corben via Google Fonts (OFL); Instrument Serif (OFL); Avara (Velvetyne, OFL); Katagami by Kevin Liu (OFL); kaeru kaeru (OFL); Departure Mono (OFL).',
    Demo: FigmaHow,
  },
]
