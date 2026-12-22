/**
 * Model names as the labs write them, read by a grammar rather than from a list: a lab's family
 * word, at most one version and at most one tier word, in either order ("GPT-6.3 Astra",
 * `claude-opus-5-6`, "Gemini Helium", "Grok 4.7"). Anything with more in it is a variant (Multi-Agent,
 * Fast, Image) and reads as nothing, so a new model or tier needs no change here.
 */
import type { LabId } from '#/doohickeys/model-picker/models'

export type Name = {
  tier: string
  /** Empty for a model with no version in its name ("Gemini Helium"). */
  version: string
  /** Whether the version comes before the tier; undefined with only one of them. */
  versionFirst?: boolean
}

export const families = {
  openai: 'GPT',
  claude: 'Claude',
  gemini: 'Gemini',
  grok: 'Grok',
} as const satisfies Record<LabId, string>

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** An id or a name down to its words: no maker in front, no date or "preview" after. */
const wordsOf = (raw: string) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/^[^/:]+(?:\/|:\s+)/, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-preview(?:-[\d-]+)?$/, '')
    .replace(/-(?:\d{8}|\d{4}-\d{2}-\d{2})$/, '')
    .split('-')

/** A model's tier and version, or undefined for a variant or something that isn't a model. */
export function nameOf(lab: LabId, raw: string): Name | undefined {
  const [family, ...words] = wordsOf(raw)
  if (family !== families[lab].toLowerCase()) return undefined
  let version = ''
  let tier = ''
  let versionFirst: boolean | undefined
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at]
    if (/^\d{1,2}(?:\.\d{1,2})?$/.test(word)) {
      if (version) return undefined
      // Ids write 5.6 as `5-6`.
      const point = words.at(at + 1)
      const split = !word.includes('.') && point !== undefined && /^\d{1,2}$/.test(point)
      version = split ? `${word}.${point}` : word
      if (split) at += 1
      versionFirst = tier ? false : undefined
    } else if (/^[a-z]{2,12}$/.test(word)) {
      if (tier || word === 'latest') return undefined
      // "Flash-Lite", "Flash Lite": one tier.
      const lite = words.at(at + 1) === 'lite'
      tier = lite ? `${capital(word)}-Lite` : capital(word)
      if (lite) at += 1
      versionFirst = version ? true : undefined
    } else return undefined
  }
  if (!version && !tier) return undefined
  // A lab with no tiers: its name stands as the one tier.
  return { tier: tier || families[lab], version, versionFirst }
}

export const keyOf = ({ tier, version }: Name) => `${tier} ${version}`.trim()

/** Newest first, number by number, so 4.20 is after 4.7; no version last. */
export function newestFirst(first: string, second: string) {
  const [a, b] = [first, second].map((version) => version.split('.').map(Number))
  if (!first || !second) return Number(!first) - Number(!second)
  return b[0] - a[0] || (b.at(1) ?? 0) - (a.at(1) ?? 0)
}
