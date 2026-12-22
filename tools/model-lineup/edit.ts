/** Edits of the lineup's source, `src/doohickeys/model-picker/models.ts`, a version at a time. */
import type { Effort, Lab, LabId, Version } from '#/doohickeys/model-picker/models'

type Place = { lab: LabId; tier: string }

/** Where `place`'s versions are in the source: from after their `[` to before its `]`. */
function versionsAt(source: string, { lab, tier }: Place) {
  const missing = new Error(`models.ts has no ${lab} ${tier}`)
  const start = source.indexOf(`const ${lab}: Lab = {`)
  const end = source.indexOf('\n}\n', start)
  if (start < 0 || end < 0) throw missing
  const opening = new RegExp(`name: '${tier}',\\s*versions: \\[`).exec(source.slice(start, end))
  if (!opening) throw missing
  const from = start + opening.index + opening[0].length
  let depth = 1
  let to = from
  for (; depth > 0; to += 1) {
    if (to >= end) throw missing
    if (source[to] === '[') depth += 1
    if (source[to] === ']') depth -= 1
  }
  return { from, to: to - 1 }
}

const entryOf = (version: string) =>
  new RegExp(
    `\\{ name: '${version.replace('.', '\\.')}', efforts: ([^}]*?)(?:, effort: '[^']*')? \\},?`,
  )

const same = (a: readonly Effort[], b: readonly Effort[]) => a.join() === b.join()

/** `efforts` as the source writes them: the constant another version uses, or else a list. */
function effortsText(source: string, labs: readonly Lab[], efforts: readonly Effort[]) {
  for (const lab of labs)
    for (const tier of lab.tiers)
      for (const version of tier.versions) {
        if (!same(version.efforts, efforts)) continue
        const { from, to } = versionsAt(source, { lab: lab.id, tier: tier.name })
        const written = entryOf(version.name).exec(source.slice(from, to))?.[1]
        if (written) return written
      }
  return `[${efforts.map((effort) => `'${effort}'`).join(', ')}]`
}

const written = (source: string, labs: readonly Lab[], { name, efforts, effort }: Version) =>
  `{ name: '${name}', efforts: ${effortsText(source, labs, efforts)}${effort ? `, effort: '${effort}'` : ''} },`

/** Positive where version `a` is newer than `b`: "5.10" than "5.9". */
export function newer(a: string, b: string) {
  const [[aMajor, aMinor = 0], [bMajor, bMinor = 0]] = [a, b].map((each) =>
    each.split('.').map(Number),
  )
  return aMajor - bMajor || aMinor - bMinor
}

/** The source with `version` in its place among its tier's, newest first. */
export function addVersion(source: string, labs: readonly Lab[], place: Place, version: Version) {
  const { from, to } = versionsAt(source, place)
  const versions = source.slice(from, to)
  const older = Array.from(versions.matchAll(/\{ name: '([^']+)'/g)).find(
    ([, name]) => newer(version.name, name) > 0,
  )
  const at = from + (older?.index ?? versions.trimEnd().length)
  // A last entry on a tier's one line has no comma after it.
  const comma = !older && /\}\s*$/.test(versions) ? ', ' : ''
  return `${source.slice(0, at)}${comma}${written(source, labs, version)} ${source.slice(at)}`
}

/** The source with `version` in place of the one of its name. */
export function changeVersion(
  source: string,
  labs: readonly Lab[],
  place: Place,
  version: Version,
) {
  const { from, to } = versionsAt(source, place)
  const entry = written(source, labs, version)
  const versions = source.slice(from, to).replace(entryOf(version.name), () => entry)
  return source.slice(0, from) + versions + source.slice(to)
}

/** The source without a tier's `version`. */
export function dropVersion(source: string, place: Place, version: string) {
  const { from, to } = versionsAt(source, place)
  const entry = new RegExp(`\\s*${entryOf(version).source}`)
  return source.slice(0, from) + source.slice(from, to).replace(entry, '') + source.slice(to)
}
