import { useEffect, useSyncExternalStore } from 'react'

import { JAKARTA } from './shared'

// Jakarta's weather now, from Open-Meteo (keyless, CORS-open, CC BY 4.0). One request for the
// page, kept in sessionStorage for a quarter of an hour, which is how often the data steps.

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
  day: boolean
  /** The WMO code's own words, lower case: `light rain`. */
  label: string
  /** °C, rounded. */
  temperature: number
  feelsLike: number
}

export type WeatherState =
  | { status: 'loading' }
  | { status: 'live'; weather: JakartaWeather }
  /** The request failed: nothing live to claim. */
  | { status: 'offline' }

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

const ENDPOINT = `https://api.open-meteo.com/v1/forecast?latitude=${JAKARTA.lat}&longitude=${JAKARTA.lon}&current=temperature_2m,apparent_temperature,is_day,weather_code&timezone=Asia%2FJakarta`
const STORE = 'inline-lab:jakarta-weather'
const FRESH = 15 * 60_000
const TIMEOUT = 4000

/** The part of Open-Meteo's forecast answer the concept asks for. */
export type OpenMeteoAnswer = {
  current?: {
    temperature_2m?: number
    apparent_temperature?: number
    /** 1 by day, 0 by night. */
    is_day?: number
    weather_code?: number
  }
}
type Kept = { at: number; body: OpenMeteoAnswer }

/** Open-Meteo's answer as the concept reads it, or undefined if it holds no current weather. */
export function readWeather(body: OpenMeteoAnswer): JakartaWeather | undefined {
  const temperature = body.current?.temperature_2m
  const code = body.current?.weather_code
  if (!Number.isFinite(temperature) || temperature === undefined || code === undefined) return
  const [sky, label] = codes.get(code) ?? ['overcast', 'overcast']
  return {
    sky,
    label,
    day: body.current?.is_day === 1,
    temperature: Math.round(temperature),
    feelsLike: Math.round(body.current?.apparent_temperature ?? temperature),
  }
}

let state: WeatherState = { status: 'loading' }
let fetchedAt = 0
let request: Promise<void> | undefined
const listeners = new Set<() => void>()
const set = (next: WeatherState) => {
  state = next
  for (const listener of listeners) listener()
}

function cached(): JakartaWeather | undefined {
  try {
    // SAFETY: only `refresh` below writes this key, always as a Kept; null without one.
    const kept = JSON.parse(sessionStorage.getItem(STORE) ?? 'null') as Kept | null
    if (!kept || !(Date.now() - kept.at <= FRESH)) return
    const weather = readWeather(kept.body)
    if (weather) fetchedAt = kept.at
    return weather
  } catch {
    return undefined
  }
}

/** Asks once at a time, and not again while what it has is fresh. */
function refresh() {
  if (request || (state.status === 'live' && Date.now() - fetchedAt < FRESH)) return
  const kept = cached()
  if (kept) {
    set({ status: 'live', weather: kept })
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
        const kept: Kept = { at: fetchedAt, body }
        sessionStorage.setItem(STORE, JSON.stringify(kept))
      } catch {
        // Private browsing: it just asks again next time.
      }
      set({ status: 'live', weather })
    })
    .catch(() => {
      // Stale weather is worse than none: fall back to what the clock alone can say.
      set({ status: 'offline' })
    })
    .finally(() => {
      request = undefined
    })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const loading: WeatherState = { status: 'loading' }

/** Jakarta's weather now: loading, live, or offline when Open-Meteo can't be reached. */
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
