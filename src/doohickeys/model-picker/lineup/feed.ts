/**
 * OpenRouter's public list of models: a second opinion on what the labs' docs say, and the source of
 * the levels and defaults they don't. It resells retired models and gets some defaults wrong, so it
 * never decides what's current (`settle.ts`).
 */
import type { LabId } from '#/doohickeys/model-picker/models'

import { effortOf, effortsOf } from './efforts'
import type { Said } from './efforts'
import { nameOf } from './names'
import type { Name } from './names'

export const feedUrl = 'https://openrouter.ai/api/v1/models'

/** What it calls each lab. */
const makers = {
  openai: ['openai'],
  claude: ['anthropic'],
  gemini: ['google'],
  grok: ['x-ai', 'xai', 'spacexai'],
} as const satisfies Record<LabId, readonly string[]>

export type Listed = Name & Said
export type Feed = Record<LabId, readonly Listed[]>

export type OpenRouter = {
  data?: readonly {
    id?: string
    architecture?: { output_modalities?: readonly string[] | null } | null
    reasoning?: {
      supported_efforts?: readonly string[] | null
      default_effort?: string | null
    } | null
  }[]
}

function listed(answer: OpenRouter, lab: LabId): Listed[] {
  const found = new Map<string, Listed>()
  for (const { id = '', architecture, reasoning } of answer.data ?? []) {
    const [maker, model = ''] = id.split('/')
    const name = nameOf(lab, model)
    if (!name || !makers[lab].some((each) => each === maker) || model.includes(':')) continue
    if (architecture?.output_modalities?.join() !== 'text') continue
    // Its "none" is thinking switched off, which only some labs count as a level.
    const efforts = effortsOf(
      (reasoning?.supported_efforts ?? []).filter((word) => word !== 'none'),
    )
    found.set(`${name.tier} ${name.version}`, {
      ...name,
      efforts: efforts.length > 0 ? efforts : undefined,
      effort: effortOf(reasoning?.default_effort),
    })
  }
  return [...found.values()]
}

/** Each lab's models, or undefined if the answer no longer reads as it did. */
export function readFeed(answer: OpenRouter): Feed | undefined {
  const feed = {
    openai: listed(answer, 'openai'),
    claude: listed(answer, 'claude'),
    gemini: listed(answer, 'gemini'),
    grok: listed(answer, 'grok'),
  } satisfies Feed
  return Object.values(feed).some((models) => models.length > 0) ? feed : undefined
}
