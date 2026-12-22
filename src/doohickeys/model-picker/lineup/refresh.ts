/**
 * One lab's round: its docs fetched, repaired if they need it, and read, and what they say settled
 * against what's shown. Everything it touches is passed in, so the tests replay whole weeks of it.
 */
import type { LabId } from '#/doohickeys/model-picker/models'

import { proseSays } from './efforts'
import type { Said } from './efforts'
import type { Listed } from './feed'
import { isLab } from './format'
import { fromHtml } from './markdown'
import { families, keyOf } from './names'
import type { Name } from './names'
import {
  claudeDefaults,
  claudeRoster,
  geminiGone,
  levelsRoster,
  openaiRoster,
  spellingsOf,
  startIn,
} from './readers'
import type { Roster } from './readers'
import { likeliest, readByModel } from './repair'
import type { Ai } from './repair'
import { settle } from './settle'
import type { LabRecord } from './settle'

const day = 86_400_000

/** Where each lab keeps what the picker needs, and the index of its pages. */
export const homes = {
  openai: {
    index: 'https://developers.openai.com/api/docs/llms.txt',
    roster: 'https://developers.openai.com/api/docs/models/all.md',
    start: 'https://developers.openai.com/api/docs/models.md',
  },
  claude: {
    index: 'https://platform.claude.com/llms.txt',
    roster: 'https://platform.claude.com/docs/en/about-claude/model-deprecations.md',
    defaults: 'https://platform.claude.com/docs/en/build-with-claude/effort.md',
    start: 'https://platform.claude.com/docs/en/models/overview.md',
  },
  gemini: {
    index: 'https://aistudio.google.com/llms.txt',
    roster: 'https://aistudio.google.com/docs/thinking.md',
    gone: 'https://aistudio.google.com/docs/deprecations.md',
    start: 'https://aistudio.google.com/docs/choosing-a-model.md',
  },
  grok: {
    index: 'https://docs.grok.com/llms.txt',
    roster: 'https://docs.grok.com/developers/model-capabilities/text/reasoning.md',
    start: 'https://docs.grok.com/developers/models.md',
  },
} as const

/** What's remembered of a page: where it moved to, how it last went, and a model's reading of it. */
export type PageRecord = {
  url?: string
  /** `read`, `moved` (found elsewhere), `repaired` (read by a model), or what went wrong. */
  state: string
  at: number
  /** When its site's index was last searched for it. */
  sought?: number
  /** A model's reading, by the hash of the page it read; none if it could make nothing of it. */
  model?: { hash: string; at: number; roster?: Roster; tried: readonly string[] }
}
export type Pages = Record<string, PageRecord>

export type Means = {
  fetch: (url: string, init: RequestInit) => Promise<Response>
  now: number
  ai?: Ai
  /** Counts a call to a language model against the day's limit; false once it's spent. */
  mayAsk: () => boolean
}

const longest = 3_000_000

async function hashOf(text: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(bytes).slice(0, 12), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

export async function load(url: string, { fetch }: Pick<Means, 'fetch'>) {
  const response = await fetch(url, {
    headers: {
      Accept: 'text/markdown, text/plain;q=0.9, application/json;q=0.9, text/html;q=0.5',
      'User-Agent': 'Mozilla/5.0 (compatible; model-lineup/1.0)',
    },
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`answered ${response.status}`)
  const text = await response.text()
  if (text.length > longest) throw new Error('too long')
  return text
}

type Reader<Read> = (page: string) => Read | undefined

/** Reads the pages of one lab, keeping `pages` up to date with how each went. */
function pageReader(lab: LabId, pages: Pages, means: Means) {
  const { now } = means
  const tryPage = async <Read>(url: string, read: Reader<Read>) => {
    try {
      const page = fromHtml(await load(url, means))
      return { page, value: read(page), why: 'unreadable' }
    } catch (error) {
      return { why: error instanceof Error ? error.message : 'unreachable' }
    }
  }
  return async <Read>(name: string, home: string, read: Reader<Read>) => {
    const key = `${lab} ${name}`
    const before = pages[key]
    const { url: moved } = before ?? {}
    const found = moved ? await tryPage(moved, read) : undefined
    const first = found?.value ? found : await tryPage(home, read)
    if (first.value) {
      const url = first === found ? moved : undefined
      pages[key] = { url, state: url ? 'moved' : 'read', at: now }
      return { value: first.value }
    }
    // Moved, perhaps: its site's index is searched, once a day at most.
    let { sought = 0 } = before ?? {}
    if (now - sought >= day) {
      sought = now
      const index = await load(homes[lab].index, means).catch(() => '')
      for (const url of likeliest(index, home)) {
        const there = await tryPage(url, read)
        if (!there.value) continue
        pages[key] = { url, state: 'moved', at: now }
        return { value: there.value }
      }
    }
    pages[key] = { ...before, state: first.why, at: now, sought }
    return { page: first.page }
  }
}

/** A roster page, with a language model's reading of it where its reader fails. */
async function rosterOf(
  lab: LabId,
  read: Reader<Roster>,
  pages: Pages,
  means: Means,
): Promise<{ roster?: Roster; repaired?: boolean }> {
  const { value, page } = await pageReader(lab, pages, means)('roster', homes[lab].roster, read)
  if (value) return { roster: value }
  if (!page || !means.ai) return {}
  const record = pages[`${lab} roster`]
  const hash = await hashOf(page)
  // Once per page as it stands; one it could make nothing of is tried again the next day.
  const known = record.model?.hash === hash ? record.model : undefined
  if (!known?.roster && !(known && means.now - known.at < day)) {
    if (!means.mayAsk()) return {}
    record.model = { hash, at: means.now, ...(await readByModel(means.ai, lab, page)) }
  }
  const roster = record.model?.roster
  if (!roster) return {}
  record.state = 'repaired'
  return { roster, repaired: true }
}

/** Each lab's own way of saying what its models' levels and defaults are, and what's gone. */
async function docsOf(lab: LabId, record: LabRecord, pages: Pages, means: Means) {
  const page = pageReader(lab, pages, means)
  if (lab === 'openai') {
    const { roster, repaired } = await rosterOf(lab, openaiRoster, pages, means)
    // Each model has a page of its own, which gives its levels.
    const tiers = new Set([...(roster?.tiers ?? []), ...record.lab.tiers.map(({ name }) => name)])
    const names = (roster?.models ?? []).filter(({ tier }) => tiers.has(tier)).slice(0, 24)
    const said = new Map<string, Said>()
    await Promise.all(
      names.map(async (name) => {
        const [, id] = spellingsOf(lab, name)
        const text = await load(
          `https://developers.openai.com/api/docs/models/${id}.md`,
          means,
        ).catch(() => undefined)
        if (text) said.set(keyOf(name), proseSays(text))
      }),
    )
    return { roster, repaired, said: (name: Name) => said.get(keyOf(name)) }
  }
  if (lab === 'claude') {
    const { roster, repaired } = await rosterOf(lab, claudeRoster, pages, means)
    const { value: defaults } = await page('defaults', homes.claude.defaults, claudeDefaults)
    return { roster, repaired, said: (name: Name) => defaults && { effort: defaults(name) } }
  }
  const read = (text: string) => levelsRoster(lab, text)
  const { roster, repaired } = await rosterOf(lab, read, pages, means)
  const of = (name: Name) => roster?.models.find((each) => keyOf(each) === keyOf(name))
  if (lab === 'grok' || !roster) return { roster, repaired, said: of }
  // Google's thinking guide goes on listing models it has shut down; its deprecations page says so.
  const { value: gone = [] } = await page('gone', homes.gemini.gone, (text) =>
    geminiGone(text, means.now),
  )
  const over = new Set(gone)
  const models = roster.models.filter((name) => !over.has(keyOf(name)))
  return { roster: { ...roster, models, gone: [...roster.gone, ...gone] }, repaired, said: of }
}

/** Runs one lab's round. `pages` is changed in place. */
export async function refreshLab(
  record: LabRecord,
  feed: readonly Listed[] | undefined,
  pages: Pages,
  means: Means,
): Promise<LabRecord> {
  const { id } = record.lab
  const { roster, repaired, said } = await docsOf(id, record, pages, means)
  const models: readonly Name[] =
    roster?.models ??
    record.lab.tiers.flatMap(({ name, versions }) =>
      versions.map((version) => ({
        tier: name,
        version: version.name,
        versionFirst: name === families[id] ? undefined : record.lab.versionFirst,
      })),
    )
  const { value: start } = await pageReader(id, pages, means)('start', homes[id].start, (text) =>
    startIn(id, text, models),
  )
  const next = settle(record, { roster, repaired, said, start, feed }, means.now)
  // Nothing unfit is ever published, whatever let it through.
  return isLab(next.lab) ? next : { ...next, lab: record.lab, changedAt: record.changedAt }
}
