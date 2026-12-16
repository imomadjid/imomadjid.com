import type { InlineConcept } from '../kit'
import { globeDemo } from '../objects/globe'
import { waveDemo } from '../objects/wave'

// The "objects" batch, part one: Jakarta's globe and the hello.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-globe',
    name: 'The Earth, lit as it is now, that dives to Jakarta',
    lens: '3D objects',
    note: 'A small photographic Earth after “Jakarta”, the city marked and facing you, swaying a little. It is lit as the planet is at this minute: daylight where the sun is up, city lights where it isn’t, so by Jakarta’s evening the night comes across it. Hover for Jakarta’s time. Press it and it lifts out of the line into a round window and dives: the whole globe, then Indonesia, then Java, then the bay Jakarta sits on, one sphere all the way down. There you can drag the map, zoom with the wheel or a pinch (or + and −), and move it with the arrow keys; press it again, press outside or Escape to fly back out. Of the two map ideas I think this is the stronger: at text size a whole Earth reads at a glance where a patch of coast takes a second look, and the dive shows the same places the other card does in one move. The view before the word is the quieter one, and the one that sits in the text as the Texas mark does.',
    changed:
      'Combined with the Jakarta map: the dotted cobe globe is now a textured Earth, and a press no longer stops at a big globe but dives through Indonesia and Java to the same satellite view of Jakarta’s bay the map card uses. The day and night are now a real line across the planet, not one look for the whole ball.',
    needs:
      'A place on the site for the imagery credit (CC BY 4.0 asks for one wherever the pictures show). The sea’s colour in the closer views is painted from charted depth, and Jakarta’s own night lights are drawn finer than the satellite measures them.',
    credits:
      'NASA Earth Observatory, Blue Marble: Next Generation and Black Marble (Suomi NPP VIIRS), public domain; Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0, s2maps.eu; contains modified Copernicus Sentinel data 2024-2026; relief and sea depth from Mapzen/AWS Terrain Tiles.',
    Demo: globeDemo,
  },
  {
    id: 'objects-wave-hand',
    name: 'Wrist-pivot wave on “Hey”',
    lens: '3D objects',
    note: 'A glossy Fluent hand between “Hey” and the comma waves once from the wrist as the paragraph lands, and again every so often by itself. Hover and it leans in for a high five; click to wave.',
    credits: 'Fluent UI Emoji 3D (MIT).',
    Demo: waveDemo,
  },
]
