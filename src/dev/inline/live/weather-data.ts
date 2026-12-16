import { useEffect, useSyncExternalStore } from 'react'

import { JAKARTA } from './shared'

// Jakarta's weather now, from Open-Meteo (keyless, CORS-open, CC BY 4.0). One request for the
// page, kept in localStorage: fresh for a quarter of an hour, which is how often the data steps,
// and kept for six hours after as the last known sky, for when Open-Meteo is rate-limited or
// unreachable. With nothing kept at all, the season's usual sky stands in, and says so. Day and
// night are not told apart: each sky has one scene.

/** What the sky is doing, as the concept draws it. */
export const skies = [
  'clear',
  'partly cloudy',
  'overcast',
  'haze',
  'drizzle',
  'rain',
  'heavy rain',
  'storm',
] as const
export type Sky = (typeof skies)[number]

export type JakartaWeather = {
  sky: Sky
  /** The WMO code's own words, lower case: `light rain`. */
  label: string
  /** °C, rounded. */
  temperature: number
}

export type WeatherState =
  | { status: 'loading' }
  | { status: 'live'; weather: JakartaWeather }
  /** The request failed, and the last answer, from `at` (ms), stands in. */
  | { status: 'stale'; weather: JakartaWeather; at: number }
  /** The request failed with nothing kept: the season's usual sky stands in. */
  | { status: 'offline'; guess: Sky; season: string }

// WMO weather codes, as Open-Meteo reports them. Snow can't fall on Jakarta; it reads as overcast.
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

const ENDPOINT = `https://api.open-meteo.com/v1/forecast?latitude=${JAKARTA.lat}&longitude=${JAKARTA.lon}&current=temperature_2m,weather_code&timezone=Asia%2FJakarta`
const STORE = 'inline-lab:jakarta-weather'
const FRESH = 15 * 60_000
/** How long the last answer stands in when Open-Meteo can't be reached. */
const KEPT = 6 * 3_600_000
/** How soon after a failure to ask again. */
const RETRY = 2 * 60_000
const TIMEOUT = 4000

/** The part of Open-Meteo's forecast answer the concept asks for. */
type OpenMeteoAnswer = {
  current?: {
    temperature_2m?: number
    weather_code?: number
  }
}
type Kept = { at: number; body: OpenMeteoAnswer }

/** Open-Meteo's answer as the concept reads it, or undefined if it holds no current weather. */
function readWeather(body: OpenMeteoAnswer): JakartaWeather | undefined {
  const temperature = body.current?.temperature_2m
  const code = body.current?.weather_code
  if (!Number.isFinite(temperature) || temperature === undefined || code === undefined) return
  const [sky, label] = codes.get(code) ?? ['overcast', 'overcast']
  return { sky, label, temperature: Math.round(temperature) }
}

let state: WeatherState = { status: 'loading' }
let fetchedAt = 0
let failedAt = 0
let request: Promise<void> | undefined
const listeners = new Set<() => void>()
const set = (next: WeatherState) => {
  state = next
  for (const listener of listeners) listener()
}

/** The last answer kept, if it is under `within` ms old. */
function kept(within: number): { weather: JakartaWeather; at: number } | undefined {
  try {
    // SAFETY: only `refresh` below writes this key, always as a Kept; null without one.
    const stored = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Kept | null
    if (!stored || !(Date.now() - stored.at <= within)) return
    const weather = readWeather(stored.body)
    return weather && { weather, at: stored.at }
  } catch {
    return undefined
  }
}

/** A stand-in sky, and the season it stands for. */
export type UsualSky = { sky: Sky; season: string }

/**
 * Jakarta's usual sky for the time of year and day, for when nothing better is known: the wet
 * season (November to April) clouds over by midday and rains through the afternoon; the dry
 * season is mostly fair, with scattered cloud.
 */
export function usualSky(now = new Date()): UsualSky {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    month: 'numeric',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value)
  const wet = month >= 11 || month <= 4
  if (!wet) return { sky: 'partly cloudy', season: 'dry season' }
  return { sky: hour >= 13 && hour < 20 ? 'rain' : 'overcast', season: 'rainy season' }
}

/** Asks once at a time, not again while what it has is fresh, nor too soon after failing. */
function refresh() {
  if (request || (state.status === 'live' && Date.now() - fetchedAt < FRESH)) return
  if (state.status !== 'loading' && Date.now() - failedAt < RETRY) return
  const fresh = kept(FRESH)
  if (fresh) {
    fetchedAt = fresh.at
    set({ status: 'live', weather: fresh.weather })
    return
  }
  request = fetch(ENDPOINT, { signal: AbortSignal.timeout(TIMEOUT) })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`)
      // SAFETY: Open-Meteo's documented forecast answer; readWeather checks the fields it uses.
      const body = (await response.json()) as OpenMeteoAnswer
      const weather = readWeather(body)
      if (!weather) throw new Error('Open-Meteo sent no current weather')
      fetchedAt = Date.now()
      try {
        const stored: Kept = { at: fetchedAt, body }
        localStorage.setItem(STORE, JSON.stringify(stored))
      } catch {
        // Storage refused: it just asks again next time.
      }
      set({ status: 'live', weather })
    })
    .catch(() => {
      // Rate-limited or unreachable: the last known sky if it is recent, else the season's.
      failedAt = Date.now()
      const last = kept(KEPT)
      if (last) set({ status: 'stale', ...last })
      else set({ status: 'offline', ...seasonal() })
    })
    .finally(() => {
      request = undefined
    })
}

const seasonal = () => {
  const { sky, season } = usualSky()
  return { guess: sky, season }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const loading: WeatherState = { status: 'loading' }

/** Jakarta's weather now: loading, live, or the last known or usual sky when it can't be had. */
export function useJakartaWeather(): WeatherState {
  useEffect(() => {
    refresh()
    // A tab left open asks again when it comes back to view with stale weather.
    const visible = () => !document.hidden && refresh()
    document.addEventListener('visibilitychange', visible)
    return () => document.removeEventListener('visibilitychange', visible)
  }, [])
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => loading,
  )
}
