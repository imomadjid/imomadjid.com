import type { InlineConcept } from '../kit'
import { ApiChipDemo } from '../live/api-chip'
import { ClockDemo } from '../live/clock'
import { SkyDemo } from '../live/sky'
import { TimeWordDemo } from '../live/time-word'

// The "live" batch, part two: time, sky and sleep.

export const concepts: InlineConcept[] = [
  {
    id: 'live-clock',
    name: 'A little watch keeping Jakarta’s time',
    lens: 'Places & live',
    note: 'A tiny watch in the sentence keeps Jakarta’s time, its second hand sweeping, with the time beside it and how far ahead of you that is. The dial is amber while the sun is up over Jakarta and indigo after dark. Hover, focus or tap the time for both clocks side by side; click “… ahead of you” to switch 12h and 24h.',
    changed:
      'It was plain text until you hovered. Now a small coloured watch with real hands sits in the line and moves on its own, and the digits roll in inside a box of their final width, so nothing shifts.',
    needs:
      'The clause can only be written once the page knows the visitor’s clock, so it joins the sentence as the page hydrates: on the homepage it should arrive with the intro’s word-by-word entrance, not after it.',
    credits: 'Code-drawn; Scritto for the rolling digits.',
    Demo: ClockDemo,
  },
  {
    id: 'live-sky-window',
    name: 'A little window onto Jakarta’s real sky',
    lens: 'Places & live',
    note: 'A glossy little widget before “Jakarta” whose sky is Jakarta’s right now, from the sun’s real elevation: a glass orb with the horizon across it and the sun (or a crescent, among stars) where it stands. Its sun glows and its stars twinkle, slowly. Hover, focus or tap and it opens into a world-clock row: the hour offset from you, the time, and the weather or the next sunrise or sunset. Drag the row, wheel sideways, click either half or use the arrow keys to move through the day; it runs back to now as it closes.',
    changed:
      'Restyled after luyuhang’s widgets and Touch Time’s world-clock row: saturated skies, a glass orb with a rim light, a top gloss and a tinted shadow, in the line and in the card it opens into. The card now shows the time, your offset and live weather, and scrubbing works by click and keyboard as well as drag.',
    needs:
      'The weather is Open-Meteo’s, whose free tier is for non-commercial use and asks for a credit (CC BY 4.0): Imo to confirm the portfolio counts and where the credit goes. Without it the corner shows the next sunrise or sunset.',
    credits:
      'Code-drawn, after luyuhang’s widgets and Touch Time (style only, no artwork). Sky from a NOAA-style solar position for Jakarta; weather data by Open-Meteo.com (CC BY 4.0).',
    Demo: SkyDemo,
  },
  {
    id: 'live-time-of-day-word',
    name: 'Time of day, painted in Jakarta’s sky',
    lens: 'Places & live',
    note: '“where it’s night as you read this”: the word comes from Jakarta’s real sun (dawn, morning, midday, afternoon, golden hour, evening, night) and is painted in that hour’s two colours, which drift through it all the time. A die-cut sun turns slowly before it by day; a crescent rocks there by night. Hover, focus or tap for the exact time on a tag in the same paint.',
    changed:
      'The paint is saturated now, with its own colours for light and dark pages (it was mixed half into the text colour, so it read muddy on white and pale on black), and it keeps moving. The sun or moon is a die-cut sticker in the line at rest instead of a glyph that only showed on hover.',
    credits:
      'Sun and crescent stickers from the lab’s set (Fluent UI Emoji 3D, MIT, die-cut); Departure Mono (OFL); Scritto.',
    Demo: TimeWordDemo,
  },
  {
    id: 'live-sleep-api-chip',
    name: 'GET /api/sleep, in the sentence',
    lens: 'Type play',
    note: 'The site’s real Sleep Focus endpoint as an engineer’s aside in Katagami Mono, coloured as API docs colour a request: a green GET badge, the path, and “awake” in green or “asleep” in violet beside a live dot that pings every few seconds. The path types in as the paragraph lands. Click it (or Enter) to really call the API: the response types into a small console under the chip, with the status, how long it took and when. Click again, press Escape or click away to close it.',
    changed:
      'Nothing shifts any more: the chip takes its final width from the first frame (the typing fills a box that is already there, sized for “asleep”, the longer answer), it never breaks across lines, and the response opens in a console over the text instead of growing the sentence. It is also in colour at rest, with a dot that pings.',
    credits: 'Katagami Mono (OFL); Scritto.',
    Demo: ApiChipDemo,
  },
]
