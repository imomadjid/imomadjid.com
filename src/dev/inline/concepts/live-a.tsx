import type { InlineConcept } from '../kit'
import { EarthZoomDemo } from '../live/earth-zoom'
import { FlightArcDemo } from '../live/flight-arc'

// The "live" batch, part one: places and maps.

const earthCredits =
  'Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0, s2maps.eu; contains modified Copernicus Sentinel data 2024-2026; NASA Earth Observatory, Blue Marble: Next Generation and Black Marble (Suomi NPP VIIRS), public domain; relief and sea depth from Mapzen/AWS Terrain Tiles.'

export const concepts: InlineConcept[] = [
  {
    id: 'live-java-zoom',
    name: 'Jakarta from above, zooming out to Indonesia',
    lens: 'Places & live',
    note: 'A small satellite view of Jakarta sits before the word: the bay’s blue above, the city below, a red dot on it that sends out a slow ring. It has no frame. Its edge fades to nothing under “in”, under “Jakarta” and under the lines above and below, the way the Texas mark sits in DocDraft’s heading. Hover or focus the view or the word (or tap it) and it zooms out in one move, by way of western Java, to the whole of Indonesia, Jakarta’s dot staying where it was and the word turning into its label; leave and it zooms back. The slot in the line never changes size. The chip swaps the daylight for the same ground by night, its cities lit.',
    changed:
      'The little map of Jakarta’s bay is merged into this one, and its card is gone. Java as a green die-cut and the flat vector pill are both replaced by textured-earth imagery, zoomed in on Jakarta at rest and out to Indonesia on hover, with an edge that fades under the surrounding text.',
    needs:
      'A place on the site for the imagery credit (CC BY 4.0 asks for one wherever the pictures show), and a look at EOX’s licence page, which could not be reached from here. The sea’s colour is painted from charted depth, not photographed, and so is the fine grain of Jakarta’s lights at night.',
    credits: earthCredits,
    Demo: EarthZoomDemo,
  },
  {
    id: 'live-flight-arc',
    name: 'A flight from Jakarta to you',
    lens: 'Places & live',
    note: 'A plane with a sticker’s white rim crosses a dotted arc from Jakarta’s red dot to your blue one, again and again, slowly, leaving a trail that runs from red through pink and violet into blue; your dot rings as it lands. The distance beside it is in miles for a visitor in the United States (try San Francisco) and kilometres for everyone else. Hover the arc and the plane hurries; press it to send it off again. Hover the city for where it comes from. Jakarta gets “hey, so are you”; unknown drops the clause.',
    changed:
      'The plane has a thin white outline, like a die-cut sticker’s rim, in both themes. In dark mode the plane was white, so there it is now the page’s dark inside the white rim. Nothing else changed.',
    needs:
      'The visitor’s coordinates: a small API field (rounded request.cf latitude and longitude in GET /api/postmarks) or a lookup from the place key; the preview cities stand in for it. Miles go by the stamp’s country code (US), or a United States time zone where there is no stamp; Imo to confirm that reading of “Americans”.',
    credits: 'Code-drawn; Scritto.',
    Demo: FlightArcDemo,
  },
]
