/** Effort levels as the labs and the feeds write them, and as the wheel shows them. */
import type { Effort } from '#/doohickeys/model-picker/models'

/** The levels known, most first, by what each is written as once spaces and hyphens are gone. */
const known = [
  ['max', 'Max'],
  ['xhigh', 'Extra high'],
  ['high', 'High'],
  ['medium', 'Medium'],
  ['low', 'Low'],
  ['minimal', 'Minimal'],
  ['none', 'None'],
] as const satisfies readonly (readonly [string, Effort])[]
const names = new Map<string, Effort>(known)

const joined = (text: string) => text.replace(/\b(?:extra|x)[\s_-]?high\b/gi, 'xhigh')

/** A level's name on the wheel. */
export const effortOf = (word: string | null | undefined): Effort | undefined =>
  word ? names.get(joined(word).trim().toLowerCase()) : undefined

/**
 * A list of levels, most first. A word nobody has used before is taken as a new level, under its own
 * name, where it's listed among levels that are known, and goes where the list has it.
 */
export function effortsOf(words: readonly string[]): readonly Effort[] {
  const levels = words.map((word) => joined(word).trim().toLowerCase())
  const listed = new Set(levels)
  const old = known.filter(([word]) => listed.has(word)).map(([, name]) => name)
  const fresh = levels.filter((word) => !names.has(word) && /^[a-z]{2,10}$/.test(word))
  if (fresh.length === 0 || old.length < 2) return old
  const place = (word: string) => known.findIndex(([each]) => each === word)
  const [first, second] = levels.filter((word) => names.has(word))
  const mostFirst = place(first) < place(second) ? levels : [...levels].reverse()
  return [...new Set(mostFirst)].map(
    (word) => names.get(word) ?? `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
  )
}

export type Said = { efforts?: readonly Effort[]; effort?: Effort }

/**
 * What a table's cell says: its levels, listed with commas or slashes ("low, medium", `low / high
 * (default)`), and which is the default, where it's marked.
 */
export function cellSays(cell: string): Said {
  const list = joined(cell.replace(/^[^:]*:\s*/, ''))
  const parts = list
    .split(/[,/;]|\band\b|\bor\b/)
    .map((part) => part.trim())
    .filter(Boolean)
  const efforts = effortsOf(parts.map((part) => part.replace(/\s*\(.*\)\s*$/, '')))
  const marked = parts.find((part) => /\(default\)/i.test(part))
  return {
    efforts: efforts.length > 0 ? efforts : undefined,
    effort: effortOf(marked?.replace(/\s*\(.*$/, '')),
  }
}

const refuses =
  /\b(?:reject|not|n[’']t|without|unsupported|except|only)\b|\bun(?:available|supported)\b/i

/**
 * What a page's prose says of one model's levels: only a sentence that says it takes at least two of
 * them, never one that says what it refuses ("rejects requests that set reasoning effort to none").
 */
export function proseSays(page: string): Said {
  const sentences = joined(page.replace(/[`*]/g, '').replace(/\]\([^)]*\)/g, ']'))
    .split(/\n\s*\n|(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s+/g, ' '))
  for (const sentence of sentences) {
    if (!/\b(?:supports?|choose|accepts?|set|levels?)\b/i.test(sentence)) continue
    if (!/effort|thinking|reasoning/i.test(sentence) || refuses.test(sentence)) continue
    const words = Array.from(sentence.matchAll(/\b[a-z]+\b/gi), ([word]) => word.toLowerCase())
    const efforts = effortsOf(words.filter((word) => names.has(word)))
    if (efforts.length < 2) continue
    return { efforts, effort: effortOf(/\b(\w+) \(default\)/i.exec(sentence)?.[1]) }
  }
  return {}
}
