import type { InlineConcept } from '../kit'
import { globeDemo } from '../objects/globe'
import { waveDemo } from '../objects/wave'

// The "objects" batch, part one: the globe before "Jakarta" and the hello.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-globe',
    name: 'The Earth as a map, before “Jakarta”, that dives to the bay',
    lens: '3D objects',
    note: 'A small globe leads “Jakarta”, drawn as Apple Maps draws the world: soft blue sea, pale land, green where it is forest or park, thin borders, and in dark mode Apple’s own deep navy sea and dark teal land. Jakarta is marked and faces you, and the globe sways a little either side of it. Hover for Jakarta’s time. Press it and it lifts out of the line into a round window and dives in one motion: the whole globe, Indonesia, Java, then the bay Jakarta sits on, with the main roads coming in as you near the city. There you can drag the map, zoom with the wheel or a pinch (or + and −), and move it with the arrow keys; press the map, press the globe in the line, press outside or Escape and it flies back into the word.',
    changed:
      'The satellite Earth is now a vector map in Apple Maps’ colours, light and dark, from the globe down to Jakarta’s roads, and it sits before “Jakarta” instead of after it. The lift and the dive are one spring-driven motion that overlap rather than run one after the other, and the way back flies home without stopping at the whole globe.',
    needs:
      'A place on the site for the OpenStreetMap credit (the ODbL asks for “© OpenStreetMap contributors” wherever the Java and Jakarta maps show). Which land is green, bare or built up is estimated from satellite colour, not taken from a land-cover dataset, so the parks and forest are close but not exact. I dropped the day and night line, since a map in flat colours is a drawing rather than a photo of the planet as it is now; only the hover says whether it is day in Jakarta. It can come back as a soft shade if you miss it.',
    credits:
      'Natural Earth (public domain); © OpenStreetMap contributors, ODbL, via OpenFreeMap and OpenMapTiles; land cover estimated from NASA Blue Marble: Next Generation (public domain), Sentinel-2 cloudless 2016 by EOX IT Services GmbH (CC BY 4.0, s2maps.eu) and Copernicus Sentinel data 2016 and 2024-2026; colours after Apple Maps.',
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
