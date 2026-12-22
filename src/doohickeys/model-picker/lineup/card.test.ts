import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { describe as group, test } from 'node:test'

import { cardApi, cardKeeper, cardPath } from './card'
import type { Browser } from './card'
import type { Store } from './keeper'

const hour = 60 * 60_000
const jpeg = (last: number, bytes = 20_000) => {
  const picture = new Uint8Array(bytes)
  picture.set([0xff, 0xd8, last])
  return picture
}

function world(quickAction: Browser['quickAction']) {
  const kept = new Map<string, unknown>()
  const store: Store = {
    // SAFETY: what the card's keeper itself put there.
    get: async <T>(key: string) => kept.get(key) as T | undefined,
    put: async (key, value) => {
      kept.set(key, value)
    },
    getAlarm: async () => null,
    setAlarm: async () => {},
  }
  return cardKeeper(store, { browser: { quickAction }, site: 'https://x.com/' })
}

void group('the social card', () => {
  void test('is kept only when it was taken, and a failure leaves the last one', async () => {
    let answer = () => new Response(jpeg(1))
    const asked: string[] = []
    const card = world(async (_, { waitForSelector }) => {
      asked.push(waitForSelector.selector)
      return answer()
    })
    assert.ok(await card.due('Claude Opus 6, effort Medium', 10 * hour))
    await card.shoot('Claude Opus 6, effort Medium', 10 * hour)
    assert.equal(asked[0], '[data-og] [data-model="Claude Opus 6, effort Medium"]')
    assert.equal((await card.picture())?.[2], 1)
    assert.ok(!(await card.due('Claude Opus 6, effort Medium', 20 * hour)))

    for (const bad of [
      () => new Response('timed out waiting for selector', { status: 422 }),
      () => new Response('<html>'.repeat(4000)),
      // Blank.
      () => new Response(jpeg(2, 5258)),
      () => {
        throw new Error('no browser')
      },
    ]) {
      answer = bad
      await card.shoot('Claude Opus 7, effort Medium', 20 * hour)
      assert.equal((await card.picture())?.[2], 1)
      assert.equal((await card.record())?.shows, 'Claude Opus 6, effort Medium')
    }
    // Tried again on a later visit, but not on every one.
    assert.ok(!(await card.due('Claude Opus 7, effort Medium', 20.5 * hour)))
    assert.ok(await card.due('Claude Opus 7, effort Medium', 21 * hour))
  })

  void test('is the built-in one until there is another, or when it can’t be had', async () => {
    const request = new Request(`https://x.com${cardPath}`)
    const means = { builtIn: async () => new Response('built in'), waitUntil: () => {} }
    const shootIfDue = async () => {}
    const none = await cardApi(request, { shootIfDue, picture: async () => undefined }, means)
    assert.equal(await none.text(), 'built in')
    const picture = async () => {
      throw new Error('down')
    }
    assert.equal(await (await cardApi(request, { shootIfDue, picture }, means)).text(), 'built in')
    const taken = await cardApi(request, { shootIfDue, picture: async () => jpeg(1) }, means)
    assert.equal(taken.headers.get('Content-Type'), 'image/jpeg')
    assert.equal((await taken.arrayBuffer()).byteLength, 20_000)
  })

  void test('reaches the Worker, ahead of the static file', () => {
    assert.ok(readFileSync('wrangler.jsonc', 'utf8').includes(`"${cardPath}"`))
  })
})
