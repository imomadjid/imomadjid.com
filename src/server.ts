import {
  createServerEntry,
  createStartHandler,
  defaultStreamHandler,
} from '@tanstack/react-start/server'

import { lineupApi } from '#/doohickeys/model-picker/lineup/api'
import type { LineupStub } from '#/doohickeys/model-picker/lineup/api'
import { cardApi, cardPath } from '#/doohickeys/model-picker/lineup/card'
import type { CardStub } from '#/doohickeys/model-picker/lineup/card'
import { lineupPath } from '#/doohickeys/model-picker/lineup/format'
import { tallyApi, tallyPath } from '#/doohickeys/model-picker/tally'
import type { TallyStub } from '#/doohickeys/model-picker/tally'
import { weatherApi, weatherPath } from '#/lib/about/weather-api'
import { withByteRange } from '#/lib/byte-range'
import { sleepApi, sleepPath } from '#/lib/sleep-focus'
import type { SleepStub } from '#/lib/sleep-focus'
import { postmarkApi, postmarkPath } from '#/postmarks/api'
import type { LedgerStub } from '#/postmarks/api'

// The postmark footer's ledger, a Durable Object (wrangler.jsonc binds it as POSTMARKS).
export { PostmarkLedger } from '#/postmarks/ledger-object'
// Sleep Focus's state, a Durable Object (wrangler.jsonc binds it as SLEEP).
export { SleepFocus } from '#/lib/sleep-focus-object'
// The Model Picker's tally of its wheels' clicks, a Durable Object (wrangler.jsonc binds it as
// PICKER_TALLY).
export { PickerTally } from '#/doohickeys/model-picker/tally-object'
// The Model Picker's lineup, which keeps itself current, a Durable Object (wrangler.jsonc binds it
// as MODEL_LINEUP).
export { ModelLineup } from '#/doohickeys/model-picker/lineup/lineup-object'

// A Durable Object's id, which only its namespace reads.
type ObjectId = { toString: () => string }

type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> }
  POSTMARKS: { idFromName: (name: string) => ObjectId; get: (id: ObjectId) => LedgerStub }
  SLEEP: { idFromName: (name: string) => ObjectId; get: (id: ObjectId) => SleepStub }
  PICKER_TALLY: { idFromName: (name: string) => ObjectId; get: (id: ObjectId) => TallyStub }
  MODEL_LINEUP: {
    idFromName: (name: string) => ObjectId
    get: (id: ObjectId) => LineupStub & CardStub
  }
  // The Shortcuts automations' bearer token, a Worker secret; unset, Sleep Focus takes no reports.
  SLEEP_TOKEN?: string
}

// The part of the Workers runtime's execution context the Worker uses.
type Context = { waitUntil: (work: Promise<unknown>) => void }

// Start's own entry, as @tanstack/react-start/server-entry builds it.
const start = createServerEntry({ fetch: createStartHandler(defaultStreamHandler) })

// The preview videos, which wrangler.jsonc routes here ahead of the static assets
// (`run_worker_first`). Workers static assets don't answer byte ranges, and Safari plays video
// only from servers that do. Their names are content-hashed, so they never change in place.
const rangedMedia = /^\/assets\/[^/]+\.(?:webm|mp4)$/

export default {
  async fetch(request: Request, env: Env, context: Context) {
    const { pathname } = new URL(request.url)
    if (pathname === weatherPath)
      return weatherApi(request, {
        cache: await caches.open('about-weather'),
        waitUntil: (work) => context.waitUntil(work),
      })
    if (pathname.startsWith(postmarkPath))
      return postmarkApi(request, env.POSTMARKS.get(env.POSTMARKS.idFromName('ledger')))
    if (pathname === sleepPath || pathname.startsWith(`${sleepPath}/`))
      return sleepApi(request, env.SLEEP.get(env.SLEEP.idFromName('sleep')), env.SLEEP_TOKEN)
    if (pathname === tallyPath)
      return tallyApi(request, env.PICKER_TALLY.get(env.PICKER_TALLY.idFromName('tally')))
    if (pathname === lineupPath || pathname.startsWith(`${lineupPath}/`))
      return lineupApi(request, env.MODEL_LINEUP.get(env.MODEL_LINEUP.idFromName('lineup')), {
        cache: await caches.open('model-lineup'),
        waitUntil: (work) => context.waitUntil(work),
      })
    // Its social card, which wrangler.jsonc routes here ahead of the built-in one.
    if (pathname === cardPath)
      return cardApi(request, env.MODEL_LINEUP.get(env.MODEL_LINEUP.idFromName('lineup')), {
        builtIn: () => env.ASSETS.fetch(request),
        waitUntil: (work) => context.waitUntil(work),
      })
    if (!rangedMedia.test(pathname)) return start.fetch(request)
    const response = await withByteRange(request, await env.ASSETS.fetch(request))
    if (response.ok) response.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
    return response
  },
}
