import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { usualSky } from './jakarta-weather'
import type { WeatherAnswer } from './jakarta-weather'
import { weatherApi } from './weather-api'

/** The Worker's Cache API, holding answers in memory. */
function memoryCache() {
  const held = new Map<string, string>()
  return {
    match: async (key: RequestInfo | URL) => {
      const body = held.get(new Request(key).url)
      return body === undefined ? undefined : new Response(body)
    },
    put: async (key: RequestInfo | URL, response: Response) => {
      held.set(new Request(key).url, await response.text())
    },
  }
}

/** What Open-Meteo answers in a test: its current weather, an error body, or no answer at all. */
type Reply =
  | { current: { temperature_2m: number; weather_code: number } }
  | { error: boolean; reason: string }
  | Error

/** Open-Meteo, answering `reply` and counting how often it was asked. */
function openMeteo(reply: Reply) {
  const counter = { asked: 0 }
  const fetch = async () => {
    counter.asked += 1
    if (reply instanceof Error) throw reply
    return Response.json(reply, { status: 'error' in reply ? 429 : 200 })
  }
  return { fetch, counter }
}

const request = (method = 'GET') => new Request('https://imomadjid.com/api/weather', { method })
const minutes = (count: number) => count * 60_000
// SAFETY: a 200 from weatherApi is a WeatherAnswer.
const read = async (response: Response) => (await response.json()) as WeatherAnswer

/** Answers one request, waiting for what it stores. */
async function answer(cache: ReturnType<typeof memoryCache>, reply: Reply, now: number) {
  const stored: Promise<unknown>[] = []
  const { fetch, counter } = openMeteo(reply)
  const response = await weatherApi(request(), {
    cache,
    waitUntil: (work) => stored.push(work),
    fetch,
    now,
  })
  await Promise.all(stored)
  return { response, asked: counter.asked }
}

const thunder = { current: { temperature_2m: 27.4, weather_code: 95 } }

void describe('/api/weather', () => {
  void test('reads Open-Meteo’s current weather into a sky, and keeps it ten minutes', async () => {
    const cache = memoryCache()
    const first = await answer(cache, thunder, 1000)
    assert.deepEqual(await read(first.response), {
      sky: 'storm',
      label: 'a thunderstorm',
      temperature: 27,
      at: 1000,
    })
    assert.equal(first.response.headers.get('Cache-Control'), 'public, max-age=600')
    const second = await answer(cache, thunder, 1000 + minutes(4))
    assert.equal(second.asked, 0)
    assert.equal((await read(second.response)).at, 1000)
    assert.equal(second.response.headers.get('Cache-Control'), 'public, max-age=360')
    const third = await answer(cache, thunder, 1000 + minutes(11))
    assert.equal(third.asked, 1)
  })

  void test('reads a code it doesn’t know as overcast', async () => {
    const reply = { current: { temperature_2m: 30, weather_code: 71 } }
    const { response } = await answer(memoryCache(), reply, 0)
    assert.equal((await read(response)).sky, 'overcast')
  })

  void test('stands in with the last answer when Open-Meteo can’t be reached', async () => {
    const cache = memoryCache()
    await answer(cache, { current: { temperature_2m: 29, weather_code: 61 } }, 0)
    const { response } = await answer(cache, new Error('unreachable'), minutes(30))
    const last = await read(response)
    assert.equal(last.sky, 'rain')
    assert.equal(last.at, 0)
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=60')
  })

  void test('answers 503 with nothing known', async () => {
    const reply = { error: true, reason: 'Daily API request limit exceeded.' }
    const { response } = await answer(memoryCache(), reply, 0)
    assert.equal(response.status, 503)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
  })

  void test('takes GET only', async () => {
    const response = await weatherApi(request('POST'), {
      cache: memoryCache(),
      waitUntil: () => {},
    })
    assert.equal(response.status, 405)
  })
})

// Jakarta is seven hours ahead of UTC.
void describe('usualSky', () => {
  void test('the rainy season rains through the afternoon and is grey otherwise', () => {
    assert.deepEqual(usualSky(new Date('2026-01-10T08:00:00Z')), {
      sky: 'rain',
      season: 'rainy season',
    })
    assert.equal(usualSky(new Date('2026-01-10T01:00:00Z')).sky, 'overcast')
  })

  void test('the dry season is mostly fair', () => {
    assert.deepEqual(usualSky(new Date('2026-08-10T08:00:00Z')), {
      sky: 'partly cloudy',
      season: 'dry season',
    })
  })
})
