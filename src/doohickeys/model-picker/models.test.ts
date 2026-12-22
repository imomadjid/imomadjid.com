import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import {
  describe,
  effortOf,
  firstPick,
  itemsOf,
  labs,
  named,
  pickNamed,
  startOf,
  turn,
  versionOf,
} from '#/doohickeys/model-picker/models'
import type { Pick } from '#/doohickeys/model-picker/models'

const lab = (id: string) => labs.findIndex((each) => each.id === id)
const claude = lab('claude')
const tier = (pick: Pick, name: string) =>
  labs[pick.lab].tiers.findIndex((each) => each.name === name)

void test('the model picker starts on Claude Opus 5.6 at its default, Medium', () => {
  assert.equal(describe(firstPick), 'Claude Opus 5.6, effort Medium')
})

void test('each lab starts on the model it advertises', () => {
  assert.equal(describe(startOf(lab('openai'))), 'GPT-6.3 Astra, effort Medium')
  assert.equal(describe(startOf(lab('gemini'))), 'Gemini 4 Hydrogen, effort High')
  assert.equal(describe(startOf(lab('grok'))), 'Grok 4.7, effort High')
})

void test('every version’s default is one of its levels', () => {
  for (const each of labs)
    for (const { versions } of each.tiers)
      for (const version of versions)
        if (version.effort === undefined) assert.equal(version.efforts.length, 0)
        else assert.ok(version.efforts.includes(version.effort))
})

void test('a new tier jumps to its newest version and keeps the effort it has', () => {
  const high = turn(firstPick, 'effort', itemsOf(firstPick).effort.indexOf('High'))
  const sonnet = turn(high, 'tier', tier(high, 'Sonnet'))
  // The newest, whichever it is: the daily check (tools/model-lineup) adds versions on top.
  assert.equal(sonnet.version, 0)
  assert.equal(describe(sonnet), `Claude Sonnet ${versionOf(sonnet).name}, effort High`)
})

void test('a model without the effort takes its default', () => {
  const extraHigh = turn(firstPick, 'effort', itemsOf(firstPick).effort.indexOf('Extra high'))
  const opus46 = turn(extraHigh, 'version', itemsOf(extraHigh).version.indexOf('4.6'))
  assert.equal(describe(opus46), 'Claude Opus 4.6, effort High')
})

void test('a model with no effort setting has none, and the next takes its default', () => {
  const haiku = turn(firstPick, 'tier', tier(firstPick, 'Haiku'))
  const haiku45 = turn(haiku, 'version', itemsOf(haiku).version.indexOf('4.5'))
  assert.equal(haiku45.effort, -1)
  assert.equal(effortOf(haiku45), undefined)
  assert.equal(itemsOf(haiku45).effort.length, 0)
  const haiku55 = turn(haiku45, 'version', itemsOf(haiku).version.indexOf('5.5'))
  assert.equal(describe(haiku55), 'Claude Haiku 5.5, effort Medium')
})

void test('a lab comes back to where it was left, or else to its start', () => {
  const sonnet = turn(firstPick, 'tier', tier(firstPick, 'Sonnet'))
  const openai = turn(sonnet, 'lab', lab('openai'))
  assert.equal(describe(openai), 'GPT-6.3 Astra, effort Medium')
  assert.deepEqual(turn(openai, 'lab', claude, new Map([[claude, sonnet]])), sonnet)
})

void test('the same row again changes nothing', () => {
  assert.deepEqual(turn(firstPick, 'tier', firstPick.tier), firstPick)
  assert.equal(turn(firstPick, 'lab', claude), firstPick)
})

void test('a pick kept by its names comes back as itself', () => {
  for (const [index, each] of labs.entries()) {
    const pick = startOf(index)
    assert.deepEqual(pickNamed(named(pick)), pick, each.id)
  }
  const haiku = turn(firstPick, 'tier', tier(firstPick, 'Haiku'))
  const haiku45 = turn(haiku, 'version', itemsOf(haiku).version.indexOf('4.5'))
  assert.deepEqual(pickNamed(named(haiku45)), haiku45)
})

void test('a kept pick whose model has left the lists is none, and an effort it lost its default', () => {
  assert.equal(pickNamed({ lab: 'claude', tier: 'Opus', version: '1' }), undefined)
  assert.equal(pickNamed({ lab: 'claude', tier: 'Poem', version: '5' }), undefined)
  assert.equal(pickNamed({}), undefined)
  const opus = pickNamed({ lab: 'claude', tier: 'Opus', version: '5.6', effort: 'None' })
  assert.deepEqual(opus, firstPick)
})
