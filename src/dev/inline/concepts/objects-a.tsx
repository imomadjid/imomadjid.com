import type { InlineConcept } from '../kit'
import { globeDemo } from '../objects/globe'
import { waveDemo } from '../objects/wave'

// The "objects" batch, part one: Jakarta's globe and the hello.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-globe',
    name: 'Globe with Jakarta’s real day and night',
    lens: '3D objects',
    note: 'A cobe globe after “Jakarta”, the city marked and facing you, swaying a little: bright blue while it’s day there, dark with glowing land at night. Hover for Jakarta’s time. Press it and it grows out of the line into a globe you can turn (drag, or arrow keys) with Jakarta labelled; press again, press outside or Escape to put it back.',
    changed:
      'Rebuilt on cobe. A press now grows it out of the line into a large globe that turns to Jakarta and labels it, so you can see where it is.',
    credits: 'cobe by Shu Ding (MIT).',
    Demo: globeDemo,
  },
  {
    id: 'objects-wave-hand',
    name: 'Wrist-pivot wave on “Hey”',
    lens: '3D objects',
    note: 'A glossy Fluent hand between “Hey” and the comma waves once from the wrist as the paragraph lands, and again every so often by itself. Hover and it leans in for a high five; click to wave.',
    changed:
      'It now waves by itself now and then, hover has its own lean instead of a second wave, and the Noto variant is gone.',
    credits: 'Fluent UI Emoji 3D (MIT).',
    Demo: waveDemo,
  },
]
