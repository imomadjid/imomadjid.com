import type { InlineConcept } from '../kit'
import { CoordinatesDemo } from '../live/coords'
import { FlightArcDemo } from '../live/flight-arc'
import { JavaZoomDemo } from '../live/java-zoom'
import { MapPillDemo } from '../live/map-pill'
import { WeatherDemo } from '../live/weather'

// The "live" batch, part one: places and maps.

export const concepts: InlineConcept[] = [
  {
    id: 'live-map-card',
    name: 'A little map of Jakarta’s bay, leading the city',
    lens: 'Places & live',
    note: 'A pill-shaped map before “Jakarta”, die-cut like a sticker: the bay’s blue water above, the coast, the reclaimed islands and the motorways below, with no marker and no labels, drawn from OpenStreetMap in Apple Maps’ colours for light and dark. A ferry crosses the bay, slowly. Hover, focus or press the pill or the word and a copy lifts out and grows into the whole bay, the map zooming out inside it; Escape, a press outside or leaving puts it back.',
    changed:
      'The clay pin and the glass card over a grey tile are gone: the map itself is now the inline element, in colour at rest in both themes. What opens is the same map zoomed out to the whole bay, not a separate card.',
    needs:
      'Where the “© OpenStreetMap contributors” credit goes on the site: the licence asks for one wherever the map is shown.',
    credits:
      'Map data © OpenStreetMap contributors (ODbL), by way of OpenFreeMap’s vector tiles; colours chosen after Apple Maps, not sampled from it.',
    Demo: MapPillDemo,
  },
  {
    id: 'live-java-zoom',
    name: 'Java, die-cut, that zooms out to the archipelago',
    lens: 'Places & live',
    note: 'Java sits before “Jakarta” as a small green die-cut island with a white rim, Jakarta a red dot that sends out a slow ring every few seconds. Hover or focus the island or the word (or tap it): the same little box zooms out to all of Indonesia, the other islands focusing in west to east.',
    changed:
      'The word “Jakarta” triggers the zoom too, and nothing clips the drawing any more: the SVG overflows its box, so the islands focus in whole. Java is now green with a sticker’s rim (it was a pale grey smudge), a little larger, with the dot’s ring as its idle motion, and the caption under it is gone.',
    credits: 'Natural Earth 1:10m land (public domain).',
    Demo: JavaZoomDemo,
  },
  {
    id: 'live-flight-arc',
    name: 'A flight from Jakarta to you',
    lens: 'Places & live',
    note: 'A plane crosses a dotted arc from Jakarta’s red dot to your blue one, again and again, slowly, leaving a trail that runs from red through pink and violet into blue; your dot rings as it lands. The distance beside it is in miles for a visitor in the United States (try San Francisco) and kilometres for everyone else. Hover the arc and the plane hurries; press it to send it off again. Hover the city for where it comes from. Jakarta gets “hey, so are you”; unknown drops the clause.',
    changed:
      'A plane, not a paper dart, and its trail is coloured; the route stays dotted in the same colours between flights, so it is never grey. The distance now rolls in once on Scritto instead of counting up in seven overlapping beats, shows miles for Americans, and the flight keeps going on its own without replaying on hover.',
    needs:
      'The visitor’s coordinates: a small API field (rounded request.cf latitude and longitude in GET /api/postmarks) or a lookup from the place key; the preview cities stand in for it. Miles go by the stamp’s country code (US), or a United States time zone where there is no stamp; Imo to confirm that reading of “Americans”.',
    credits: 'Code-drawn; Scritto.',
    Demo: FlightArcDemo,
  },
  {
    id: 'live-rain',
    name: 'Jakarta’s weather, on the word',
    lens: 'Places & live',
    note: 'Whatever the sky over Jakarta is doing right now happens on the word, all the time: the sun turning over its corner, a moon and stars, clouds drifting across its top, rain falling through the letters and rippling on the baseline, a flash of lightning, haze sliding past. The word takes the weather’s colour. Hover, focus or tap for the temperature. The chips preview each sky, by day or night; with Open-Meteo unreachable it shows only what the clock knows, the sun or the moon.',
    changed:
      'It was a shower you had to click for. Now the weather is real (Open-Meteo, asked once and kept for 15 minutes) and constant, with a scene for clear, partly cloudy, overcast, haze, drizzle, rain, heavy rain and storm, by day and by night, and the word is coloured at rest.',
    needs:
      'Open-Meteo’s free tier is for non-commercial use and asks for a credit (CC BY 4.0): Imo to confirm the portfolio counts and where the credit goes. In production the Worker could ask and cache it, so the page never waits on a third party.',
    credits:
      'Weather data by Open-Meteo.com (CC BY 4.0); code-drawn, after jrl.design’s Buenos Aires blossoms.',
    Demo: WeatherDemo,
  },
  {
    id: 'live-coordinates',
    name: 'Coordinates on a surveyor’s tag',
    lens: 'Places & live',
    note: 'Jakarta’s coordinates on a small teal tag after the city, in Departure Mono, with a beacon that keeps pinging; they decode digit by digit as the paragraph lands. Click (or Enter) copies “-6.2088, 106.8456”, and the tag turns green and says so in the same box. Alt- or ⌘-click (or a long press) opens OpenStreetMap there.',
    changed:
      'It was a barely-there grey footnote. Now it is a coloured tag at text size with its own slow motion, and “Copied” rolls in inside the tag instead of a label laid over the next words.',
    credits: 'Departure Mono (OFL); Scritto.',
    Demo: CoordinatesDemo,
  },
]
