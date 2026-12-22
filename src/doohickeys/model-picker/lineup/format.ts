/**
 * The lineup as it's kept and sent: checked by the Worker before it's kept, and by the page when it
 * comes, each time as strictly as if a stranger had sent it. The names are drawn on a
 * canvas of a fixed width, so they have a length limit.
 */
import { labs as builtIn } from '#/doohickeys/model-picker/models'
import type { Lab, Lineup, Version } from '#/doohickeys/model-picker/models'

export const lineupPath = '/api/model-picker/lineup'

type Loose<T> = T extends readonly (infer Each)[]
  ? readonly (Loose<Each> | null)[]
  : T extends object
    ? { [Key in keyof T]?: Loose<T[Key]> | null }
    : T | null

/** An answer before it's been checked. */
export type Sent = { labs?: Loose<Lineup> | null } | null

const ids = builtIn.map(({ id }) => id)
const tierName = /^[A-Z][A-Za-z]{1,11}(?:-Lite)?$/
const versionName = /^(?:\d{1,2}(?:\.\d{1,2})?)?$/
const effortName = /^[A-Z][a-z]{1,9}(?: high)?$/
const most = { tiers: 10, versions: 12, efforts: 9 } as const

function fail(what: string): never {
  throw new Error(`not a lineup: ${what}`)
}
function word(sent: string | null | undefined, allowed: RegExp) {
  const text = String(sent ?? '?')
  return allowed.test(text) ? text : fail(text.slice(0, 40))
}
function list<Each, Read extends { name: string } | string>(
  sent: readonly Each[] | null | undefined,
  [least, limit]: readonly [number, number],
  read: (each: Each) => Read,
): Read[] {
  if (!Array.isArray(sent) || sent.length < least || sent.length > limit) fail('a list')
  const items = (sent ?? []).map(read)
  const names = new Set(items.map((item) => (item instanceof Object ? item.name : item)))
  return names.size === items.length ? items : fail('a repeat')
}

function readVersion(sent: Loose<Version> | null): Version {
  const efforts = list(sent?.efforts, [0, most.efforts], (each) => word(each, effortName))
  const name = word(sent?.name, versionName)
  if (efforts.length === 0) return { name, efforts }
  const effort = word(sent?.effort, effortName)
  return efforts.includes(effort) ? { name, efforts, effort } : fail('a default')
}

function readLab(sent: Loose<Lab> | null): Lab {
  const id = ids.find((each) => each === sent?.id) ?? fail('a lab')
  const tiers = list(sent?.tiers, [1, most.tiers], (tier) => ({
    name: word(tier?.name, tierName),
    versions: list(tier?.versions, [1, most.versions], readVersion),
  }))
  const start = {
    tier: word(sent?.start?.tier, tierName),
    version: word(sent?.start?.version, versionName),
  }
  const at = tiers.find(({ name }) => name === start.tier)
  if (!at?.versions.some(({ name }) => name === start.version)) fail('a start')
  return {
    id,
    family: word(sent?.family, /^(?:[A-Z][A-Za-z]{1,9}[ -])?$/),
    versionFirst: sent?.versionFirst === true,
    tiers,
    start,
  }
}

/** The labs in `sent`, or undefined if anything in it isn't as it should be. */
export function readLineup(sent: Sent): Lineup | undefined {
  try {
    const labs = (sent?.labs ?? []).map(readLab)
    const all = labs.length === ids.length && new Set(labs.map(({ id }) => id)).size === ids.length
    return all ? labs : undefined
  } catch {
    return undefined
  }
}

/** Whether one lab is fit to publish. */
export function isLab(lab: Lab) {
  try {
    readLab(lab)
    return true
  } catch {
    return false
  }
}
