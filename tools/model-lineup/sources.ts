/**
 * What the labs offer now, read from public sources that need no key: which models there are, from
 * models.dev and OpenRouter, and their effort levels and defaults, from the labs' own docs, which
 * are served as Markdown. The docs win wherever they say, since the feeds get some wrong (in
 * December 2026 OpenRouter had Opus 5.5 at High, and models.dev gave Grok 4.5 Extra high).
 */
import type { Effort, LabId } from '#/doohickeys/model-picker/models'

export type Name = { tier: string; version: string }

/** What a lab's docs say of one model; whatever they leave out is missing. */
export type Said = { efforts?: readonly Effort[]; effort?: Effort }

/** A model as the feeds list it. */
export type Listed = Said & {
  /** Its name without its lab's: "Opus 5.6", "4 Neon". */
  name: string
  deprecated: boolean
}

const levels = [
  ['max', 'Max'],
  ['xhigh', 'Extra high'],
  ['high', 'High'],
  ['medium', 'Medium'],
  ['low', 'Low'],
  ['minimal', 'Minimal'],
  ['none', 'None'],
] as const satisfies readonly (readonly [string, Effort])[]
const byName = new Map<string, Effort>(levels)

/** The levels among `words`, most at the top; words that aren't levels are passed over. */
export function effortsOf(words: readonly string[]): readonly Effort[] {
  const found = new Set(words.map((word) => byName.get(word.toLowerCase())))
  return levels.map(([, effort]) => effort).filter((effort) => found.has(effort))
}
const effortOf = (word: string | null | undefined): Effort | undefined =>
  word ? byName.get(word.toLowerCase()) : undefined

/** Each lab's id in the feeds. */
export const feedIds = {
  openai: { modelsDev: 'openai', openRouter: 'openai' },
  claude: { modelsDev: 'anthropic', openRouter: 'anthropic' },
  gemini: { modelsDev: 'google', openRouter: 'google' },
  grok: { modelsDev: 'xai', openRouter: 'x-ai' },
} as const satisfies Record<LabId, { modelsDev: string; openRouter: string }>

/** How a lab names a model that goes on the wheels: a version, and a tier in all but Grok's. */
const namings = {
  openai: /^GPT-(?<version>\d+(?:\.\d+)?) (?<tier>[A-Z][a-z]+)$/,
  claude: /^Claude (?<tier>[A-Z][a-z]+) (?<version>\d+(?:\.\d+)?)$/,
  gemini: /^Gemini (?<version>\d+(?:\.\d+)?) (?<tier>[A-Z][a-z]+(?:-Lite)?)$/,
  grok: /^(?<tier>Grok) (?<version>\d+(?:\.\d+)?)$/,
} satisfies Record<LabId, RegExp>

/** A model's tier and version, or none if its name has no such parts ("Gemini Helium"). */
export function nameParts(lab: LabId, name: string): Name | undefined {
  const parts = namings[lab].exec(name)?.groups
  return parts && { tier: parts.tier, version: parts.version }
}

/** What the feeds list beside a lab's models that never goes on the wheels: aliases and variants. */
const asides = {
  openai: /^gpt-oss| (?:Pro|Healthcare|Cyber|Mini|Nano)$|-Codex/i,
  claude: /\(latest\)$/i,
  gemini: /^Gemma| Latest$/i,
  grok: /\(|Multi-Agent$/i,
} satisfies Record<LabId, RegExp>
export const isAside = (lab: LabId, name: string) => asides[lab].test(name)

/** A name as both feeds would write it: no lab in front, no "(batch)" or "Preview" after. */
export const plainName = (name: string) =>
  name
    .replace(/^[^:]+: /, '')
    .replace(/ Preview\b.*$/, '')
    .replace('Flash Lite', 'Flash-Lite')
    .trim()

type ModelsDev = Record<
  string,
  {
    models: Record<
      string,
      {
        name: string
        status?: string
        reasoning?: boolean
        modalities?: { output?: readonly string[] }
        reasoning_options?: readonly { type: string; values?: readonly (string | null)[] }[]
      }
    >
  }
>

/** models.dev's text models that reason, for one lab. It has levels, but no defaults. */
export function fromModelsDev(feed: ModelsDev, lab: LabId): Listed[] {
  return Object.values(feed[feedIds[lab].modelsDev]?.models ?? {})
    .filter(({ reasoning, modalities }) => reasoning && modalities?.output?.join() === 'text')
    .map(({ name, status, reasoning_options: options }) => ({
      name: plainName(name),
      deprecated: status === 'deprecated',
      efforts: effortsOf(
        (options?.find(({ type }) => type === 'effort')?.values ?? []).map((value) => value ?? ''),
      ),
    }))
}

type OpenRouter = {
  data: readonly {
    id: string
    name: string
    architecture?: { output_modalities?: readonly string[] }
    reasoning?: {
      supported_efforts?: readonly string[] | null
      default_effort?: string | null
    } | null
  }[]
}

/** OpenRouter's text models that reason, for one lab. */
export function fromOpenRouter(feed: OpenRouter, lab: LabId): Listed[] {
  return feed.data
    .filter(
      ({ id, architecture, reasoning }) =>
        id.startsWith(`${feedIds[lab].openRouter}/`) &&
        !id.includes(':') &&
        reasoning &&
        architecture?.output_modalities?.join() === 'text',
    )
    .map(({ name, reasoning }) => ({
      name: plainName(name),
      deprecated: false,
      // Its "none" is thinking switched off, which only some labs count as a level.
      efforts: effortsOf((reasoning?.supported_efforts ?? []).filter((word) => word !== 'none')),
      effort: effortOf(reasoning?.default_effort),
    }))
}

/** Claude's defaults: the effort page lists the models at Medium and says every other is High. */
export function claudeDefaults(page: string): (name: string) => Effort | undefined {
  const list =
    /following models default to `(\w+)`:\s*((?:\* .+\n)+)[\s\S]*?defaults to `(\w+)`/.exec(page)
  if (!list) return () => undefined
  const listed = new Set(Array.from(list[2].matchAll(/^\* (.+)$/gm), ([, name]) => name.trim()))
  return (name) => effortOf(listed.has(name) ? list[1] : list[3])
}

/** Gemini's table of thinking levels, by model id: `| gemini-4-neon | On (high) | low, high |`. */
export function geminiSaid(page: string): Map<string, Said> {
  const rows = page.matchAll(/^\| (gemini-[\w.-]+) \| On \((\w+)\) \| ([\w, ]+) \|$/gm)
  return new Map(
    Array.from(rows, ([, id, effort, levels]) => [
      id.replace(/-preview$/, ''),
      { effort: effortOf(effort), efforts: effortsOf(levels.split(', ')) },
    ]),
  )
}

/** Grok's table of what each model takes, by model id, its default marked `(default)`. */
export function grokSaid(page: string): Map<string, Said> {
  const rows = page.matchAll(/^\| `(grok-[\w.-]+)` \| `reasoning\.effort`: ([^|]+) \|/gm)
  return new Map(
    Array.from(rows, ([, id, levels]) => [
      id,
      {
        effort: effortOf(/`"(\w+)"` \(default\)/.exec(levels)?.[1]),
        efforts: effortsOf(Array.from(levels.matchAll(/"(\w+)"/g), ([, word]) => word)),
      },
    ]),
  )
}

/** An OpenAI model page's default, `medium (default)`, where it gives one. */
export const openaiDefault = (page: string): Effort | undefined =>
  effortOf(/`?(\w+)`? \(default\)/.exec(page)?.[1])

/** A model's id in its lab's docs. */
export const docsId = (name: string) => name.toLowerCase().replaceAll(' ', '-')

/** The model each lab's docs say to start with, as they write it (Gemini's by its id). */
export const advice = {
  openai: {
    page: 'https://developers.openai.com/api/docs/models.md',
    pattern: /not sure where to start, use \[([^\]]+)\]/,
  },
  claude: {
    page: 'https://platform.claude.com/docs/en/models/overview.md',
    pattern: /start with \[([^\]]+)\]/,
  },
  gemini: {
    page: 'https://aistudio.google.com/docs/choosing-a-model.md',
    pattern: /model="([^"]+)"/,
  },
  grok: {
    page: 'https://docs.grok.com/developers/models.md',
    pattern: /including code, use (Grok [\d.]+)\./,
  },
} satisfies Record<LabId, { page: string; pattern: RegExp }>

export const pages = {
  modelsDev: 'https://models.dev/api.json',
  openRouter: 'https://openrouter.ai/api/v1/models',
  claude: 'https://platform.claude.com/docs/en/build-with-claude/effort.md',
  gemini: 'https://aistudio.google.com/docs/thinking.md',
  grok: 'https://docs.grok.com/developers/model-capabilities/text/reasoning.md',
  openai: (name: string) => `https://developers.openai.com/api/docs/models/${docsId(name)}.md`,
} as const

async function fetched(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response
}
export const text = async (url: string) => (await fetched(url)).text()
export async function feeds() {
  // SAFETY: the two feeds' published shapes; every field read from them is optional here.
  return Promise.all([
    fetched(pages.modelsDev).then((response) => response.json() as Promise<ModelsDev>),
    fetched(pages.openRouter).then((response) => response.json() as Promise<OpenRouter>),
  ])
}
