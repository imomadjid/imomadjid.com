/**
 * What the Trackpad-first Model Picker picks from (src/doohickeys/trackpad-first-model-picker/hero.tsx): each lab's
 * tiers, each tier's versions (newest first), and each version's effort levels (most at the top)
 * and its default, read from the labs' own docs in December 2026. Deprecated models are left out,
 * and so are models with no tier to file them under. Every list is top to bottom as a wheel shows
 * it.
 */

export type Effort = 'Max' | 'Extra high' | 'High' | 'Medium' | 'Low' | 'Minimal' | 'None'

export type Version = {
  name: string
  /** Its effort levels, most at the top; none where it has no effort setting. */
  efforts: readonly Effort[]
  /** The level it runs at when none is set. */
  effort?: Effort
}

export type Tier = { name: string; versions: readonly Version[] }

export type LabId = 'openai' | 'claude' | 'gemini'

export type Lab = {
  id: LabId
  /** The lab's own name for its models, before the rest of a model's name. */
  family: string
  /** Whether the lab writes the version before the tier ("GPT-6.3 Astra"), or after ("Opus 5.5"). */
  versionFirst: boolean
  tiers: readonly Tier[]
  /** The model the lab tells you to start with: its tier and version. */
  start: { tier: string; version: string }
}

const all: readonly Effort[] = ['Max', 'Extra high', 'High', 'Medium', 'Low']
const allAndNone: readonly Effort[] = [...all, 'None']
const noExtraHigh: readonly Effort[] = ['Max', 'High', 'Medium', 'Low']

/**
 * OpenAI, from developers.openai.com: the models overview's four flagship tiers, most capable
 * first, and their versions from its All models page; levels and defaults from each model's page.
 * No page gives a default for Astra, or for Sol 6.2, and Astra 6.2's gives no levels (only that
 * None is rejected): those are our assumption, Medium as every page that states one says, and Low
 * to Max as Astra 6.3 and 6 have. Its models page says to start with Astra 6.3 if unsure.
 */
const openai: Lab = {
  id: 'openai',
  family: 'GPT-',
  versionFirst: true,
  tiers: [
    {
      name: 'Astra',
      versions: [
        { name: '6.3', efforts: all, effort: 'Medium' },
        { name: '6.2', efforts: all, effort: 'Medium' },
        { name: '6', efforts: all, effort: 'Medium' },
      ],
    },
    {
      name: 'Sol',
      versions: [
        { name: '6.2', efforts: all, effort: 'Medium' },
        { name: '6.1', efforts: all, effort: 'Medium' },
        { name: '6', efforts: allAndNone, effort: 'Medium' },
        { name: '5.6', efforts: allAndNone, effort: 'Medium' },
      ],
    },
    {
      name: 'Terra',
      versions: [
        { name: '6.1', efforts: allAndNone, effort: 'Medium' },
        { name: '5.6', efforts: allAndNone, effort: 'Medium' },
      ],
    },
    {
      name: 'Luna',
      versions: [
        { name: '6', efforts: allAndNone, effort: 'Medium' },
        { name: '5.6', efforts: allAndNone, effort: 'Medium' },
      ],
    },
  ],
  start: { tier: 'Astra', version: '6.3' },
}

/**
 * Claude, from platform.claude.com's models overview, effort docs and deprecations: Fable and
 * Mythos (Mythos is for verified organizations), then Opus, Sonnet and Haiku. Max and Extra high
 * only where the effort docs list them; Haiku 4.5 has no effort setting. The overview says to start
 * with Opus 5.5.
 */
const claude: Lab = {
  id: 'claude',
  family: 'Claude ',
  versionFirst: false,
  tiers: [
    {
      name: 'Fable',
      versions: [
        { name: '5.2', efforts: all, effort: 'High' },
        { name: '5.1', efforts: all, effort: 'High' },
        { name: '5', efforts: all, effort: 'High' },
      ],
    },
    {
      name: 'Mythos',
      versions: [
        { name: '5.2', efforts: all, effort: 'High' },
        { name: '5.1', efforts: all, effort: 'High' },
        { name: '5', efforts: all, effort: 'High' },
      ],
    },
    {
      name: 'Opus',
      versions: [
        { name: '5.5', efforts: all, effort: 'Medium' },
        { name: '5', efforts: all, effort: 'High' },
        { name: '4.8', efforts: all, effort: 'High' },
        { name: '4.7', efforts: all, effort: 'High' },
        { name: '4.6', efforts: noExtraHigh, effort: 'High' },
      ],
    },
    {
      name: 'Sonnet',
      versions: [
        { name: '5.5', efforts: all, effort: 'High' },
        { name: '5', efforts: all, effort: 'High' },
        { name: '4.6', efforts: noExtraHigh, effort: 'High' },
      ],
    },
    {
      name: 'Haiku',
      versions: [
        { name: '5.5', efforts: all, effort: 'Medium' },
        { name: '4.5', efforts: [] },
      ],
    },
  ],
  start: { tier: 'Opus', version: '5.5' },
}

const geminiFour: readonly Effort[] = ['Extra high', 'High', 'Medium', 'Low']
const highToLow: readonly Effort[] = ['High', 'Medium', 'Low']
const highToMinimal: readonly Effort[] = [...highToLow, 'Minimal']

/**
 * Gemini, from Google's models page and thinking guide (ai.google.dev, now at aistudio.google.com):
 * Gemini 4's three tiers, one version each, then the Pro, Flash and Flash-Lite lines (3.1 Pro and 3
 * Flash are previews). Its thinking levels stand in for effort. Its quickstart and its Choosing a
 * model page start with Gemini 4 Hydrogen.
 */
const gemini: Lab = {
  id: 'gemini',
  family: 'Gemini ',
  versionFirst: true,
  tiers: [
    { name: 'Carbon', versions: [{ name: '4', efforts: highToLow, effort: 'Medium' }] },
    { name: 'Neon', versions: [{ name: '4', efforts: geminiFour, effort: 'High' }] },
    { name: 'Hydrogen', versions: [{ name: '4', efforts: geminiFour, effort: 'High' }] },
    { name: 'Pro', versions: [{ name: '3.1', efforts: highToLow, effort: 'High' }] },
    {
      name: 'Flash',
      versions: [
        { name: '3.8', efforts: highToLow, effort: 'Medium' },
        { name: '3.6', efforts: highToMinimal, effort: 'Medium' },
        { name: '3', efforts: highToMinimal, effort: 'High' },
      ],
    },
    {
      name: 'Flash-Lite',
      versions: [
        { name: '3.5', efforts: highToMinimal, effort: 'Minimal' },
        { name: '3.1', efforts: highToMinimal, effort: 'Minimal' },
      ],
    },
  ],
  start: { tier: 'Hydrogen', version: '4' },
}

/** The labs, top to bottom on their wheel. */
export const labs: readonly Lab[] = [openai, claude, gemini]

/** A pick: an index into each wheel's list (`effort` is -1 for a model with no effort setting). */
export type Pick = { lab: number; tier: number; version: number; effort: number }

export const tierOf = (pick: Pick) => labs[pick.lab].tiers[pick.tier]
export const versionOf = (pick: Pick) => tierOf(pick).versions[pick.version]
export const effortOf = (pick: Pick): Effort | undefined => versionOf(pick).efforts[pick.effort]

/** Where `effort` sits in `version`'s levels, or its default's place where it has no such level. */
function effortIn(version: Version, effort: Effort | undefined) {
  const kept = effort === undefined ? -1 : version.efforts.indexOf(effort)
  if (kept >= 0) return kept
  return version.effort === undefined ? -1 : version.efforts.indexOf(version.effort)
}

/** The model `lab` tells you to start with, at its default effort. */
export function startOf(lab: number): Pick {
  const { tiers, start } = labs[lab]
  const tier = tiers.findIndex((each) => each.name === start.tier)
  const version = tiers[tier].versions.findIndex((each) => each.name === start.version)
  return { lab, tier, version, effort: effortIn(tiers[tier].versions[version], undefined) }
}

/** What the picker starts on: Claude's starting model, Opus 5.5 at its default, Medium. */
export const firstPick: Pick = startOf(labs.findIndex((lab) => lab.id === 'claude'))

/**
 * Turns one wheel to `index` and the wheels after it to match. A new lab comes back to where it was
 * last left (`left`, by lab), or else to the model it tells you to start with; a new tier jumps to
 * its newest version; and a new tier or version keeps the effort if the model has it, or else takes
 * the model's default.
 */
export function turn(
  pick: Pick,
  wheel: keyof Pick,
  index: number,
  left: ReadonlyMap<number, Pick> = new Map(),
): Pick {
  if (wheel === 'lab') return index === pick.lab ? pick : (left.get(index) ?? startOf(index))
  if (wheel === 'effort') return { ...pick, effort: index }
  const tier = wheel === 'tier' ? index : pick.tier
  const version = wheel === 'tier' ? (index === pick.tier ? pick.version : 0) : index
  const next = { ...pick, tier, version }
  return { ...next, effort: effortIn(versionOf(next), effortOf(pick)) }
}

/** What a wheel shows, top to bottom, for `pick`. */
export function itemsOf(pick: Pick) {
  return {
    lab: labs.map((lab) => lab.id),
    tier: labs[pick.lab].tiers.map((tier) => tier.name),
    version: tierOf(pick).versions.map((version) => version.name),
    effort: versionOf(pick).efforts,
  }
}

/** The pick in words, as the lab writes it: "Claude Opus 5.5", "GPT-6.3 Astra", with its effort. */
export function describe(pick: Pick) {
  const lab = labs[pick.lab]
  const { name: tier } = tierOf(pick)
  const { name: version } = versionOf(pick)
  const model = `${lab.family}${lab.versionFirst ? `${version} ${tier}` : `${tier} ${version}`}`
  const effort = effortOf(pick)
  return effort === undefined ? model : `${model}, effort ${effort}`
}
