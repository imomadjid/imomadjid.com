/**
 * The labs' own docs, read for what the picker shows: which models are current, their effort levels
 * and defaults, and which one to start with. A reader finds its table or list by what it's about,
 * not where it is, and answers undefined when it can't, which is never the same as "no models".
 */
import type { Effort, LabId } from '#/doohickeys/model-picker/models'

import { cellSays, levelOf } from './efforts'
import type { Said } from './efforts'
import { columnOf, itemsIn, plain, tablesOf } from './markdown'
import type { Table } from './markdown'
import { families, keyOf, nameOf } from './names'
import type { Name } from './names'

export type Found = Name & Said

/** What a page says of which models there are. */
export type Roster = {
  /** Current, in the page's order. */
  models: readonly Found[]
  /** Said to be deprecated, retired or shut down (`keyOf`). */
  gone: readonly string[]
  /** The tiers it leads with, where a lab lists more than belongs on the wheels. */
  tiers?: readonly string[]
}

const over = /deprecat|retire|shut|sunset|discontinu|legacy|removed/i

/** Whether a date written in a cell ("March 9, 2026") has passed. */
function passed(cell: string, now: number) {
  const date = /^[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(cell) ? Date.parse(`${cell} UTC`) : Number.NaN
  return date < now
}

const unique = (models: readonly Found[]) =>
  models.filter((model, at) => models.findIndex((each) => keyOf(each) === keyOf(model)) === at)

/** The table with the most of `lab`'s models in the column `model` heads. */
function modelTable(lab: LabId, page: string, also: RegExp) {
  let best: { table: Table; column: number; count: number } | undefined
  for (const table of tablesOf(page)) {
    const column = Math.max(0, columnOf(table, /model/i))
    if (columnOf(table, also) < 0) continue
    const count = table.rows.filter((row) => nameOf(lab, row.at(column) ?? '')).length
    if (count > (best?.count ?? 0)) best = { table, column, count }
  }
  return best
}

/** Claude's deprecations page: every model with its state, "Active" for a current one. */
export function claudeRoster(page: string): Roster | undefined {
  const found = modelTable('claude', page, /state|status/i)
  if (!found) return undefined
  const state = columnOf(found.table, /state|status/i)
  const models: Found[] = []
  const gone: string[] = []
  for (const row of found.table.rows) {
    const name = nameOf('claude', row.at(found.column) ?? '')
    const said = row.at(state) ?? ''
    if (!name) continue
    if (over.test(said)) gone.push(keyOf(name))
    else if (/active|current|available/i.test(said)) models.push(name)
  }
  return models.length > 0 ? { models, gone } : undefined
}

/** Claude's defaults: the effort page lists the models at one level and says the rest are at another. */
export function claudeDefaults(page: string): ((name: Name) => Effort | undefined) | undefined {
  const text = page.replace(/[`*](?=\w)|(?<=\w)[`*]/g, '')
  const lead = /models? default to (\w+)\b[^\n]*\n+((?:\s*[-*+•]\s+.+\n)+)/i.exec(text)
  const rest = levelOf(/every other\b.*?\bdefaults? to (\w+)/i.exec(plain(text))?.[1])
  const effort = levelOf(lead?.[1])
  if (!lead || !effort || !rest) return undefined
  const listed = new Set<string>()
  for (const { text: item } of itemsIn(lead[2])) {
    const name = nameOf('claude', plain(item))
    if (name) listed.add(keyOf(name))
  }
  return listed.size > 0 ? (name) => (listed.has(keyOf(name)) ? effort : rest) : undefined
}

/** OpenAI's All models page: links by section, its flagships' tiers being the ones it leads with. */
export function openaiRoster(page: string): Roster | undefined {
  const models: Found[] = []
  const gone: string[] = []
  const tiers = new Set<string>()
  for (const { heading, text } of itemsIn(page)) {
    const label = /\[([^\]]+)\]/.exec(text)?.[1] ?? text.split(/[:–—]/)[0]
    const name = nameOf('openai', plain(label))
    if (!name) continue
    if (over.test(heading)) gone.push(keyOf(name))
    else {
      models.push(name)
      if (/flagship|frontier|latest/i.test(heading) && name.tier !== families.openai)
        tiers.add(name.tier)
    }
  }
  return tiers.size > 0 ? { models: unique(models), gone, tiers: [...tiers] } : undefined
}

/** A table of each model's levels: Gemini's thinking guide, Grok's reasoning guide. */
export function levelsRoster(lab: LabId, page: string): Roster | undefined {
  const found = modelTable(lab, page, /level|reasoning|effort|default/i)
  if (!found) return undefined
  const byDefault = columnOf(found.table, /default/i)
  const models: Found[] = []
  for (const row of found.table.rows) {
    const name = nameOf(lab, row.at(found.column) ?? '')
    if (!name) continue
    const said = row
      .filter((_, at) => at !== found.column && at !== byDefault)
      .map(cellSays)
      .find(({ efforts }) => (efforts?.length ?? 0) > 1)
    const cell = byDefault < 0 ? '' : (row.at(byDefault) ?? '')
    const effort = said?.effort ?? levelOf(/\((.+)\)/.exec(cell)?.[1] ?? cell)
    // A model whose thinking is off unless asked for has no level to rest on.
    if (said?.efforts && effort) models.push({ ...name, efforts: said.efforts, effort })
  }
  return models.length > 0 ? { models: unique(models), gone: [] } : undefined
}

/**
 * The models Google's deprecations page has under "Deprecated", or past their shutdown date. By id:
 * a preview is retired as its model comes out, so `gemini-3.1-flash-lite-preview` there says
 * nothing of `gemini-3.1-flash-lite`, which the page also lists as current.
 */
export function geminiGone(page: string, now: number): readonly string[] | undefined {
  const gone = new Map<string, string>()
  const current = new Set<string>()
  for (const table of tablesOf(page)) {
    const [model, date] = [columnOf(table, /model/i), columnOf(table, /shut|retire/i)]
    if (model < 0 || date < 0) continue
    for (const row of table.rows) {
      const name = nameOf('gemini', row.at(model) ?? '')
      if (!name) continue
      if (over.test(table.heading) || passed(row.at(date) ?? '', now))
        gone.set(row.at(model) ?? '', keyOf(name))
      else current.add(keyOf(name))
    }
  }
  if (current.size === 0) return undefined
  return [...new Set(gone.values())].filter((key) => !current.has(key))
}

const advice = [
  /(?:not sure|unsure|don[’']t know)/i,
  /\bstart with\b/i,
  /\beverything else\b/i,
  /\brecommend/i,
  /\bmodel\s*[=:]\s*["']/,
]

/** The model a page tells you to start with: the first of `models` it names once it says so. */
export function startIn(lab: LabId, page: string, models: readonly Name[]): Name | undefined {
  const words = models.map((name) => ({ name, spelled: spellingsOf(lab, name) }))
  for (const says of advice)
    for (const line of page.split('\n')) {
      const from = says.exec(line)?.index
      if (from === undefined) continue
      const text = line.slice(from).toLowerCase()
      const [first] = words
        .map(({ name, spelled }) => ({
          name,
          at: Math.min(...spelled.map((word) => at(text, word))),
        }))
        .filter((each) => Number.isFinite(each.at))
        .sort((a, b) => a.at - b.at)
      if (first) return first.name
    }
  return undefined
}

/** Where `text` has `word` whole: "gpt-6" isn't in "gpt-6.2" or "gpt-6 sol". */
export function at(text: string, word: string) {
  for (let from = text.indexOf(word); from >= 0; from = text.indexOf(word, from + 1))
    if (
      !/^[\w.-]*\w/.test(text.slice(from + word.length)) ||
      /^\.(?:\s|$)/.test(text.slice(from + word.length))
    )
      return from
  return Infinity
}

/** A model's name as pages write it, lower case: with spaces, and as an id. */
export function spellingsOf(lab: LabId, { tier, version, versionFirst }: Name) {
  const family = families[lab].toLowerCase()
  const parts =
    tier === families[lab] ? [version] : versionFirst ? [version, tier] : [tier, version]
  const words = parts.filter(Boolean).map((part) => part.toLowerCase())
  const id = [family, ...words].join('-')
  return [
    `${family}${lab === 'openai' ? '-' : ' '}${words.join(' ')}`,
    id,
    id.replace(/(\d)\.(\d)/, '$1-$2'),
  ]
}
