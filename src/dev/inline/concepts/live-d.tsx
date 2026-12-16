import type { InlineConcept } from '../kit'
import { WeatherDemo } from '../live/weather'

// The "live" batch, part four: the weather.

export const concepts: InlineConcept[] = [
  {
    id: 'live-rain',
    name: 'Jakarta’s weather, on the word',
    lens: 'Places & live',
    note: 'Whatever the sky over Jakarta is doing right now sits on the word, all the time, as one small 3D illustration: the sun over its corner, its rays turning slowly; a cloud with the sun over its shoulder; a pale cloud before a dark one; a cloud in bars of mist; a cloud whose rain falls behind the letters and out under the word; a storm cloud with its bolt. Each drifts and bobs a little, and the word takes the weather’s colour. Nothing takes room in the line. Hover, focus or tap for the temperature. The chips preview each sky; with Open-Meteo unreachable the word is plain.',
    changed:
      'The code-drawn sun, moon and clouds are replaced by Microsoft’s Fluent 3D weather art, one illustration per sky, and day and night are no longer told apart: the night scenes and their chip are gone. Rain now falls from the one cloud, behind the letters only, and its ripples on the baseline are gone.',
    needs:
      'Open-Meteo’s free tier is for non-commercial use and asks for a credit (CC BY 4.0): Imo to confirm the portfolio counts and where the credit goes. In production the Worker could ask and cache it, so the page never waits on a third party.',
    credits:
      'Weather data by Open-Meteo.com (CC BY 4.0); Fluent UI Emoji 3D by Microsoft (MIT), in layers; after jrl.design’s Buenos Aires blossoms.',
    Demo: WeatherDemo,
  },
]
