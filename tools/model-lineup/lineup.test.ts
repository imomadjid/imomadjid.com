import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import type { Effort, Lab } from '#/doohickeys/model-picker/models'

import { addVersion, changeVersion, dropVersion } from './edit.ts'
import { planLab } from './plan.ts'
import type { Offer, Reviewed } from './plan.ts'
import {
  claudeDefaults,
  effortsOf,
  geminiSaid,
  grokSaid,
  nameParts,
  openaiDefault,
} from './sources.ts'

const high: readonly Effort[] = ['High', 'Low']
const lab: Lab = {
  id: 'claude',
  family: 'Claude ',
  versionFirst: false,
  tiers: [
    {
      name: 'Opus',
      versions: [
        { name: '5.5', efforts: high, effort: 'High' },
        { name: '4.10', efforts: [] },
      ],
    },
    { name: 'Haiku', versions: [{ name: '5', efforts: high, effort: 'Low' }] },
  ],
  start: { tier: 'Opus', version: '5.5' },
}
const source = `const claude: Lab = {
  tiers: [
    {
      name: 'Opus',
      versions: [
        { name: '5.5', efforts: high, effort: 'High' },
        { name: '4.10', efforts: [] },
      ],
    },
    { name: 'Haiku', versions: [{ name: '5', efforts: high, effort: 'Low' }] },
  ],
}
`
const opus = { lab: 'claude', tier: 'Opus' } as const
const names = (text: string) => Array.from(text.matchAll(/name: '([\d.]+)'/g), ([, name]) => name)

const nobody = { openai: '', claude: '', gemini: '', grok: '' }
const reviewed: Reviewed = {
  leftOut: { openai: [], claude: ['Claude Opus 3'], gemini: [], grok: [] },
  advised: { ...nobody, claude: 'Claude Opus 5.5' },
}
const listed = (name: string, efforts = high) => ({ name, efforts, deprecated: false })
const current = ['Claude Opus 5.5', 'Claude Opus 4.10', 'Claude Haiku 5'].map((name) =>
  listed(name),
)
const offer = (extra: Partial<Offer> = {}): Offer => ({
  modelsDev: current,
  openRouter: current,
  docs: () => ({}),
  advised: 'Claude Opus 5.5',
  ...extra,
})

void test('each version goes in its place, newest first, in the source’s own words', () => {
  const add = (name: string, tier = 'Opus') =>
    addVersion(source, [lab], { lab: 'claude', tier }, { name, efforts: high, effort: 'High' })
  assert.deepEqual(names(add('5.6')), ['5.6', '5.5', '4.10', '5'])
  assert.deepEqual(names(add('4.11')), ['5.5', '4.11', '4.10', '5'])
  assert.deepEqual(names(add('4.9')), ['5.5', '4.10', '4.9', '5'])
  assert.match(add('5.6'), /\{ name: '5\.6', efforts: high, effort: 'High' \},/)
  // After the last entry on a tier's one line, which has no comma.
  assert.match(add('4', 'Haiku'), /effort: 'Low' \}, \{ name: '4', /)
})

void test('a version is changed or dropped without touching the rest', () => {
  const changed = changeVersion(source, [lab], opus, {
    name: '5.5',
    efforts: ['Low'],
    effort: 'Low',
  })
  assert.match(changed, /\{ name: '5\.5', efforts: \['Low'\], effort: 'Low' \},/)
  assert.deepEqual(names(changed), names(source))
  assert.deepEqual(names(dropVersion(source, opus, '4.10')), ['5.5', '5'])
})

void test('an unchanged lineup plans nothing', () => {
  assert.deepEqual(planLab(lab, offer(), reviewed), { changes: [], problems: [] })
})

void test('a new version takes the docs’ default, or OpenRouter’s marked for checking', () => {
  const modelsDev = [...current, listed('Claude Opus 5.6')]
  const [fromDocs] = planLab(
    lab,
    offer({ modelsDev, docs: (name) => (name === 'Claude Opus 5.6' ? { effort: 'Low' } : {}) }),
    reviewed,
  ).changes
  assert.deepEqual('version' in fromDocs && fromDocs.version, {
    name: '5.6',
    efforts: high,
    effort: 'Low',
  })
  const openRouter = [...current, { ...listed('Claude Opus 5.6'), effort: 'High' } as const]
  const [fromFeed] = planLab(lab, offer({ modelsDev, openRouter }), reviewed).changes
  assert.match(fromFeed.note, /OpenRouter, not the docs/)
  // With neither, it's a problem, not a guess.
  const none = planLab(lab, offer({ modelsDev }), reviewed)
  assert.equal(none.changes.length, 0)
  assert.equal(none.problems.length, 1)
})

void test('a model with no place on the wheels is left out once', () => {
  const modelsDev = [...current, listed('Claude Poem 1'), listed('Claude Opus 3')]
  const { changes } = planLab(lab, offer({ modelsDev }), reviewed)
  assert.deepEqual(
    changes.map((change) => [change.kind, 'name' in change && change.name]),
    [['leave out', 'Claude Poem 1']],
  )
})

void test('a deprecated version is dropped, but not the start or a tier’s last', () => {
  const retire = (gone: string) => {
    const modelsDev = current.map((each) => ({ ...each, deprecated: each.name === gone }))
    return planLab(lab, offer({ modelsDev }), reviewed)
  }
  assert.equal(retire('Claude Opus 4.10').changes[0].kind, 'drop')
  for (const kept of ['Claude Opus 5.5', 'Claude Haiku 5']) {
    assert.equal(retire(kept).changes.length, 0)
    assert.equal(retire(kept).problems.length, 1)
  }
})

void test('a lab starting on another model is brought up, and one that can’t be read fails', () => {
  assert.equal(
    planLab(lab, offer({ advised: 'Claude Haiku 5' }), reviewed).changes[0].kind,
    'advice',
  )
  assert.equal(planLab(lab, offer({ advised: undefined }), reviewed).problems.length, 1)
})

void test('the docs’ pages read as they are written', () => {
  const claude = claudeDefaults(
    'The following models default to `medium`:\n\n* Claude Opus 5.6\n* Claude Haiku 5.5\n\nEvery other [model](https://x) defaults to `high`. Set',
  )
  assert.equal(claude('Claude Opus 5.6'), 'Medium')
  assert.equal(claude('Claude Opus 5'), 'High')
  assert.equal(claudeDefaults('Rewritten.')('Claude Opus 5'), undefined)

  const gemini = geminiSaid('| gemini-3.1-pro-preview | On (high) | low, medium, high |\n')
  assert.deepEqual(gemini.get('gemini-3.1-pro'), {
    effort: 'High',
    efforts: ['High', 'Medium', 'Low'],
  })
  const grok = grokSaid(
    '| `grok-4.3` | `reasoning.effort`: `"none"` / `"low"` (default) / `"medium"` | Controls |\n',
  )
  assert.deepEqual(grok.get('grok-4.3'), { effort: 'Low', efforts: ['Medium', 'Low', 'None'] })
  assert.equal(openaiDefault('supports `low`, `medium` (default), `high`'), 'Medium')
  assert.equal(openaiDefault('supports: none, low, medium (default), high'), 'Medium')
  assert.equal(openaiDefault('choose `low` or `high`'), undefined)
  assert.deepEqual(effortsOf(['low', 'xhigh', 'agentic']), ['Extra high', 'Low'])
})

void test('a name splits into its tier and version as its lab writes them', () => {
  assert.deepEqual(nameParts('claude', 'Claude Opus 5.6'), { tier: 'Opus', version: '5.6' })
  assert.deepEqual(nameParts('openai', 'GPT-6.3 Astra'), { tier: 'Astra', version: '6.3' })
  assert.deepEqual(nameParts('gemini', 'Gemini 3.5 Flash-Lite'), {
    tier: 'Flash-Lite',
    version: '3.5',
  })
  assert.deepEqual(nameParts('grok', 'Grok 4.7'), { tier: 'Grok', version: '4.7' })
  assert.equal(nameParts('gemini', 'Gemini Helium'), undefined)
})
