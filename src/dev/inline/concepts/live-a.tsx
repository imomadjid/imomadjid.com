import type { InlineConcept } from '../kit'
import { CoordinatesDemo } from '../live/coords'
import { FlightArcDemo } from '../live/flight-arc'
import { JavaZoomDemo } from '../live/java-zoom'
import { MapCardDemo } from '../live/map-card'
import { PushpinDemo } from '../live/pushpin'
import { RainDemo } from '../live/rain'

// The "live" batch, part one: places and maps.

export const concepts: InlineConcept[] = [
  {
    id: 'live-map-card',
    name: 'Clay pin that opens a map card',
    lens: 'Places & live',
    note: 'A clay pin drops onto “Jakarta” as the paragraph lands. Hover (or focus, or tap) and a little static-glass map card grows out of the pin; move the pointer over the map to pan it. Escape or pointer-out folds it back into the pin.',
    needs:
      'Production needs its own tile source (a self-made static render, or OpenFreeMap): OSM’s tile policy rules out shipping this tile. Imo to confirm a city-centre point is fine.',
    credits:
      'Pin from 3dicons (CC0); map tile © OpenStreetMap contributors (ODbL, tiles CC BY-SA 2.0), prototype only; Departure Mono (OFL).',
    Demo: MapCardDemo,
  },
  {
    id: 'live-java-zoom',
    name: 'Java silhouette that zooms out to the archipelago',
    lens: 'Places & live',
    note: 'Java’s outline sits before “Jakarta” like a long, flat ink glyph, Jakarta a red dot that sends out one ring as the paragraph lands. Hover or focus it: the same little box zooms out to all of Indonesia, the other islands focusing in west to east.',
    credits: 'Natural Earth 1:10m land (public domain).',
    Demo: JavaZoomDemo,
  },
  {
    id: 'live-flight-arc',
    name: 'A flight arc from Jakarta to you',
    lens: 'Places & live',
    note: 'A dashed arc from Jakarta’s red dot to yours, drawn as the paragraph lands with a paper plane riding its tip while the distance counts up. Hover the arc to replay the flight (the plane flies home as you leave); hover the city for where it comes from. Try the preview cities, Jakarta (“hey, so are you”) and unknown (the clause drops).',
    needs:
      'The visitor’s coordinates: a small API field (rounded request.cf latitude and longitude in GET /api/postmarks) or a lookup from the place key. The preview cities stand in for it; the copy stays hedged (as the crow flies, from Cloudflare’s guess).',
    credits: 'Code-drawn; Scritto.',
    Demo: FlightArcDemo,
  },
  {
    id: 'live-rain',
    name: 'Make it rain on Jakarta',
    lens: 'Places & live',
    note: 'A pure discovery: “Jakarta” has only a faint dotted underline. Click it for a short monsoon shower, streaks falling behind and in front of the letters and rippling on the baseline, while the word gets wet (darker, heavier) and slowly dries. Click again mid-shower to make it pour.',
    needs:
      'None for the toy. An “it’s actually raining” auto-shower would need a live weather source such as Open-Meteo, so it stays off.',
    credits: 'Code-drawn, after jrl.design’s Buenos Aires blossoms.',
    Demo: RainDemo,
  },
  {
    id: 'live-coordinates',
    name: 'Coordinates that decode under the city',
    lens: 'Places & live',
    note: 'Jakarta’s coordinates as a raised cartographer’s footnote in Departure Mono, barely there; they decode digit by digit as the paragraph lands. Hover for a dotted underline and “Copy”; click copies “-6.2088, 106.8456”. Alt- or ⌘-click (or long-press) opens OpenStreetMap there.',
    credits: 'Departure Mono (OFL); Scritto.',
    Demo: CoordinatesDemo,
  },
  {
    id: 'live-pushpin-pull',
    name: 'Pushpin stuck into “Jakarta”: pull it to see the map',
    lens: '3D objects',
    note: 'A code-drawn pushpin pokes into the last “a” of “Jakarta” as the paragraph lands, its needle going in behind the letter. Hover to wiggle it in its hole; press its head and pull up: it resists, then pops free onto a die-cut map of DKI Jakarta. Click outside or Escape flies it home. Click or Enter toggles too.',
    credits: 'Code-drawn pin; DKI Jakarta outline © OpenStreetMap contributors (ODbL).',
    Demo: PushpinDemo,
  },
]
