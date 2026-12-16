// Jakarta's weather for the intro's “Jakarta”, asked of Open-Meteo by the Worker rather than by
// the visitor's browser, so the visitor's address never reaches a third party and the site asks
// Open-Meteo at most once every ten minutes per Cloudflare location, whoever visits:
//
//   GET /api/weather   { sky, label, temperature, at }, or 503 when nothing is known
//
// Each answer is kept in the Cache API for six hours. Under ten minutes old it is answered as it
// is; older, Open-Meteo is asked again, and if it can't be reached (it rate-limits shared
// addresses) the kept answer stands in, its `at` saying how old it is.

import { jakartaPlace } from '#/lib/about/jakarta'
import type { Sky, WeatherAnswer } from '#/lib/about/jakarta-weather'

export const weatherPath = '/api/weather'

// WMO weather codes, as Open-Meteo reports them, with their own words. Snow can't fall on Jakarta;
// any code missing here reads as overcast.
const codes = new Map<number, readonly [Sky, string]>([
  [0, ['clear', 'clear']],
  [1, ['clear', 'mostly clear']],
  [2, ['partly cloudy', 'partly cloudy']],
  [3, ['overcast', 'overcast']],
  [45, ['haze', 'fog']],
  [48, ['haze', 'fog']],
  [51, ['drizzle', 'light drizzle']],
  [53, ['drizzle', 'drizzle']],
  [55, ['drizzle', 'heavy drizzle']],
  [56, ['drizzle', 'drizzle']],
  [57, ['drizzle', 'heavy drizzle']],
  [61, ['rain', 'light rain']],
  [63, ['rain', 'rain']],
  [65, ['heavy rain', 'heavy rain']],
  [66, ['rain', 'rain']],
  [67, ['heavy rain', 'heavy rain']],
  [80, ['rain', 'light showers']],
  [81, ['rain', 'showers']],
  [82, ['heavy rain', 'heavy showers']],
  [95, ['storm', 'a thunderstorm']],
  [96, ['storm', 'a thunderstorm']],
  [99, ['storm', 'a thunderstorm']],
])

/** The part of Open-Meteo's forecast answer the Worker asks for. */
type OpenMeteoAnswer = { current?: { temperature_2m?: number; weather_code?: number } }

/** Open-Meteo's current weather as the word reads it, or undefined if it holds none. */
function readOpenMeteo(body: OpenMeteoAnswer, at: number): WeatherAnswer | undefined {
  const temperature = Number(body.current?.temperature_2m)
  const code = body.current?.weather_code
  if (!Number.isFinite(temperature) || code === undefined) return
  const [sky, label] = codes.get(code) ?? ['overcast', 'overcast']
  return { sky, label, temperature: Math.round(temperature), at }
}

const endpoint = `https://api.open-meteo.com/v1/forecast?latitude=${jakartaPlace.lat}&longitude=${jakartaPlace.lon}&current=temperature_2m,weather_code&timezone=Asia%2FJakarta`
/** How long an answer is answered as it is, ms: Open-Meteo's current data steps every 15 min. */
const fresh = 10 * 60_000
/** How long an answer is kept to stand in when Open-Meteo can't be reached, s. */
const kept = 6 * 3600
const timeout = 4000

const json = (body: WeatherAnswer | { error: string }, maxAge: number, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge > 0 ? `public, max-age=${maxAge}` : 'no-store',
    },
  })

/** What the handler works with: the Worker's Cache API, its `waitUntil`, and `fetch`. */
type Means = {
  /** Where answers are kept. */
  cache: Pick<Cache, 'match' | 'put'>
  /** Lets a new answer be stored after the response has gone. */
  waitUntil: (work: Promise<unknown>) => void
  fetch?: (url: string, init: RequestInit) => Promise<Response>
  /** The time now, ms. */
  now?: number
}

/** Asks Open-Meteo for Jakarta's weather now; undefined if it can't be had. */
async function ask(get: NonNullable<Means['fetch']>, now: number) {
  try {
    const response = await get(endpoint, { signal: AbortSignal.timeout(timeout) })
    if (!response.ok) return
    // SAFETY: Open-Meteo's documented forecast answer; readOpenMeteo checks every field it reads.
    const body = (await response.json()) as OpenMeteoAnswer
    return readOpenMeteo(body, now)
  } catch {
    return undefined
  }
}

/** Answers /api/weather. */
export async function weatherApi(
  request: Request,
  { cache, waitUntil, fetch: get = (url, init) => fetch(url, init), now = Date.now() }: Means,
) {
  if (request.method !== 'GET')
    return new Response(null, { status: 405, headers: { Allow: 'GET' } })
  const key = new Request(new URL(weatherPath, request.url))
  const held = await cache.match(key)
  // SAFETY: only this handler stores under `key`, always a WeatherAnswer.
  const last = held ? ((await held.json()) as WeatherAnswer) : undefined
  const age = last ? now - last.at : Infinity
  if (last && age < fresh) return json(last, Math.ceil((fresh - age) / 1000))
  const answer = await ask(get, now)
  if (answer) {
    waitUntil(cache.put(key, json(answer, kept)))
    return json(answer, fresh / 1000)
  }
  // Open-Meteo is out of reach: the last answer if one is kept, asked again in a minute.
  return last ? json(last, 60) : json({ error: 'unavailable' }, 0, 503)
}
