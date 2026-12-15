import type { InlineConcept } from '../kit'
import { ApiChipDemo } from '../live/api-chip'
import { AsleepDemo } from '../live/asleep'
import { ClockDemo } from '../live/clock'
import { OverlapDemo } from '../live/overlap'
import { SkyDemo } from '../live/sky'
import { TimeWordDemo } from '../live/time-word'

// The "live" batch, part two: time, sky and sleep.

export const concepts: InlineConcept[] = [
  {
    id: 'live-clock',
    name: 'Live Jakarta clock that does the time-zone maths',
    lens: 'Places & live',
    note: 'Jakarta’s time in the sentence, rolling in from --:-- as the paragraph lands, with how far ahead of you it is. Hover the time for both clocks; click “… ahead of you” to switch 12h and 24h. Try “arc over Jakarta” and hover the city, and “preview asleep”.',
    credits: 'Scritto for the rolling digits.',
    Demo: ClockDemo,
  },
  {
    id: 'live-sky-window',
    name: 'A little window onto Jakarta’s real sky',
    lens: 'Places & live',
    note: 'A tiny window whose sky is Jakarta’s right now, from the sun’s real elevation (stars and a crescent at night); the sun rises into place as the paragraph lands. Hover it to open the sky into a card with the day’s arc and the time to sunset, then wheel or drag sideways to scrub ±12 hours. “chip” puts the sky in a pill around “Jakarta” instead.',
    credits:
      'Code-drawn; pin from 3dicons (CC0). Sky from a NOAA-style solar position for Jakarta.',
    needs:
      'No weather is shown, so none is invented; a weather layer would need a live source such as Open-Meteo.',
    Demo: SkyDemo,
  },
  {
    id: 'live-asleep-clause',
    name: '“Probably asleep right now”',
    lens: 'Places & live',
    note: 'A clause that exists only while Imo’s phone is in Sleep Focus (try “preview asleep”): it unfolds into the first sentence, its words focusing in. Hover it for where it comes from; click the zzz sticker to send a Z up. “awake variant” shows a still green dot and “awake in Jakarta” instead of nothing.',
    credits: 'zzz sticker from the lab’s set (Fluent UI Emoji 3D, MIT, die-cut).',
    Demo: AsleepDemo,
  },
  {
    id: 'live-time-of-day-word',
    name: 'Time of day, painted in Jakarta’s sky',
    lens: 'Places & live',
    note: '“where it’s afternoon as you read this”: the word comes from Jakarta’s real sun (dawn, morning, midday, afternoon, golden hour, evening, night), filled with a muted sky gradient, the paragraph’s only colour. A brighter band sweeps it as the paragraph lands; hover for a little sun or moon and the exact time. “scrub hour” runs through a whole day.',
    credits: 'Code-drawn; Departure Mono (OFL); Scritto.',
    Demo: TimeWordDemo,
  },
  {
    id: 'live-us-overlap',
    name: 'Americans flag that shows our overlap hours',
    lens: 'Places & live',
    note: 'A small US flag before “Americans” waves once as the paragraph lands (hover the flag to wave it again). Hover “Americans” for a card of Jakarta’s day against the US team’s, hour by hour, with the overlap washed green; move the pointer across the bars to read both clocks at any hour.',
    needs:
      '[US team time zone] (which zone DocDraft’s team works in; New York here) and Imo’s working hours, if the band should be his rather than a generic 9 to 6. At 9 to 6 each, Jakarta and New York don’t overlap at all.',
    credits: 'Flag from Noto Emoji’s region flags (public domain); Departure Mono (OFL).',
    Demo: OverlapDemo,
  },
  {
    id: 'live-sleep-api-chip',
    name: 'GET /api/sleep, in the sentence',
    lens: 'Type play',
    note: 'The site’s real Sleep Focus endpoint as an engineer’s aside in Katagami Mono: the path types in behind a caret as the paragraph lands, then “→ awake” (or asleep) with its dot. Click it to really call the API and type the response in; click again to fold it. Hover for when it was last checked.',
    credits: 'Katagami Mono (OFL); Departure Mono (OFL); Scritto.',
    Demo: ApiChipDemo,
  },
]
