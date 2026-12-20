import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { addTo, emptyTally, mostPerBatch, readBatch, tallyApi } from './tally'
import type { Tally, TallyStub } from './tally'

void describe('readBatch', () => {
  void test('reads whole, non-negative clicks, missing wheels as none', () => {
    assert.deepEqual(readBatch({ lab: 2, model: 5 }), { lab: 2, model: 5, effort: 0 })
    assert.deepEqual(readBatch({ lab: 1.9, model: -4, effort: 3 }), { lab: 1, model: 0, effort: 3 })
  })

  void test('caps a batch', () => {
    assert.equal(readBatch({ effort: 1e9 })?.effort, mostPerBatch)
  })

  void test('refuses what is not a batch', () => {
    assert.equal(readBatch(null), null)
    assert.equal(readBatch({ lab: Number.NaN }), null)
  })
})

void test('addTo adds to the counts, or to none', () => {
  assert.deepEqual(addTo(undefined, { lab: 1, model: 2, effort: 3 }), {
    lab: 1,
    model: 2,
    effort: 3,
  })
  assert.deepEqual(addTo({ lab: 1, model: 1, effort: 1 }, { lab: 1, model: 0, effort: 2 }), {
    lab: 2,
    model: 1,
    effort: 3,
  })
})

void describe('tallyApi', () => {
  const store = () => {
    let tally: Tally | undefined
    const stub: TallyStub = {
      read: async () => tally,
      add: async (batch) => (tally = addTo(tally, batch)),
    }
    return stub
  }
  const url = 'https://imomadjid.com/api/picker-tally'
  const post = (body: string) => new Request(url, { method: 'POST', body })

  void test('reads nothing as zero, then what was added', async () => {
    const stub = store()
    assert.deepEqual(await (await tallyApi(new Request(url), stub)).json(), emptyTally)
    const posted = await tallyApi(post('{"model":4}'), stub)
    assert.deepEqual(await posted.json(), { lab: 0, model: 4, effort: 0 })
    assert.equal(posted.headers.get('Cache-Control'), 'no-store')
    assert.deepEqual(await (await tallyApi(new Request(url), stub)).json(), {
      lab: 0,
      model: 4,
      effort: 0,
    })
  })

  void test('refuses a bad body or method', async () => {
    const stub = store()
    assert.equal((await tallyApi(post('{'), stub)).status, 400)
    assert.equal((await tallyApi(post('{"lab":"x"}'), stub)).status, 400)
    assert.equal((await tallyApi(post('null'), stub)).status, 400)
    assert.equal((await tallyApi(new Request(url, { method: 'PUT' }), stub)).status, 405)
  })
})
