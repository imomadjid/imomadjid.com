/**
 * What the Model Picker picks from (src/doohickeys/model-picker/hero.tsx): each lab's
 * tiers, each tier's versions (newest first), and each version's effort levels (most at the top)
 * and its default. The Worker keeps the lineup current by itself from the labs' own docs
 * (`lineup/`); the one here is as they were in December 2026. Deprecated models are left out, and
 * so are models with no tier to file them under. Every list is top to bottom as a wheel shows it.
 */

/** An effort level, as the wheel shows it: Max, Extra high, High, Medium, Low, Minimal, None, or one
 * a lab has added since. */
export type Effort = string

export type Version = {
  /** Empty for a model whose name has no version ("Gemini Helium"). */
  name: string
  /** Its effort levels, most at the top; none where it has no effort setting. */
  efforts: readonly Effort[]
  /** The level it runs at when none is set. */
  effort?: Effort
}

export type Tier = { name: string; versions: readonly Version[] }

export type LabId = 'openai' | 'claude' | 'gemini' | 'grok'

export type Lab = {
  id: LabId
  /** The lab's own name for its models, before the rest of a model's name. */
  family: string
  /** Whether the lab writes the version before the tier ("GPT-6.3 Astra"), or after ("Opus 5.6"). */
  versionFirst: boolean
  tiers: readonly Tier[]
  /** The model the lab tells you to start with: its tier and version. */
  start: { tier: string; version: string }
}

export type Lineup = readonly Lab[]

const all: readonly Effort[] = ['Max', 'Extra high', 'High', 'Medium', 'Low']
const allAndNone: readonly Effort[] = [...all, 'None']
const noExtraHigh: readonly Effort[] = ['Max', 'High', 'Medium', 'Low']

/**
 * OpenAI, from developers.openai.com: the models overview's four flagship tiers, most capable
 * first, and their versions from its All models page; levels and defaults from each model's page.
 * Astra 6.3's default is in the reasoning guide. No page gives one for Astra 6.2, Astra 6 or Sol
 * 6.2: Medium there is OpenRouter's, and what every page that states one says. Its models page says
 * to start with Astra 6.3 if unsure.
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
 * with Opus 5.6.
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
        { name: '5.6', efforts: all, effort: 'Medium' },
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
        { name: '5.6', efforts: all, effort: 'Medium' },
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
  start: { tier: 'Opus', version: '5.6' },
}

const extraHighToLow: readonly Effort[] = ['Extra high', 'High', 'Medium', 'Low']
const highToLow: readonly Effort[] = ['High', 'Medium', 'Low']
const highToMinimal: readonly Effort[] = [...highToLow, 'Minimal']

/**
 * Gemini, from Google's models page and thinking guide (ai.google.dev, now at aistudio.google.com):
 * Gemini 4's three tiers, one version each, and Helium, whose name has no version, then the Pro,
 * Flash and Flash-Lite lines (3.1 Pro and 3 Flash are previews). Its thinking levels stand in for
 * effort. Its Choosing a model page starts with Gemini Helium.
 */
const gemini: Lab = {
  id: 'gemini',
  family: 'Gemini ',
  versionFirst: true,
  tiers: [
    { name: 'Carbon', versions: [{ name: '4', efforts: highToLow, effort: 'Medium' }] },
    { name: 'Neon', versions: [{ name: '4', efforts: extraHighToLow, effort: 'High' }] },
    {
      name: 'Helium',
      versions: [{ name: '', efforts: [...extraHighToLow, 'Minimal'], effort: 'High' }],
    },
    { name: 'Hydrogen', versions: [{ name: '4', efforts: extraHighToLow, effort: 'High' }] },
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
  start: { tier: 'Helium', version: '' },
}

/**
 * Grok, from xAI's models page and reasoning guide (docs.x.ai, now at docs.grok.com). It has no
 * tiers, so its name stands as its one tier and the pill reads "Grok 4.7". Its models page says to
 * use Grok 4.7 for everything but audio, images and video. Grok 4.20 is left out: its variants are
 * one with reasoning, one without, and one whose effort sets how many agents work.
 */
const grok: Lab = {
  id: 'grok',
  family: '',
  versionFirst: false,
  tiers: [
    {
      name: 'Grok',
      versions: [
        { name: '4.7', efforts: extraHighToLow, effort: 'High' },
        { name: '4.6', efforts: extraHighToLow, effort: 'High' },
        { name: '4.5', efforts: highToLow, effort: 'High' },
        { name: '4.3', efforts: ['Medium', 'Low', 'None'], effort: 'Low' },
      ],
    },
  ],
  start: { tier: 'Grok', version: '4.7' },
}

/**
 * The labs, top to bottom on their wheel, as built into the site: what the page is prerendered with,
 * and what shows until the live lineup (`lineup/`) has come, or if it never does.
 */
export const labs: Lineup = [openai, claude, gemini, grok]

/** The wheels, left to right. */
export type Wheel = 'lab' | 'tier' | 'version' | 'effort'

/**
 * A pick: an index into each wheel's list (`effort` is -1 for a model with no effort setting), and
 * the lineup they're indexes into, so a pick made from one is never read against another.
 */
export type Pick = Record<Wheel, number> & { labs: Lineup }

export const tierOf = (pick: Pick) => pick.labs[pick.lab].tiers[pick.tier]
export const versionOf = (pick: Pick) => tierOf(pick).versions[pick.version]
export const effortOf = (pick: Pick): Effort | undefined => versionOf(pick).efforts[pick.effort]

/** Where `effort` sits in `version`'s levels, or its default's place where it has no such level. */
function effortIn(version: Version, effort: Effort | undefined) {
  const kept = effort === undefined ? -1 : version.efforts.indexOf(effort)
  if (kept >= 0) return kept
  return version.effort === undefined ? -1 : version.efforts.indexOf(version.effort)
}

/** The model a lab tells you to start with, at its default effort. */
export function startOf(lineup: Lineup, lab: number): Pick {
  const { tiers, start } = lineup[lab]
  const tier = Math.max(
    0,
    tiers.findIndex((each) => each.name === start.tier),
  )
  const version = Math.max(
    0,
    tiers[tier].versions.findIndex((each) => each.name === start.version),
  )
  return {
    labs: lineup,
    lab,
    tier,
    version,
    effort: effortIn(tiers[tier].versions[version], undefined),
  }
}

/** What the picker starts on: Claude's starting model at its default effort. */
export const firstOf = (lineup: Lineup): Pick =>
  startOf(
    lineup,
    Math.max(
      0,
      lineup.findIndex((lab) => lab.id === 'claude'),
    ),
  )

/** What the prerendered page shows. */
export const firstPick: Pick = firstOf(labs)

/**
 * Turns one wheel to `index` and the wheels after it to match. A new lab comes back to where it was
 * last left (`left`), or else to the model it tells you to start with; a new tier jumps to its
 * newest version; and a new tier or version keeps the effort if the model has it, or else takes the
 * model's default.
 */
export function turn(
  pick: Pick,
  wheel: Wheel,
  index: number,
  left: ReadonlyMap<LabId, Pick> = new Map(),
): Pick {
  if (wheel === 'lab') {
    if (index === pick.lab) return pick
    const last = left.get(pick.labs[index].id)
    return last ? nearest(pick.labs, named(last)) : startOf(pick.labs, index)
  }
  if (wheel === 'effort') return { ...pick, effort: index }
  const tier = wheel === 'tier' ? index : pick.tier
  const version = wheel === 'tier' ? (index === pick.tier ? pick.version : 0) : index
  const next = { ...pick, tier, version }
  return { ...next, effort: effortIn(versionOf(next), effortOf(pick)) }
}

/** A pick by its names, which hold as the lists change; its places in them don't. */
export type NamedPick = { lab: LabId; tier: string; version: string; effort?: Effort }

export const named = (pick: Pick): NamedPick => ({
  lab: pick.labs[pick.lab].id,
  tier: tierOf(pick).name,
  version: versionOf(pick).name,
  effort: effortOf(pick),
})

/**
 * The pick `names` names in a lineup, or none if its model isn't in it. An effort the model no
 * longer has goes to its default.
 */
export function pickNamed(lineup: Lineup, names: Partial<NamedPick>): Pick | undefined {
  const lab = lineup.findIndex((each) => each.id === names.lab)
  const tier = lineup.at(lab)?.tiers.findIndex((each) => each.name === names.tier) ?? -1
  if (lab < 0 || tier < 0) return undefined
  const { versions } = lineup[lab].tiers[tier]
  const version = versions.findIndex((each) => each.name === names.version)
  if (version < 0) return undefined
  return { labs: lineup, lab, tier, version, effort: effortIn(versions[version], names.effort) }
}

/**
 * The pick `names` names in a lineup, or the nearest to it: the newest of its tier if its model has
 * left, or else the one its lab says to start with.
 */
export function nearest(lineup: Lineup, names: Partial<NamedPick>): Pick {
  const kept = pickNamed(lineup, names)
  if (kept) return kept
  const lab = lineup.findIndex((each) => each.id === names.lab)
  if (lab < 0) return firstOf(lineup)
  const tier = lineup[lab].tiers.findIndex((each) => each.name === names.tier)
  if (tier < 0) return startOf(lineup, lab)
  const effort = effortIn(lineup[lab].tiers[tier].versions[0], names.effort)
  return { labs: lineup, lab, tier, version: 0, effort }
}

/** What a wheel shows, top to bottom, for `pick`: no versions where the model's name has none. */
export function itemsOf(pick: Pick) {
  return {
    lab: pick.labs.map((lab) => lab.id),
    tier: pick.labs[pick.lab].tiers.map((tier) => tier.name),
    version: tierOf(pick)
      .versions.map((version) => version.name)
      .filter(Boolean),
    effort: versionOf(pick).efforts,
  }
}

/** The pick in words, as the lab writes it: "Claude Opus 5.6", "GPT-6.3 Astra", with its effort. */
export function describe(pick: Pick) {
  const lab = pick.labs[pick.lab]
  const { name: tier } = tierOf(pick)
  const { name: version } = versionOf(pick)
  // A tier that is only the family's name, for a model that has none, isn't said twice.
  const own = lab.family.replace(/\W+$/, '') === tier ? '' : tier
  const words = lab.versionFirst ? [version, own] : [own, version]
  const model = `${lab.family}${words.filter(Boolean).join(' ')}`
  const effort = effortOf(pick)
  return effort === undefined ? model : `${model}, effort ${effort}`
}
