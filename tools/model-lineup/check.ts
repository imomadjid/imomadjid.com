// Checks the Model Picker's lineup (src/doohickeys/model-picker/models.ts) against what the labs
// offer now, and writes in what has changed: new versions of the tiers it has, with their effort
// levels and default, and the ones deprecated. What it can't place (a model with no version, a
// lab starting people on another model) it only records in reviewed.json, for a person to decide,
// so it comes up once. .github/workflows/model-lineup.yml runs it daily and opens a PR.
// Usage: bun tools/model-lineup/check.ts [report.md]
// It exits 1 if anything needs a person (a source that couldn't be read, a new model with no default
// to be found, a tier's last model deprecated), having written all it could.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { labs } from '#/doohickeys/model-picker/models'
import type { Lab } from '#/doohickeys/model-picker/models'

import { addVersion, changeVersion, dropVersion } from './edit.ts'
import { planLab } from './plan.ts'
import type { Change, Reviewed } from './plan.ts'
import {
  advice,
  claudeDefaults,
  docsId,
  feeds,
  fromModelsDev,
  fromOpenRouter,
  geminiSaid,
  grokSaid,
  isAside,
  openaiDefault,
  pages,
  text,
} from './sources.ts'
import type { Said } from './sources.ts'

const lineup = fileURLToPath(
  new URL('../../src/doohickeys/model-picker/models.ts', import.meta.url),
)
const reviewedFile = fileURLToPath(new URL('reviewed.json', import.meta.url))
// SAFETY: this file is only written below, and by hand in the same shape.
const reviewed = JSON.parse(readFileSync(reviewedFile, 'utf8')) as Reviewed
const problems: string[] = []

/** A page's text, or nothing, noted as a problem. */
async function read(url: string) {
  try {
    return await text(url)
  } catch (error) {
    problems.push(error instanceof Error ? error.message : `${url} failed`)
    return ''
  }
}

const [modelsDev, openRouter] = await feeds()
const [claudePage, geminiPage, grokPage] = await Promise.all(
  [pages.claude, pages.gemini, pages.grok].map(read),
)
const claudeDefault = claudeDefaults(claudePage)
const gemini = geminiSaid(geminiPage)
const grok = grokSaid(grokPage)
if (!claudeDefault('Claude Opus 5')) problems.push(`${pages.claude} no longer lists its defaults`)
if (gemini.size === 0) problems.push(`${pages.gemini} no longer has its table of levels`)
if (grok.size === 0) problems.push(`${pages.grok} no longer has its table of levels`)

/** What a lab's docs say of the models named, OpenAI's a page each. */
async function docsOf(lab: Lab, names: readonly string[]): Promise<(name: string) => Said> {
  if (lab.id === 'claude') return (name) => ({ effort: claudeDefault(name) })
  if (lab.id === 'gemini') return (name) => gemini.get(docsId(name)) ?? {}
  if (lab.id === 'grok') return (name) => grok.get(docsId(name)) ?? {}
  const said = new Map<string, Said>(
    await Promise.all(
      names.map(async (name) => {
        // A model may be in the feeds before it has a page.
        const page = await text(pages.openai(name)).catch(() => '')
        return [name, { effort: openaiDefault(page) }] as const
      }),
    ),
  )
  return (name) => said.get(name) ?? {}
}

const changes: Change[] = []
for (const lab of labs) {
  const listed = {
    modelsDev: fromModelsDev(modelsDev, lab.id).filter(({ name }) => !isAside(lab.id, name)),
    openRouter: fromOpenRouter(openRouter, lab.id).filter(({ name }) => !isAside(lab.id, name)),
  }
  // A lab missing from a feed is the feed's trouble, not every model of its gone.
  if (listed.modelsDev.length === 0 || listed.openRouter.length === 0) {
    problems.push(`${lab.id}: a feed lists none of its models`)
    continue
  }
  const names = new Set([...listed.modelsDev, ...listed.openRouter].map(({ name }) => name))
  const unseen = [...names].filter((name) => !reviewed.leftOut[lab.id].includes(name))
  const { page, pattern } = advice[lab.id]
  const plan = planLab(
    lab,
    {
      ...listed,
      docs: await docsOf(lab, unseen),
      advised: pattern.exec(await read(page))?.[1],
    },
    reviewed,
  )
  changes.push(...plan.changes)
  problems.push(...plan.problems)
}

const was = readFileSync(lineup, 'utf8')
let source = was
for (const change of changes) {
  if (change.kind === 'add') source = addVersion(source, labs, change, change.version)
  else if (change.kind === 'change') source = changeVersion(source, labs, change, change.version)
  else if (change.kind === 'drop') source = dropVersion(source, change, change.version)
  else if (change.kind === 'leave out') reviewed.leftOut[change.lab].push(change.name)
  else if (change.kind === 'advice') reviewed.advised[change.lab] = change.name
}
if (source !== was) writeFileSync(lineup, source)
if (changes.some(({ kind }) => kind === 'leave out' || kind === 'advice'))
  writeFileSync(reviewedFile, `${JSON.stringify(reviewed, null, 2)}\n`)

const what = (change: Change) =>
  'name' in change
    ? change.name
    : `${change.tier} ${change.kind === 'drop' ? change.version : change.version.name}`
const sections = [
  { title: 'Added', kind: 'add' },
  { title: 'Changed', kind: 'change' },
  { title: 'Dropped', kind: 'drop' },
  {
    title: 'New, and left out of the picker',
    kind: 'leave out',
    about: 'Merging leaves them out for good (`reviewed.json`). Add any that belong by hand.',
  },
  {
    title: 'A lab starts people on another model',
    kind: 'advice',
    about: "The picker's own start (`start` in `models.ts`) is unchanged.",
  },
] as const
const report = [
  ...sections.flatMap(({ title, kind, ...rest }) => {
    const found = changes.filter((change) => change.kind === kind)
    if (found.length === 0) return []
    const about = 'about' in rest ? [rest.about, ''] : []
    return [
      `## ${title}`,
      '',
      ...about,
      ...found.map((each) => `- ${what(each)}: ${each.note}`),
      '',
    ]
  }),
  ...(problems.length > 0
    ? ['## Needs a person', '', ...problems.map((problem) => `- ${problem}`), '']
    : []),
].join('\n')
if (process.argv[2]) writeFileSync(process.argv[2], report)
console.log(report || 'The lineup is up to date.')
if (problems.length > 0) process.exitCode = 1
