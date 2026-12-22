/** What has changed between the lineup as it stands and what the labs offer (`sources.ts`). */
import type { Effort, Lab, LabId, Version } from '#/doohickeys/model-picker/models'

import { nameParts } from './sources.ts'
import type { Listed, Said } from './sources.ts'

/** What a person has already seen (`reviewed.json`), so each thing is only brought up once. */
export type Reviewed = {
  /** Models the picker leaves out, by lab, as the feeds name them. */
  leftOut: Record<LabId, string[]>
  /** The model each lab's docs said to start with. */
  advised: Record<LabId, string>
}

export type Change =
  | { kind: 'add'; lab: LabId; tier: string; version: Version; note: string }
  | { kind: 'change'; lab: LabId; tier: string; version: Version; note: string }
  | { kind: 'drop'; lab: LabId; tier: string; version: string; note: string }
  | { kind: 'leave out'; lab: LabId; name: string; note: string }
  | { kind: 'advice'; lab: LabId; name: string; note: string }

export type Offer = {
  modelsDev: readonly Listed[]
  openRouter: readonly Listed[]
  /** What the lab's docs say of a model, by its name. */
  docs: (name: string) => Said
  /** The model its docs say to start with, or none if that couldn't be read. */
  advised: string | undefined
}

const fullName = (lab: Lab, tier: string, version: string) =>
  `${lab.family}${lab.versionFirst ? `${version} ${tier}` : `${tier} ${version}`}`
const list = (efforts: readonly Effort[]) => efforts.join(', ') || 'none'

/**
 * One lab's changes, and its `problems`: what couldn't be read, which fails the run rather than
 * being guessed at.
 */
export function planLab(lab: Lab, offer: Offer, reviewed: Reviewed) {
  const changes: Change[] = []
  const problems: string[] = []
  const find = (feed: readonly Listed[], name: string) => feed.find((each) => each.name === name)

  // The versions shown: gone or deprecated, or its levels or default changed in the lab's docs.
  // The feeds alone don't change one, since they get some wrong.
  for (const tier of lab.tiers)
    for (const version of tier.versions) {
      const place = { lab: lab.id, tier: tier.name }
      const name = fullName(lab, tier.name, version.name)
      const listed = find(offer.modelsDev, name)
      if (listed?.deprecated || (!listed && !find(offer.openRouter, name))) {
        const note = listed ? 'models.dev marks it deprecated' : 'neither feed lists it any more'
        if (lab.start.tier === tier.name && lab.start.version === version.name)
          problems.push(`${name}: ${note}, but the picker starts ${lab.id} on it`)
        else if (tier.versions.length === 1)
          problems.push(`${name}: ${note}, and it is the last of its tier`)
        else changes.push({ kind: 'drop', ...place, version: version.name, note })
        continue
      }
      const said = offer.docs(name)
      const efforts = said.efforts?.length ? said.efforts : version.efforts
      const effort = efforts.length === 0 ? undefined : (said.effort ?? version.effort)
      if (list(efforts) === list(version.efforts) && effort === version.effort) continue
      if (effort && !efforts.includes(effort)) {
        problems.push(`${name}: its docs give ${effort} as its default, but not as a level`)
        continue
      }
      const note = `the docs now say ${list(efforts)}, ${effort ?? 'none'} by default; it was ${list(version.efforts)}, ${version.effort ?? 'none'}`
      changes.push({
        kind: 'change',
        ...place,
        version: { name: version.name, efforts, effort },
        note,
      })
    }

  // The models not shown, which nobody has left out yet.
  const shown = new Set(
    lab.tiers.flatMap((tier) => tier.versions.map(({ name }) => fullName(lab, tier.name, name))),
  )
  const deprecated = new Set(
    offer.modelsDev.filter((each) => each.deprecated).map(({ name }) => name),
  )
  const offered = new Set([...offer.modelsDev, ...offer.openRouter].map(({ name }) => name))
  for (const name of offered) {
    if (shown.has(name) || deprecated.has(name) || reviewed.leftOut[lab.id].includes(name)) continue
    const parts = nameParts(lab.id, name)
    if (!parts || !lab.tiers.some((tier) => tier.name === parts.tier)) {
      const note = parts
        ? `the picker has no ${parts.tier} tier`
        : 'its name has no tier and version'
      changes.push({ kind: 'leave out', lab: lab.id, name, note })
      continue
    }
    const said = offer.docs(name)
    const [modelsDev, openRouter] = [find(offer.modelsDev, name), find(offer.openRouter, name)]
    const efforts = said.efforts?.length
      ? said.efforts
      : (modelsDev?.efforts ?? openRouter?.efforts ?? [])
    const effort = efforts.length === 0 ? undefined : (said.effort ?? openRouter?.effort)
    if (efforts.length > 0 && (!effort || !efforts.includes(effort))) {
      problems.push(
        `${name}: new, but no source gives a default among its levels (${list(efforts)})`,
      )
      continue
    }
    const levels = said.efforts?.length ? 'the docs' : modelsDev ? 'models.dev' : 'OpenRouter'
    const from = said.effort ? 'the docs' : '**OpenRouter, not the docs: check it**'
    changes.push({
      kind: 'add',
      lab: lab.id,
      tier: parts.tier,
      version: { name: parts.version, efforts, effort },
      note:
        effort === undefined
          ? `no effort setting (${levels})`
          : `${list(efforts)} (${levels}); ${effort} by default (${from})`,
    })
  }

  if (!offer.advised) problems.push(`${lab.id}: couldn't read which model its docs start with`)
  else if (offer.advised !== reviewed.advised[lab.id])
    changes.push({
      kind: 'advice',
      lab: lab.id,
      name: offer.advised,
      note: `its docs used to start with ${reviewed.advised[lab.id]}; the picker starts on ${fullName(lab, lab.start.tier, lab.start.version)}`,
    })
  return { changes, problems }
}
