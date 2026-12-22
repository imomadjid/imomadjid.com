// The Model Picker's lineup, kept current by itself (keeper.ts). src/server.ts routes it here:
//
//   GET /api/model-picker/lineup          { labs }
//   GET /api/model-picker/lineup/status   how each source last went, and what's being held back
//
// The page has a lineup built in and shows that when this can't answer.
import { lineupPath } from './format'
import type { keeper } from './keeper'

type Keeper = ReturnType<typeof keeper>

/** The Durable Object's methods as the Worker calls them over RPC. */
export type LineupStub = {
  read: () => ReturnType<Keeper['read']>
  status: () => ReturnType<Keeper['status']>
}

export async function lineupApi(request: Request, store: LineupStub) {
  if (request.method !== 'GET')
    return new Response(null, { status: 405, headers: { Allow: 'GET' } })
  const { pathname } = new URL(request.url)
  if (pathname === `${lineupPath}/status`)
    return Response.json(await store.status(), { headers: { 'Cache-Control': 'no-store' } })
  if (pathname !== lineupPath) return Response.json({ error: 'not found' }, { status: 404 })
  // Looked at twice a day, so a visitor's browser may keep it a while.
  return Response.json(await store.read(), { headers: { 'Cache-Control': 'public, max-age=600' } })
}
