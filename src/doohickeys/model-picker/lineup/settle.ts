/**
 * Decides what of a round's reading is published, for one lab at a time so one lab's trouble never
 * touches another's. The lab's docs say what's current; the feed only backs them up. Reading a page
 * wrong gives the same wrong answer every round, so agreeing with itself isn't proof: a change to
 * what's already shown needs the feed's agreement or a week of the page saying the same. Everything
 * held back lets go by itself; nothing waits for a person.
 */
import type { Effort, Lab, Tier, Version } from '#/doohickeys/model-picker/models'

import type { Said } from './efforts'
import { families, keyOf, newestFirst } from './names'
import type { Name } from './names'
import type { Found, Roster } from './readers'

const hour = 3_600_000
const day = 24 * hour

export type Reading = {
  /** Which models its docs list; undefined if that couldn't be read. */
  roster?: Roster
  /** What its docs say of a model; undefined if they couldn't be read, `{}` if they don't say. */
  said: (name: Name) => Said | undefined
  /** The model its docs say to start with. */
  start?: Name
  feed?: readonly Found[]
}

export type LabRecord = {
  lab: Lab
  /** When its docs were last read, what to start with was, and the lab last changed, ms. */
  readAt: number
  startAt: number
  changedAt: number
  /** What's held back, and since when. */
  waiting: Record<string, number>
}

export const firstRecord = (lab: Lab, now: number): LabRecord => ({
  lab,
  readAt: now,
  startAt: now,
  changedAt: now,
  waiting: {},
})

type Model = Name & Omit<Version, 'name'>
export const modelsOf = ({ tiers }: Lab): Model[] =>
  tiers.flatMap(({ name: tier, versions }) =>
    versions.map(({ name: version, efforts, effort }) => ({ tier, version, efforts, effort })),
  )
const same = (a: readonly Effort[] | undefined, b: readonly Effort[]) => a?.join() === b.join()

/** The roster's models that belong on the wheels. */
function wanted({ models, tiers }: Roster, lab: Lab): Found[] {
  const own = families[lab.id]
  const shown = new Set([...(tiers ?? []), ...lab.tiers.map(({ name }) => name)])
  const untiered = new Set(models.filter(({ tier }) => tier === own).map(({ version }) => version))
  const tiered = new Set(
    models.filter(
      ({ tier, version }) =>
        tier !== own && !untiered.has(version) && (tiers === undefined || shown.has(tier)),
    ),
  )
  const [newest = ''] = Array.from(tiered, ({ version }) => version).sort(newestFirst)
  const versioned = new Set(
    Array.from(tiered, ({ tier, version }) => (version === '' ? undefined : tier)),
  )
  return models.filter((model) =>
    model.tier === own
      ? // With tiers, a name without one is an old model's, unless it's the newest there is.
        (tiers === undefined || shown.has(own)) &&
        (newest === '' || newestFirst(model.version, newest) < 0)
      : tiered.has(model) && (model.version !== '' || !versioned.has(model.tier)),
  )
}

/** The lab's tiers from its models: each where it was, a new one after the one it follows. */
function tiersOf(models: readonly Model[], before: readonly Tier[], listed: readonly string[]) {
  const order = before.map(({ name }) => name)
  let last = -1
  for (const tier of listed) {
    const at = order.indexOf(tier)
    if (at < 0) order.splice(last + 1, 0, tier)
    last = at < 0 ? last + 1 : at
  }
  return order
    .map((name) => ({
      name,
      versions: models
        .filter(({ tier }) => tier === name)
        .sort((a, b) => newestFirst(a.version, b.version))
        .map(({ version, efforts, effort }) => ({ name: version, efforts, effort })),
    }))
    .filter(({ versions }) => versions.length > 0)
}

/** Settles one lab's round. */
export function settle(record: LabRecord, reading: Reading, now: number): LabRecord {
  const { lab } = record
  const { roster, said, feed } = reading
  const waiting: Record<string, number> = {}
  /** Holds `what` back, and says for how long it has been so. */
  const hold = (what: string) => {
    waiting[what] = record.waiting[what] ?? now
    return now - waiting[what]
  }
  const listed = (name: Name) => feed?.find((each) => keyOf(each) === keyOf(name))
  const current = modelsOf(lab)
  const offered = roster ? wanted(roster, lab) : []

  // What's gone. The docs saying so is enough; only being missing takes a day, as pages lag.
  const leaving = new Set<string>()
  if (roster) {
    const kept = new Set(offered.map(keyOf))
    const gone = new Set(roster.gone)
    const out = new Set(current.map(keyOf).filter((key) => !kept.has(key)))
    const many = out.size > 2 && out.size > current.length / 3
    for (const model of current) {
      const key = keyOf(model)
      if (!out.has(key)) continue
      const held = hold(`drop ${key}`)
      const backed = feed !== undefined && feed.length > 0 && !listed(model)
      const settled = many ? backed || held >= 7 * day : gone.has(key) || held >= day
      if (settled) leaving.add(key)
    }
  }
  // A lab is never left empty.
  const models = current.filter((model) => !leaving.has(keyOf(model)))
  const next = models.length > 0 ? models : [...current]

  // What the models shown can do now.
  for (const [at, model] of next.entries()) {
    const docs = said(model)
    if (!docs) continue
    const back = listed(model)
    const efforts = docs.efforts ?? back?.efforts ?? model.efforts
    // The feed never changes a default the docs have stopped giving: it gets some wrong.
    const effort = efforts.length > 0 ? (docs.effort ?? model.effort ?? back?.effort) : undefined
    if (same(efforts, model.efforts) && effort === model.effort) continue
    if (efforts.length > 0 && (!effort || !efforts.includes(effort))) continue
    const held = hold(`change ${keyOf(model)}: ${efforts.join(', ')}; ${effort ?? 'none'}`)
    // The docs and the feed each saying the same of whatever differs.
    const agreed =
      (same(efforts, model.efforts) || (docs.efforts && same(back?.efforts, efforts))) &&
      (effort === model.effort || (docs.effort && back?.effort === effort))
    if (agreed || held >= 7 * day) next[at] = { ...model, efforts, effort }
  }

  // What's new.
  const has = (name: Name) => next.some((model) => keyOf(model) === keyOf(name))
  /** The newest of the same tier, or of the lab, to go by where nothing says. */
  const sibling = (tier: string) =>
    next
      .filter((model) => model.tier === tier || !next.some((each) => each.tier === tier))
      .sort((a, b) => newestFirst(a.version, b.version))
      .at(0)
  const add = (name: Name, docs: Said) => {
    const held = hold(`add ${keyOf(name)}`)
    const back = listed(name)
    const waited = held >= 2 * day
    const efforts =
      docs.efforts ?? back?.efforts ?? (waited ? (sibling(name.tier)?.efforts ?? []) : undefined)
    if (!efforts) return
    const [effort] = [
      docs.effort,
      back?.effort,
      waited ? sibling(name.tier)?.effort : undefined,
    ].filter((each) => each !== undefined && efforts.includes(each))
    if (efforts.length > 0 && !effort) return
    next.push({ tier: name.tier, version: name.version, efforts, effort })
    delete waiting[`add ${keyOf(name)}`]
  }
  /** Whether `name` is newer than every version of its tier shown, or of the lab for a new tier. */
  const newer = ({ tier, version }: Name) => {
    const mates = next.filter((model) => model.tier === tier)
    return (mates.length > 0 ? mates : next).every(
      (model) => !model.version || newestFirst(version, model.version) < 0,
    )
  }
  for (const model of offered) {
    if (has(model)) continue
    add(model, {
      ...said(model),
      ...(model.efforts && { efforts: model.efforts, effort: model.effort }),
    })
  }
  // Docs that can't be read for days: the feed may add a newer version of a tier already shown.
  if (!roster && now - record.readAt > 2 * day)
    for (const name of feed ?? []) {
      if (!next.some(({ tier }) => tier === name.tier) || !name.version || !newer(name)) continue
      if (name.efforts && name.effort && hold(`feed ${keyOf(name)}`) >= day) add(name, {})
    }

  const tiers = tiersOf(next, lab.tiers, [...new Set(offered.map(({ tier }) => tier))])
  const readStart = reading.start && has(reading.start) ? reading.start : undefined
  const startAt = readStart ? now : record.startAt
  const settled: Lab = {
    ...lab,
    versionFirst:
      [...offered]
        .sort((a, b) => newestFirst(a.version, b.version))
        .find((name) => name.versionFirst !== undefined)?.versionFirst ?? lab.versionFirst,
    tiers,
    start: readStart
      ? { tier: readStart.tier, version: readStart.version }
      : startFrom(lab, tiers, now - startAt > 7 * day),
  }
  const changed = JSON.stringify(settled) !== JSON.stringify(lab)
  return {
    lab: changed ? settled : lab,
    readAt: roster ? now : record.readAt,
    startAt,
    changedAt: changed ? now : record.changedAt,
    // Unread docs neither confirm nor deny what was waiting on them.
    waiting: roster ? waiting : { ...record.waiting, ...waiting },
  }
}

/** Where to start when the docs don't say: as before, or the newest of its tier once that's old. */
function startFrom({ start }: Lab, tiers: readonly Tier[], old: boolean) {
  const tier = tiers.find(({ name }) => name === start.tier)
  const kept = tier?.versions.some(({ name }) => name === start.version) && !old
  if (kept) return start
  const [first] = tiers
  const at = tier ?? first
  return { tier: at.name, version: at.versions[0].name }
}
