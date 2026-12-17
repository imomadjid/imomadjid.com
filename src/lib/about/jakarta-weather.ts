// Jakarta's weather as the intro's “Jakarta” stands in it: the skies drawn round the word, what the
// Worker answers at /api/weather (src/lib/about/weather-api.ts, which reads Open-Meteo's weather
// codes into skies), and the season's usual sky for when nothing better is known.

/** What the sky is doing, as the word draws it. Day and night share one scene each. */
export type Sky =
  | 'clear'
  | 'partly cloudy'
  | 'overcast'
  | 'haze'
  | 'drizzle'
  | 'rain'
  | 'heavy rain'
  | 'storm'

/** GET /api/weather's answer: the sky, its words, °C, and when Open-Meteo was asked (ms). */
export type WeatherAnswer = { sky: Sky; label: string; temperature: number; at: number }

/** A stand-in sky, and the season it stands for. */
export type UsualSky = { sky: Sky; season: 'dry season' | 'rainy season' }

const seasonClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  month: 'numeric',
  hour: 'numeric',
  hourCycle: 'h23',
})

/**
 * Jakarta's usual sky for the time of year and day, for when nothing better is known: the wet
 * season (November to April) clouds over by midday and rains through the afternoon; the dry
 * season is mostly fair, with scattered cloud.
 */
export function usualSky(now: Date): UsualSky {
  const parts = seasonClock.formatToParts(now)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value)
  if (month > 4 && month < 11) return { sky: 'partly cloudy', season: 'dry season' }
  return { sky: hour >= 13 && hour < 20 ? 'rain' : 'overcast', season: 'rainy season' }
}
