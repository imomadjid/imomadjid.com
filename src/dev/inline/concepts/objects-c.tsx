import type { InlineConcept } from '../kit'
import { wowFall } from '../objects/fall'
import { heyDemo } from '../objects/hey'
import { webMobileMorph } from '../objects/morph'
import { windUpDemo } from '../objects/windup'

// The "objects" batch, part three: toys and words that move.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-wow-fall',
    name: '“wow.” lets everything fall',
    lens: '3D objects',
    note: 'Six coloured 3D objects sit through all four paragraphs, and the star-struck after “wow.” twinkles and gives a small start now and then. Press it and they all fall out of their lines into a pile, leaving dashed slots. Pick them up and throw them; to put one back, drop it near its slot, click it, or press its empty slot. The star’s slot (or Escape) calls them all home.',
    changed:
      'The grey clay pin and mic are now coloured objects, each with a soft shadow, and the star twinkles by itself. The “put them back?” button is gone: clicking an object or its empty slot sends it home.',
    credits: 'Fluent UI Emoji 3D (MIT); 3dicons (CC0).',
    Demo: wowFall,
  },
  {
    id: 'objects-wind-up-wow',
    name: 'Wind-up “wow”',
    lens: 'Wildcards',
    note: 'A brass toy key sticks out of a bold “wow”. Winding it (click, hold, drag it round, or hold Space) swells the “o”, so the more you wind, the bigger the wow; let go and the letters hop while the key runs down and the “o” shrinks back. Every nine seconds it gives itself half a turn, so the link shows without touching it.',
    changed:
      'Winding now grows the “o”, which is the wow, and the word winds itself now and then. The letters grow inside room the word already has, so nothing around it shifts, and the key is brass instead of grey.',
    Demo: windUpDemo,
  },
  {
    id: 'objects-web-mobile-morph',
    name: 'Web-to-mobile morph glyph',
    lens: 'Work & proof',
    note: 'One small device after “web and mobile”, drawn to Apple’s published proportions with a blue-to-violet screen: an iPhone that morphs into a MacBook, then an iPad, then back, every few seconds. Every part (shell, screen, camera, base, thumb scoop) is the same rounded box reshaped, so it is one object changing, not three icons swapping. Hover “web” for the MacBook or “mobile” for the iPhone; click it to step on.',
    changed:
      'The abstract outline is now accurate drawings of an iPhone, a MacBook and an iPad with a coloured screen, morphing in that order by itself. They are original drawings, not SF Symbols.',
    needs:
      'Body and screen sizes are from Apple’s tech specs; corner radii, the island, the notch and the base are measured off product photos, so approximate.',
    Demo: webMobileMorph,
  },
  {
    id: 'objects-hey-word',
    name: 'The word “Hey,” waves',
    lens: 'Motion',
    note: 'No emoji: the word “Hey,” itself is the wave, set bold in a warm orange gradient, tipped back like a hand mid-wave with two motion marks off its corner. It waves as the paragraph lands and again every seven seconds; hover leans it in, a click waves it, and quick taps wave wider. While Imo’s phone is in Sleep Focus (or “preview asleep”) it yawns instead, and a “z” floats off it.',
    changed:
      'It now shows at rest (bold, coloured, tilted, with motion marks) and waves by itself every seven seconds. Hover has its own lean instead of replaying the wave.',
    Demo: heyDemo,
  },
]
