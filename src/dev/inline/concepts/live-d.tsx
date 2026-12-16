import type { InlineConcept } from '../kit'
import { WeatherDemo } from '../live/weather'

// The "live" batch, part four: the weather.

export const concepts: InlineConcept[] = [
  {
    id: 'live-rain',
    name: 'Jakarta’s weather, on the word',
    lens: 'Places & live',
    note: 'Whatever the sky over Jakarta is doing right now happens around the word, all the time, as a small 3D scene in the style of Fluent’s weather set, drawn here: a far cloud up behind “Ja”, a bigger one behind the middle of the word, and on cloudy days a small one in front of its last letter, each drifting on its own slow beat. A clear day has the sun over the corner, its rays turning; partly cloudy, the sun peeks over a cloud. Rain falls from the clouds as fine slanted streaks behind the letters and splashes on the ground just under them; heavy rain is denser, with a mist low over the word; haze drifts through in soft bands; and in a storm, every few seconds, lightning lights its cloud from inside, a bolt flickers in front and the word brightens. The letters are cut out of whatever lies behind them by a thin ring of the page’s colour, so the word stays legible, and the word takes the weather’s colour. Nothing takes room in the line. Hover, focus or tap for the temperature. If Open-Meteo is rate-limited or unreachable it shows the last answer from the past six hours, and failing that the season’s usual sky, and the tooltip says which. The chips preview each sky.',
    changed:
      'Fluent’s single cloud is replaced by art drawn here in its style and composed as a scene: two or three clouds at different depths, one in front of the word. Rain is now a particle system with splashes, lightning lights the cloud and the word now and then instead of a bolt always hanging there, haze drifts in soft bands, and a rate-limited Open-Meteo shows the last or usual sky instead of plain text.',
    needs:
      'Open-Meteo’s free tier is for non-commercial use and asks for a credit (CC BY 4.0): Imo to confirm the portfolio counts and where the credit goes. In production the Worker could ask and cache it, so the page never waits on a third party. The fallback’s “usual sky” (rain on wet-season afternoons, grey otherwise; fair in the dry season) is a rough reading of Jakarta’s climate, not data.',
    credits:
      'Weather data by Open-Meteo.com (CC BY 4.0); code-drawn art after Microsoft’s Fluent UI Emoji 3D weather icons; after jrl.design’s Buenos Aires blossoms.',
    Demo: WeatherDemo,
  },
]
