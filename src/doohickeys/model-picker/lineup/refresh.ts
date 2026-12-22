/**
 * One lab's round: its docs fetched, from elsewhere if need be, and read, and what they say settled
 * against what's shown. Everything it touches is passed in, so the tests replay whole weeks of it.
 */
import type { LabId } from '#/doohickeys/model-picker/models'

import { proseSays } from './efforts'
import type { Said } from './efforts'
import { isLab } from './format'
import { fromHtml } from './markdown'
import { keyOf } from './names'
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
import type { Found } from './readers'
import { modelsOf, settle } from './settle'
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

/** What's remembered of a page: where it moved to, and how it last went. */
export type PageRecord = {
  url?: string
  /** `read`, `moved` (found elsewhere), or what went wrong. */
  state: string
  at: number
  /** When its site's index was last searched for it. */
  sought?: number
}
export type Pages = Record<string, PageRecord>

export type Means = {
  fetch: (url: string, init: RequestInit) => Promise<Response>
  now: number
}

const longest = 3_000_000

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

const segments = (url: string) =>
  new URL(url).pathname
    .replace(/\.md$/, '')
    .split('/')
    .filter((part) => part && !['docs', 'en', 'api'].includes(part))

/** The pages in an index likeliest to be where `url` went, best first. */
export function likeliest(index: string, url: string, most = 3) {
  const [last = '', ...rest] = segments(url).reverse()
  const lastWords = new Set(last.split('-'))
  const words = new Set([last, ...rest].flatMap((part) => part.split('-')))
  const scored = new Map<string, number>()
  for (const [found] of index.matchAll(/https:\/\/[^\s)<>"'\]]+/g)) {
    const [end = '', ...before] = segments(found).reverse()
    if (found === url || !end) continue
    const shared = [end, ...before]
      .flatMap((part) => part.split('-'))
      .filter((each) => words.has(each))
    if (!end.split('-').some((each) => lastWords.has(each))) continue
    const score = (end === last ? 4 : 0) + new Set(shared).size - before.length / 10
    scored.set(found, score)
  }
  return [...scored]
    .sort(([, a], [, b]) => b - a)
    .slice(0, most)
    .map(([found]) => found)
}

/**
 * A page as Jina Reader (jina.ai/reader) has it, for a site that won't answer the Worker or drops its
 * Markdown. It's given the page itself: it runs the Markdown one's lines together.
 */
const throughJina = (url: string) => `https://r.jina.ai/${url.replace(/\.md$/, '')}`

/** Reads the pages of one lab, keeping `pages` up to date with how each went. */
function pageReader(lab: LabId, pages: Pages, means: Means) {
  const { now } = means
  return async <Read>(name: string, home: string, read: Reader<Read>) => {
    const key = `${lab} ${name}`
    const { url: moved, sought = 0 } = pages[key] ?? {}
    const why: string[] = []
    const firstOf = async (urls: readonly string[]) => {
      for (const url of urls)
        try {
          const value = read(fromHtml(await load(url, means)))
          if (value) return { url, value }
          why.push('unreadable')
        } catch (error) {
          why.push(error instanceof Error ? error.message : 'unreachable')
        }
      return undefined
    }
    // Its own address first, so a page that comes back is read again.
    let found = await firstOf([home, throughJina(home), ...(moved ? [moved] : [])])
    // Moved, perhaps: its site's index is searched, once a day at most.
    const seek = !found && now - sought >= day
    if (seek) {
      const index = await load(homes[lab].index, means).catch(() => '')
      found = await firstOf(likeliest(index, home))
    }
    const url = found && found.url !== home ? found.url : moved
    const state = found ? (found.url === home ? 'read' : 'moved') : why[0]
    pages[key] = { url, state, at: now, sought: seek ? now : sought }
    return found?.value
  }
}

/** Each lab's own way of saying what its models' levels and defaults are, and what's gone. */
async function docsOf(lab: LabId, record: LabRecord, pages: Pages, means: Means) {
  const page = pageReader(lab, pages, means)
  if (lab === 'openai') {
    const roster = await page('roster', homes.openai.roster, openaiRoster)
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
    return { roster, said: (name: Name) => said.get(keyOf(name)) }
  }
  if (lab === 'claude') {
    const roster = await page('roster', homes.claude.roster, claudeRoster)
    const defaults = await page('defaults', homes.claude.defaults, claudeDefaults)
    return { roster, said: (name: Name) => defaults && { effort: defaults(name) } }
  }
  const roster = await page('roster', homes[lab].roster, (text) => levelsRoster(lab, text))
  const of = (name: Name) => roster?.models.find((each) => keyOf(each) === keyOf(name))
  if (lab === 'grok' || !roster) return { roster, said: of }
  // Google's thinking guide goes on listing models it has shut down; its deprecations page says so.
  const gone = (await page('gone', homes.gemini.gone, (text) => geminiGone(text, means.now))) ?? []
  const over = new Set(gone)
  const models = roster.models.filter((name) => !over.has(keyOf(name)))
  return { roster: { ...roster, models, gone: [...roster.gone, ...gone] }, said: of }
}

/** Runs one lab's round. `pages` is changed in place. */
export async function refreshLab(
  record: LabRecord,
  feed: readonly Found[] | undefined,
  pages: Pages,
  means: Means,
): Promise<LabRecord> {
  const { id } = record.lab
  const { roster, said } = await docsOf(id, record, pages, means)
  const models: readonly Name[] =
    roster?.models ??
    modelsOf(record.lab).map((name) => ({ ...name, versionFirst: record.lab.versionFirst }))
  const start = await pageReader(id, pages, means)('start', homes[id].start, (text) =>
    startIn(id, text, models),
  )
  const next = settle(record, { roster, said, start, feed }, means.now)
  // Nothing unfit is ever published, whatever let it through.
  return isLab(next.lab) ? next : { ...next, lab: record.lab, changedAt: record.changedAt }
}
