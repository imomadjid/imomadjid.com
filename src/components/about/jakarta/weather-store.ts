import { useSyncExternalStore } from 'react'

import { usualSky } from '#/lib/about/jakarta-weather'
import type { Sky, UsualSky, WeatherAnswer } from '#/lib/about/jakarta-weather'

// Jakarta's weather now, from the Worker (GET /api/weather, which asks Open-Meteo and keeps its
// answer ten minutes). One request for the page, the answer kept in localStorage: a kept answer
// under ten minutes old stands without asking, and one under six hours old stands in, as the last
// known sky, when the Worker can't answer. With nothing kept at all, the season's usual sky
// stands in, and says so.

type WeatherState =
  | { status: 'loading' }
  | { status: 'live'; weather: WeatherAnswer }
  /** The weather as last known, from `weather.at`. */
  | { status: 'stale'; weather: WeatherAnswer }
  /** Nothing known: the season's usual sky stands in. */
  | { status: 'offline'; usual: UsualSky }

const store = 'about:jakarta-weather'
/** How long an answer counts as now, ms. */
const fresh = 10 * 60_000
/** How long an answer is kept to stand in, ms. */
const kept = 6 * 3_600_000
/** How soon after a failure to ask again, ms. */
const retry = 2 * 60_000
const timeout = 6000

let state: WeatherState = { status: 'loading' }
let failedAt = 0
let request: Promise<void> | undefined
const listeners = new Set<() => void>()
const set = (next: WeatherState) => {
  state = next
  for (const listener of listeners) listener()
}

/** The weather as `answer` tells it now: live while it is recent, else the last known. */
const stateOf = (weather: WeatherAnswer): WeatherState =>
  Date.now() - weather.at < 2 * fresh ? { status: 'live', weather } : { status: 'stale', weather }

/** The answer kept, if it is under `within` ms old. */
function keptAnswer(within: number) {
  try {
    // SAFETY: only `refresh` below writes this key, always a WeatherAnswer; null without one.
    const answer = JSON.parse(localStorage.getItem(store) ?? 'null') as WeatherAnswer | null
    if (answer && Date.now() - answer.at <= within) return answer
  } catch {
    // Storage refused or held something else: nothing is kept.
  }
  return undefined
}

/** Asks once at a time, not while what it has is fresh, nor too soon after failing. */
function refresh() {
  if (request) return
  if (state.status === 'live' && Date.now() - state.weather.at < fresh) return
  if (state.status !== 'loading' && Date.now() - failedAt < retry) return
  const recent = keptAnswer(fresh)
  if (recent) return set(stateOf(recent))
  request = fetch('/api/weather', { signal: AbortSignal.timeout(timeout) })
    .then(async (response) => {
      if (!response.ok) throw new Error(`/api/weather answered ${response.status}`)
      // SAFETY: a 200 from /api/weather is a WeatherAnswer (src/lib/about/weather-api.ts).
      const answer = (await response.json()) as WeatherAnswer
      try {
        localStorage.setItem(store, JSON.stringify(answer))
      } catch {
        // Storage refused: it just asks again next time.
      }
      set(stateOf(answer))
    })
    .catch(() => {
      // The Worker couldn't answer: the last known sky if it is recent, else the season's.
      failedAt = Date.now()
      const last = keptAnswer(kept)
      set(
        last
          ? { status: 'stale', weather: last }
          : { status: 'offline', usual: usualSky(new Date()) },
      )
    })
    .finally(() => {
      request = undefined
    })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
/** Subscribes and asks: now, and again when a tab left open comes back to view. */
const subscribeAsking = (listener: () => void) => {
  const unsubscribe = subscribe(listener)
  refresh()
  const visible = () => document.visibilityState === 'visible' && refresh()
  document.addEventListener('visibilitychange', visible)
  return () => {
    document.removeEventListener('visibilitychange', visible)
    unsubscribe()
  }
}
const loading: WeatherState = { status: 'loading' }

/**
 * Jakarta's weather, asked for once `ask` turns true (and again when a tab left open comes back
 * to view with old weather): loading until then, and on the server.
 */
export function useJakartaWeather(ask: boolean): WeatherState {
  return useSyncExternalStore(
    ask ? subscribeAsking : subscribe,
    () => state,
    () => loading,
  )
}

/** What the word shows: the sky it stands in and what it says of it. */
type Shown = { sky: Sky; says: string }

const ago = (at: number) => {
  const minutes = Math.max(1, Math.round((Date.now() - at) / 60_000))
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return hours === 1 ? 'an hour ago' : `${hours} hours ago`
}

/** What the word shows for the weather as known: live, the last known, or the season's usual. */
export function shownFor(weather: WeatherState): Shown | undefined {
  switch (weather.status) {
    case 'loading':
      return undefined
    case 'live':
      return {
        sky: weather.weather.sky,
        says: `${weather.weather.temperature}° and ${weather.weather.label} right now`,
      }
    case 'stale':
      return {
        sky: weather.weather.sky,
        says: `${weather.weather.temperature}° and ${weather.weather.label}, ${ago(weather.weather.at)}`,
      }
    case 'offline':
      return {
        sky: weather.usual.sky,
        says:
          weather.usual.season === 'dry season'
            ? 'The dry season: mostly fair'
            : weather.usual.sky === 'rain'
              ? 'The rainy season: rain most afternoons'
              : 'The rainy season: grey skies',
      }
  }
}
