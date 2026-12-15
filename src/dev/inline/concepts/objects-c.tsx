import type { InlineConcept } from '../kit'
import { wowFall } from '../objects/fall'
import { heyDemo } from '../objects/hey'
import { clayInk } from '../objects/ink'
import { webMobileMorph } from '../objects/morph'
import { windUpDemo } from '../objects/windup'

// The "objects" batch, part three: toys, materials and words that move.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-wow-fall',
    name: '“wow.” lets everything fall',
    lens: '3D objects',
    note: 'A handful of objects through all four paragraphs. Click the star-struck after “wow.” and they all fall out of their lines into a pile, leaving dashed slots. Pick them up and throw them; drop one near its slot to put it back, or ask “put them back?”.',
    credits: 'Fluent UI Emoji 3D (MIT); 3dicons (CC0).',
    Demo: wowFall,
  },
  {
    id: 'objects-clay-ink',
    name: 'Clay dipped in ink',
    lens: 'Colour & material',
    note: 'White clay objects after “design”, “engineering” and “product”, each dipped in its own ink (terracotta, blueprint, leaf) so they read as coloured clay with their own shading. They pop in one by one; hover tilts one toward the pointer, click toggles ink and plain clay. “paragraph two” inks the meeting’s mic and bubble.',
    credits: '3dicons (CC0).',
    Demo: clayInk,
  },
  {
    id: 'objects-wind-up-wow',
    name: 'Wind-up “wow”',
    lens: 'Wildcards',
    note: 'A tin toy’s key sticks out of the last “w” (in Shantell Sans, a slightly handwritten cousin of Allo). Drag the key round, or press and hold it (Space when focused), then let go: the letters bounce and hop as the key unwinds, longer the more you wound it.',
    credits: 'Shantell Sans by Shantell Martin and Arrow Type (OFL), via Google Fonts.',
    Demo: windUpDemo,
  },
  {
    id: 'objects-web-mobile-morph',
    name: 'Web-to-mobile morph glyph',
    lens: 'Work & proof',
    note: 'One outline after “web and mobile” that is a browser window or a phone, morphing between the two (one box, not two icons). It says “both” as the paragraph lands; hover “web” or “mobile” to morph it, or click it.',
    Demo: webMobileMorph,
  },
  {
    id: 'objects-hey-word',
    name: 'The word “Hey,” waves',
    lens: 'Motion',
    note: 'No emoji: the word “Hey,” itself waves, pivoting at its bottom left like a hand at the wrist. Click it to wave again; tap quickly for wider waves. While Imo’s phone is in Sleep Focus (or “preview asleep”) it yawns instead, and a “z” floats off it.',
    Demo: heyDemo,
  },
]
