import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { describe as group, test } from 'node:test'

import { labs as seed } from '#/doohickeys/model-picker/models'
import type { Lab, LabId, Lineup } from '#/doohickeys/model-picker/models'

import { lineupApi } from './api'
import { cellSays, effortsOf, proseSays } from './efforts'
import { readLineup } from './format'
import { keeper } from './keeper'
import type { Store } from './keeper'
import { fromHtml, tablesOf } from './markdown'
import { nameOf, newestFirst } from './names'
import { claudeDefaults, claudeRoster, levelsRoster } from './readers'
import { checked, likeliest, readByModel } from './repair'
import type { Ai, Row } from './repair'

const fixture = (name: string) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8')

const urls = {
  feed: 'https://openrouter.ai/api/v1/models',
  claude: 'https://platform.claude.com/docs/en/about-claude/model-deprecations.md',
  effort: 'https://platform.claude.com/docs/en/build-with-claude/effort.md',
  overview: 'https://platform.claude.com/docs/en/models/overview.md',
  all: 'https://developers.openai.com/api/docs/models/all.md',
  models: 'https://developers.openai.com/api/docs/models.md',
  thinking: 'https://aistudio.google.com/docs/thinking.md',
  gone: 'https://aistudio.google.com/docs/deprecations.md',
  choosing: 'https://aistudio.google.com/docs/choosing-a-model.md',
  reasoning: 'https://docs.grok.com/developers/model-capabilities/text/reasoning.md',
  grok: 'https://docs.grok.com/developers/models.md',
} as const

/** The labs' sites as they were in December 2026, by address. */
const theWeb = (): Map<string, string> =>
  new Map([
    [urls.feed, fixture('openrouter.json')],
    [urls.claude, fixture('claude-deprecations.md')],
    [urls.effort, fixture('claude-effort.md')],
    [urls.overview, fixture('claude-overview.md')],
    [urls.all, fixture('openai-all.md')],
    [urls.models, fixture('openai-models.md')],
    ['https://developers.openai.com/api/docs/models/gpt-6.1-sol.md', fixture('gpt-6.1-sol.md')],
    ['https://developers.openai.com/api/docs/models/gpt-6.2-sol.md', fixture('gpt-6.2-sol.md')],
    [urls.thinking, fixture('gemini-thinking.md')],
    [urls.gone, fixture('gemini-deprecations.md')],
    [urls.choosing, fixture('gemini-choosing.md')],
    [urls.reasoning, fixture('grok-reasoning.md')],
    [urls.grok, fixture('grok-models.md')],
  ])

const day = 86_400_000

/** A keeper on a pretend web and clock, its alarm rung when it's due. */
function world({ web = theWeb(), ai }: { web?: Map<string, string>; ai?: Ai } = {}) {
  const kept = new Map<string, string>()
  let alarm: number | null = null
  let now = Date.UTC(2026, 11, 22)
  const store: Store = {
    get: async <T>(key: string) => {
      const value = kept.get(key)
      // SAFETY: what the keeper itself put there.
      return value === undefined ? undefined : (JSON.parse(value) as T)
    },
    put: async (key, value) => {
      kept.set(key, JSON.stringify(value))
    },
    getAlarm: async () => alarm,
    setAlarm: async (at) => {
      alarm = at
    },
  }
  const fetched: string[] = []
  const it = keeper(store, {
    fetch: async (url) => {
      fetched.push(url)
      const body = web.get(url)
      return new Response(body ?? 'not found', { status: body === undefined ? 404 : 200 })
    },
    ai,
  })
  return {
    web,
    fetched,
    lose: () => {
      alarm = null
    },
    status: () => it.status(now),
    async pass(ms: number): Promise<Lineup> {
      await it.read(now)
      const until = now + ms
      while (alarm !== null && alarm <= until) {
        now = Math.max(now, alarm)
        alarm = null
        await it.run(now)
      }
      now = until
      return (await it.read(now)).labs
    },
  }
}

const lines = (labs: Lineup, id: LabId) =>
  labs
    .filter((lab) => lab.id === id)
    .flatMap(({ tiers }) =>
      tiers.flatMap(({ name, versions }) =>
        versions.map(
          (version) =>
            `${name} ${version.name}: ${version.efforts.join('/')} (${version.effort ?? 'none'})`,
        ),
      ),
    )
const has = (labs: Lineup, id: LabId, start: string) =>
  lines(labs, id).some((line) => line.startsWith(`${start}:`))
const startOf = (labs: Lineup, id: LabId) => {
  const start = labs.find((lab) => lab.id === id)?.start
  return `${start?.tier} ${start?.version}`.trim()
}
const edit = (web: Map<string, string>, url: string, change: (page: string) => string) => {
  const before = web.get(url) ?? ''
  const after = change(before)
  assert.notEqual(after, before, 'the edit changes the page')
  web.set(url, after)
}

void group('model names', () => {
  void test('ids and names read alike', () => {
    for (const [lab, raw, tier, version] of [
      ['claude', 'claude-opus-5-6', 'Opus', '5.6'],
      ['claude', 'Claude Opus 5.6', 'Opus', '5.6'],
      ['claude', 'claude-haiku-4-5-20251001', 'Haiku', '4.5'],
      ['claude', 'anthropic/claude-fable-5', 'Fable', '5'],
      ['openai', 'GPT-6.3 Astra', 'Astra', '6.3'],
      ['gemini', 'gemini-3.1-pro-preview', 'Pro', '3.1'],
      ['gemini', 'Google: Gemini 3.5 Flash Lite', 'Flash-Lite', '3.5'],
      ['gemini', 'gemini-helium', 'Helium', ''],
      ['grok', 'grok-4.7', 'Grok', '4.7'],
    ] as const) {
      const name = nameOf(lab, raw)
      assert.deepEqual([name?.tier, name?.version], [tier, version], raw)
    }
  })

  void test('variants and other models read as nothing', () => {
    for (const [lab, raw] of [
      ['grok', 'grok-4.20-multi-agent'],
      ['gemini', 'gemini-3.1-flash-lite-image'],
      ['gemini', 'gemini-nano-banana-3'],
      ['openai', 'GPT-Image-2.6 Sunburst'],
      ['openai', 'gpt-latest'],
      ['claude', 'gpt-6-sol'],
      ['claude', 'grok-4.7 (< 200k prompt tokens)'],
    ] as const)
      assert.equal(nameOf(lab, raw), undefined, raw)
  })

  void test('versions go by number, not as decimals', () => {
    assert.deepEqual(['4.7', '', '4.20', '5'].sort(newestFirst), ['5', '4.20', '4.7', ''])
  })
})

void group('effort levels', () => {
  void test('a cell reads however it lists them', () => {
    const all = { efforts: ['Extra high', 'High', 'Low'], effort: 'High' }
    assert.deepEqual(cellSays('reasoning.effort: low / high (default) / xhigh'), all)
    assert.deepEqual(cellSays('Extra high, high (default) and low'), all)
  })

  void test('a level nobody has used before goes where the list has it', () => {
    assert.deepEqual(effortsOf(['low', 'medium', 'high', 'ultra', 'max']), [
      'Max',
      'Ultra',
      'High',
      'Medium',
      'Low',
    ])
    assert.deepEqual(effortsOf(['controls', 'high']), ['High'])
  })

  void test('prose that says what a model refuses says nothing of what it takes', () => {
    assert.deepEqual(proseSays(fixture('gpt-6.2-sol.md')), {})
    assert.deepEqual(proseSays(fixture('gpt-6.1-sol.md')), {
      efforts: ['Max', 'Extra high', 'High', 'Medium', 'Low'],
      effort: 'Medium',
    })
  })
})

void group('pages written another way', () => {
  const want = JSON.stringify(levelsRoster('gemini', fixture('gemini-thinking.md')))

  void test('columns moved and renamed, formatting changed', () => {
    const page = fixture('gemini-thinking.md').replace(
      /^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm,
      (_, model: string, by: string, levels: string) =>
        model === 'Model'
          ? '| Thinking levels available | Model name | Default level |'
          : `| ${levels.replaceAll('xhigh', '**Extra High**')} | [\`${model}\`](/docs/x) | ${by} |`,
    )
    assert.equal(JSON.stringify(levelsRoster('gemini', page)), want)
  })

  void test('as HTML', () => {
    const levels = tablesOf(fixture('gemini-thinking.md')).find(({ head }) => head[0] === 'Model')
    const rows = levels?.rows ?? []
    const html = `<!doctype html><html><head><title>x</title></head><body><h2>Levels</h2><table><tr><th>Model</th><th>Default Thinking</th><th>Levels Supported</th></tr>${rows
      .map((row) => `<tr>${row.map((cell) => `<td><code>${cell}</code></td>`).join('')}</tr>`)
      .join('\n')}</table></body></html>`
    assert.equal(JSON.stringify(levelsRoster('gemini', fromHtml(html))), want)
  })

  void test('a page with nothing in it is unreadable, not empty', () => {
    for (const page of ['', '# Moved\n\nSee the new page.', '<!doctype html><html></html>']) {
      assert.equal(claudeRoster(fromHtml(page)), undefined)
      assert.equal(claudeDefaults(fromHtml(page)), undefined)
      assert.equal(levelsRoster('grok', fromHtml(page)), undefined)
    }
  })
})

void group('round after round', () => {
  void test('the labs’ pages as they are give the built-in lineup', async () => {
    const labs = await world().pass(day)
    for (const { id } of seed) {
      assert.deepEqual(lines(labs, id), lines(seed, id))
      assert.equal(startOf(labs, id), startOf(seed, id))
    }
    assert.ok(readLineup({ labs }))
  })

  void test('it goes on for a year, and picks up again if its alarm is lost', async () => {
    const it = world()
    await it.pass(365 * day)
    const count = it.fetched.filter((url) => url === urls.claude).length
    assert.ok(count >= 700 && count <= 740, String(count))
    it.lose()
    await it.pass(day)
    assert.ok(it.fetched.filter((url) => url === urls.claude).length > count)
  })

  void test('a new model, a new tier and a new start come in by themselves', async () => {
    const it = world()
    await it.pass(day)
    edit(it.web, urls.claude, (page) =>
      page.replace(
        '| claude-opus-5-6 |',
        '| claude-opus-6 | Active | N/A | x |\n| claude-saga-6 | Active | N/A | x |\n| claude-opus-5-6 |',
      ),
    )
    edit(it.web, urls.feed, (page) => {
      const model = (id: string) =>
        `{"id":"${id}","architecture":{"output_modalities":["text"]},"reasoning":{"supported_efforts":["max","high","low"],"default_effort":"low"}}`
      return page.replace(
        '{"data": [',
        `{"data": [${model('anthropic/claude-opus-6')},${model('anthropic/claude-saga-6')},`,
      )
    })
    edit(it.web, urls.overview, (page) => page.replace('[Claude Opus 5.6]', '[Claude Opus 6]'))
    const labs = await it.pass(day)
    const claude = lines(labs, 'claude')
    // Levels from the feed; the default from the docs, which the feed has wrong.
    assert.ok(claude.includes('Opus 6: Max/High/Low (High)'), claude.join('\n'))
    assert.ok(claude.includes('Saga 6: Max/High/Low (High)'))
    assert.equal(startOf(labs, 'claude'), 'Opus 6')
  })

  void test('a new model no feed has yet goes by its tier’s newest after two days', async () => {
    const it = world()
    edit(it.web, urls.claude, (page) =>
      page.replace(
        '| claude-opus-5-6 |',
        '| claude-opus-6 | Active | N/A | x |\n| claude-opus-5-6 |',
      ),
    )
    assert.ok(!has(await it.pass(day), 'claude', 'Opus 6'))
    assert.ok(has(await it.pass(2 * day), 'claude', 'Opus 6'))
  })

  void test('a deprecated model goes at once, one missing only after a day', async () => {
    const it = world()
    await it.pass(day)
    edit(it.web, urls.claude, (page) =>
      page
        .replace('| claude-opus-4-6 | Active |', '| claude-opus-4-6 | Deprecated |')
        .replace(/\| claude-opus-4-7 .*\n/, ''),
    )
    let labs = await it.pass(day / 2 + 60_000)
    assert.ok(!has(labs, 'claude', 'Opus 4.6'))
    assert.ok(has(labs, 'claude', 'Opus 4.7'))
    labs = await it.pass(2 * day)
    assert.ok(!has(labs, 'claude', 'Opus 4.7'))
  })

  void test('a name with no version gives way once its tier has versions', async () => {
    const it = world()
    await it.pass(day)
    edit(it.web, urls.thinking, (page) =>
      page.replace(
        '| gemini-helium |',
        '| gemini-helium-5 | On (high) | low, high |\n| gemini-helium |',
      ),
    )
    const labs = await it.pass(3 * day)
    assert.ok(has(labs, 'gemini', 'Helium 5'))
    assert.ok(!has(labs, 'gemini', 'Helium '))
    assert.equal(startOf(labs, 'gemini'), 'Helium 5')
  })
})

void group('trouble', () => {
  void test('every docs page down for a month changes nothing but new versions', async () => {
    const it = world()
    const before = await it.pass(day)
    for (const url of it.web.keys()) if (url !== urls.feed) it.web.delete(url)
    let labs = await it.pass(30 * day)
    // OpenRouter still sells Opus 4.5, Gemini 3.7 Flash and others that are retired.
    for (const { id } of seed) assert.deepEqual(lines(labs, id), lines(before, id))
    edit(it.web, urls.feed, (page) =>
      page.replaceAll('"anthropic/claude-opus-5.6"', '"anthropic/claude-opus-7"'),
    )
    labs = await it.pass(3 * day)
    assert.ok(has(labs, 'claude', 'Opus 7'))
    assert.ok(has(labs, 'claude', 'Opus 5.6'))
  })

  void test('one lab’s trouble leaves the others alone', async () => {
    const it = world()
    await it.pass(day)
    it.web.set(urls.claude, '<!doctype html><html><body>Down for maintenance</body></html>')
    edit(it.web, urls.reasoning, (page) =>
      page.replace(
        '| `grok-4.7` |',
        '| `grok-5` | `reasoning.effort`: `"low"` / `"high"` (default) | x |\n| `grok-4.7` |',
      ),
    )
    const labs = await it.pass(day)
    assert.ok(has(labs, 'grok', 'Grok 5'))
    assert.deepEqual(lines(labs, 'claude'), lines(seed, 'claude'))
  })

  void test('a page that loses half its models is doubted for a week, then believed', async () => {
    const it = world()
    await it.pass(day)
    // Grok clears out its old models as a new one comes, and OpenRouter goes on selling them.
    edit(it.web, urls.reasoning, (page) =>
      page.replace(/\| `grok-4\.[356]` .*\n/g, '').replace('`grok-4.7` | `', '`grok-5` | `'),
    )
    let labs = await it.pass(3 * day)
    assert.ok(has(labs, 'grok', 'Grok 5') && has(labs, 'grok', 'Grok 4.3'))
    labs = await it.pass(6 * day)
    assert.deepEqual(
      lines(labs, 'grok').map((line) => line.split(':')[0]),
      ['Grok 5'],
    )
  })

  void test('a changed default needs OpenRouter to agree, or a week', async () => {
    const it = world()
    await it.pass(day)
    const opus5 = async (ms: number) =>
      lines(await it.pass(ms), 'claude').find((line) => line.startsWith('Opus 5:'))
    edit(it.web, urls.effort, (page) =>
      page.replace('* Claude Opus 5.5\n', '* Claude Opus 5.5\n* Claude Opus 5\n'),
    )
    assert.match((await opus5(3 * day)) ?? '', /\(High\)/)
    assert.match((await opus5(6 * day)) ?? '', /\(Medium\)/)
  })

  void test('a page that has moved is found in its site’s index', async () => {
    const it = world()
    await it.pass(day)
    const page = it.web.get(urls.thinking) ?? ''
    it.web.delete(urls.thinking)
    const there = 'https://aistudio.google.com/docs/models/thinking.md'
    it.web.set(
      there,
      page.replace(
        '| gemini-helium |',
        '| gemini-6-xenon | On (high) | low, high |\n| gemini-helium |',
      ),
    )
    it.web.set(
      'https://aistudio.google.com/llms.txt',
      `- [Live](https://aistudio.google.com/docs/live-api/thinking.md)\n- [Thinking](${there})`,
    )
    assert.ok(has(await it.pass(2 * day), 'gemini', 'Xenon 6'))
    assert.equal((await it.status()).pages['gemini roster'].state, 'moved')
  })

  void test('indexes are searched by path', () => {
    const [first] = likeliest(
      '[a](https://x.com/docs/en/agents/overview.md) [b](https://x.com/docs/en/about/models/overview.md) [c](https://x.com/docs/en/pricing.md)',
      'https://x.com/docs/en/models/overview.md',
    )
    assert.equal(first, 'https://x.com/docs/en/about/models/overview.md')
  })
})

void group('a language model’s reading', () => {
  const page = `Grok 5 supports the reasoning effort levels low, medium and high, with high as the default.\n\nGrok 4.7 rejects requests that set the effort to none or low.\n\nGrok 4.3 is deprecated.`
  const row = (model: string, levels: string[], byDefault: string, quote: string): Row => ({
    model,
    state: 'current',
    levels,
    default: byDefault,
    quote,
  })
  const [first, second, third] = page.split('\n\n')

  void test('counts only where its quote bears it out', () => {
    const roster = checked('grok', page, [
      row('Grok 5', ['low', 'medium', 'high'], 'high', first),
      // Says the opposite of what it's quoted for.
      row('Grok 4.7', ['none', 'low'], 'low', second),
      // Not in the page, not named by its quote.
      row('Grok 6', ['low', 'high'], 'high', 'Grok 6 supports low and high'),
      row('Grok 4.9', ['low', 'high'], 'high', first),
      { ...row('Grok 4.3', [], '', third), state: 'deprecated' },
    ])
    assert.deepEqual(roster, {
      models: [
        {
          tier: 'Grok',
          version: '5',
          versionFirst: undefined,
          efforts: ['High', 'Medium', 'Low'],
          effort: 'High',
        },
        {
          tier: 'Grok',
          version: '4.7',
          versionFirst: undefined,
          efforts: undefined,
          effort: undefined,
        },
      ],
      gone: ['Grok 4.3'],
    })
  })

  void test('is asked once per page, and believed only where OpenRouter agrees', async () => {
    let calls = 0
    const ai: Ai = {
      run: async () => {
        calls += 1
        const rows = [
          row('Grok 5', ['low', 'medium', 'high'], 'high', first),
          row('Grok 8', ['low', 'high'], 'high', 'Grok 8 supports low and high.'),
        ]
        return { response: JSON.stringify({ rows }) }
      },
    }
    const it = world({ ai })
    await it.pass(day)
    it.web.set(urls.reasoning, `${page}\n\nGrok 8 supports low and high.`)
    assert.ok(!has(await it.pass(day), 'grok', 'Grok 5'))
    edit(it.web, urls.feed, (feed) => feed.replaceAll('"x-ai/grok-4.7"', '"x-ai/grok-5"'))
    const labs = await it.pass(5 * day)
    assert.ok(has(labs, 'grok', 'Grok 5'))
    assert.ok(!has(labs, 'grok', 'Grok 8'))
    assert.ok(has(labs, 'grok', 'Grok 4.7'))
    assert.equal(calls, 1)
    assert.equal((await it.status()).pages['grok roster'].state, 'repaired')
  })

  void test('may wrap its answer in talk or write a row badly, and the second is asked if the first fails', async () => {
    const rows = [row('Grok 5', ['low', 'medium', 'high'], 'high', first)]
    let calls = 0
    const ai: Ai = {
      run: async () => {
        calls += 1
        if (calls === 1) throw new Error('retired')
        const broken = '{"model":"Grok 8","quote":"says "so" itself"}'
        const content = `Here it is:\n{"rows":[${broken},${JSON.stringify(rows[0])}]}`
        return { choices: [{ message: { content } }] }
      },
    }
    const { roster, tried } = await readByModel(ai, 'grok', page)
    assert.deepEqual(
      roster?.models.map(({ version }) => version),
      ['5'],
    )
    assert.equal(tried.length, 2)
  })

  // Both models did this with Anthropic's page, and OpenRouter still sells Opus 4.1.
  void test('can’t bring back a retired model by calling it current', async () => {
    const quote = 'claude-opus-4-1-20250805 | Retired | June 5, 2026 | August 5, 2026'
    const kept = 'claude-opus-4-8 | Active | N/A'
    const roster = checked('claude', fixture('claude-deprecations.md'), [
      row('claude-opus-4-1-20250805', [], '', quote),
      row('claude-opus-4-1-20250805', [], '', 'claude-opus-4-1-20250805'),
      row('claude-opus-4-8', [], '', kept),
    ])
    assert.deepEqual(
      roster?.models.map(({ version }) => version),
      ['4.8'],
    )

    // Nor where the page doesn't say it's retired.
    const older = 'Claude Opus 4.1 is one of our models.'
    const newer = 'Claude Opus 5.7 is one of our models.'
    const it = world({
      ai: {
        run: async () => ({
          response: { rows: [row('Opus 4.1', [], '', older), row('Opus 5.7', [], '', newer)] },
        }),
      },
    })
    await it.pass(day)
    it.web.set(urls.claude, `${older}\n\n${newer}`)
    edit(it.web, urls.feed, (feed) => feed.replaceAll('claude-opus-5.6', 'claude-opus-5.7'))
    const labs = await it.pass(20 * day)
    assert.ok(has(labs, 'claude', 'Opus 5.7'))
    assert.ok(has(labs, 'claude', 'Opus 4.8'))
    assert.ok(!has(labs, 'claude', 'Opus 4.1'))
  })

  void test('is asked four times a day at most when nothing comes of it', async () => {
    let calls = 0
    const it = world({
      ai: {
        run: async () => {
          calls += 1
          throw new Error('retired')
        },
      },
    })
    for (const url of [urls.claude, urls.all, urls.thinking, urls.reasoning])
      it.web.set(url, `nothing readable at ${url}`)
    await it.pass(10 * day)
    // Two models tried per reading.
    assert.ok(calls > 0 && calls <= 4 * 2 * 11, String(calls))
  })
})

void group('what a page is sent', () => {
  void test('anything out of shape is refused whole', () => {
    const labs = structuredClone(seed)
    assert.ok(readLineup({ labs }))
    assert.equal(readLineup(null), undefined)
    assert.equal(readLineup({ labs: labs.slice(1) }), undefined)
    const claude = (tiers: Lab['tiers']) =>
      readLineup({ labs: seed.map((lab) => (lab.id === 'claude' ? { ...lab, tiers } : lab)) })
    const { tiers } = seed[1]
    const [first, ...rest] = tiers
    assert.ok(claude(tiers))
    assert.equal(claude([]), undefined)
    assert.equal(claude([{ ...first, name: '<b>Fable</b>' }, ...rest]), undefined)
    assert.equal(claude([{ ...first, versions: [] }, ...rest]), undefined)
    assert.equal(claude([...tiers, first]), undefined)
    const odd = [{ name: '5', efforts: ['Low'], effort: 'High' }]
    assert.equal(claude([{ ...first, versions: odd }, ...rest]), undefined)
    // Without the model it says to start with.
    assert.equal(claude(tiers.filter(({ name }) => name !== 'Opus')), undefined)
  })

  void test('the API answers from its cache, and says so when it can’t', async () => {
    const held = new Map<string, Response>()
    let reads = 0
    const means = {
      cache: {
        match: async (key: RequestInfo | URL) => held.get(new Request(key).url)?.clone(),
        put: async (key: RequestInfo | URL, answer: Response) => {
          held.set(new Request(key).url, answer)
        },
      },
      waitUntil: () => {},
    }
    const it = world()
    await it.pass(day)
    const stub = {
      read: async () => {
        reads += 1
        return { labs: seed, checkedAt: 0, changedAt: 0 }
      },
      status: it.status,
      rehearse: async () => [],
    }
    const url = 'https://example.com/api/model-picker/lineup'
    for (let time = 0; time < 2; time += 1) {
      const answer = await lineupApi(new Request(url), stub, means)
      assert.ok(readLineup(await answer.json()))
    }
    assert.equal(reads, 1)
    held.clear()
    const down = { ...stub, read: () => Promise.reject(new Error('down')) }
    assert.equal((await lineupApi(new Request(url), down, means)).status, 503)
    assert.equal((await lineupApi(new Request(`${url}/status`), stub, means)).status, 200)
    assert.equal((await lineupApi(new Request(url, { method: 'POST' }), stub, means)).status, 405)
  })
})
