import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { describe as group, test } from 'node:test'

import { cardApi, cardKeeper, cardPath } from './card'
import type { Browser } from './card'

const jpeg = (last: number, bytes = 20_000) => {
  const picture = new Uint8Array(bytes)
  picture.set([0xff, 0xd8, last])
  return picture
}

function world(quickAction: Browser['quickAction']) {
  const kept = new Map<string, unknown>()
  const store = {
    // SAFETY: what the card's keeper itself put there.
    get: async <T>(key: string) => kept.get(key) as T | undefined,
    put: async <T>(key: string, value: T) => {
      kept.set(key, value)
    },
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
    await card.shoot('Claude Opus 6, effort Medium', 1)
    assert.equal(asked[0], '[data-og] [data-model="Claude Opus 6, effort Medium"]')
    assert.equal((await card.picture())?.[2], 1)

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
      await card.shoot('Claude Opus 7, effort Medium', 2)
      assert.equal((await card.picture())?.[2], 1)
      assert.equal((await card.record())?.shows, 'Claude Opus 6, effort Medium')
    }
  })

  void test('is the built-in one until there is another, or when it can’t be had', async () => {
    const builtIn = async () => new Response('built in')
    const serve = (picture: () => Promise<Uint8Array | undefined>) => cardApi({ picture }, builtIn)
    assert.equal(await (await serve(async () => undefined)).text(), 'built in')
    assert.equal(await (await serve(() => Promise.reject(new Error('down')))).text(), 'built in')
    const taken = await serve(async () => jpeg(1))
    assert.equal(taken.headers.get('Content-Type'), 'image/jpeg')
    assert.equal((await taken.arrayBuffer()).byteLength, 20_000)
  })

  void test('reaches the Worker, ahead of the static file', () => {
    assert.ok(readFileSync('wrangler.jsonc', 'utf8').includes(`"${cardPath}"`))
  })
})
