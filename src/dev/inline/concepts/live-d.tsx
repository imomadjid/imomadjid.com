import type { InlineConcept } from '../kit'
import { WeatherDemo } from '../live/weather'

// The "live" batch, part four: the weather.

export const concepts: InlineConcept[] = [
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
]
