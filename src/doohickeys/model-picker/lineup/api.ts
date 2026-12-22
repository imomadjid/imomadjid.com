// The Model Picker's lineup, kept current by itself (keeper.ts). src/server.ts routes it here:
//
//   GET /api/model-picker/lineup          { labs, checkedAt, changedAt }
//   GET /api/model-picker/lineup/status   how each source last went, and what's being held back
//   GET /api/model-picker/lineup/rehearse?lab=grok   the dev site only: a language model's reading of
//                                         a lab's page, as when its own reader fails
//
// The page has a lineup built in and shows that when this can't answer.
import { labs } from '#/doohickeys/model-picker/models'
import type { LabId } from '#/doohickeys/model-picker/models'

import { lineupPath } from './format'
import type { keeper } from './keeper'

type Keeper = ReturnType<typeof keeper>

/** The Durable Object's methods as the Worker calls them over RPC. */
export type LineupStub = {
  read: () => ReturnType<Keeper['read']>
  status: () => ReturnType<Keeper['status']>
  rehearse: (id: LabId) => ReturnType<Keeper['rehearse']>
}

/** How long an answer is good for, s: the lineup is looked at twice a day. */
const fresh = 600

type Means = {
  cache: Pick<Cache, 'match' | 'put'>
  /** Lets an answer be stored after the response has gone. */
  waitUntil: (work: Promise<unknown>) => void
}

export async function lineupApi(request: Request, store: LineupStub, { cache, waitUntil }: Means) {
  if (request.method !== 'GET')
    return new Response(null, { status: 405, headers: { Allow: 'GET' } })
  const { pathname, searchParams } = new URL(request.url)
  try {
    if (pathname === `${lineupPath}/status`)
      return Response.json(await store.status(), { headers: { 'Cache-Control': 'no-store' } })
    if (import.meta.env.DEV_TOOLS && pathname === `${lineupPath}/rehearse`) {
      const lab = labs.find(({ id }) => id === searchParams.get('lab'))
      return Response.json(lab ? await store.rehearse(lab.id) : { error: 'no such lab' }, {
        headers: { 'Cache-Control': 'no-store' },
      })
    }
    if (pathname !== lineupPath) return Response.json({ error: 'not found' }, { status: 404 })
    const key = new Request(new URL(lineupPath, request.url))
    const held = await cache.match(key)
    if (held) return held
    const answer = Response.json(await store.read(), {
      headers: { 'Cache-Control': `public, max-age=${fresh}` },
    })
    waitUntil(cache.put(key, answer.clone()))
    return answer
  } catch {
    return Response.json(
      { error: 'unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
