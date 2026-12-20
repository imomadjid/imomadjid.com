// The Model Picker's tally: how many times, across everyone, its wheels have clicked on to a row,
// for the essay's last paragraph. src/server.ts routes it here:
//
//   GET  /api/picker-tally   the counts
//   POST /api/picker-tally   { lab, model, effort }: clicks to add, a batch from one page; answers
//                            with the counts after them
//
// The counts live in one Durable Object for the site (tally-object.ts, bound as PICKER_TALLY), a
// separate one for the dev site. A count only goes up.

export const tallyPath = '/api/picker-tally'

/** The wheels counted: the model is the tier and the version wheels together. */
export const tallyKeys = ['lab', 'model', 'effort'] as const
export type TallyKey = (typeof tallyKeys)[number]
export type Tally = { lab: number; model: number; effort: number }

export const emptyTally = { lab: 0, model: 0, effort: 0 } satisfies Tally

/**
 * The most clicks one batch may add to a wheel. A page sends a batch every couple of seconds at
 * most, and a long flick clicks a few dozen rows, so this only stops a forged batch from adding
 * millions.
 */
export const mostPerBatch = 300

/**
 * A batch as sent, read leniently: each wheel's clicks a whole number from 0 to `mostPerBatch`,
 * a missing wheel none; null if any is not a number.
 */
export function readBatch(sent: Partial<Tally> | null): Tally | null {
  if (!sent) return null
  const batch = { ...emptyTally }
  for (const key of tallyKeys) {
    const clicks = sent[key] ?? 0
    if (!Number.isFinite(clicks)) return null
    batch[key] = Math.min(Math.max(Math.trunc(clicks), 0), mostPerBatch)
  }
  return batch
}

/** The counts after adding a batch. */
export function addTo(tally: Tally | undefined, batch: Tally): Tally {
  const base = tally ?? emptyTally
  return {
    lab: base.lab + batch.lab,
    model: base.model + batch.model,
    effort: base.effort + batch.effort,
  }
}

/** The Durable Object's methods as the Worker calls them over RPC. */
export type TallyStub = {
  read: () => Promise<Tally | undefined>
  add: (batch: Tally) => Promise<Tally>
}

function json(body: Tally | { error: string }, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function tallyApi(request: Request, store: TallyStub) {
  if (request.method === 'GET') return json((await store.read()) ?? emptyTally)
  if (request.method !== 'POST') return json({ error: 'GET or POST' }, 405)
  let sent: Partial<Tally> | null
  try {
    // SAFETY: what a page sends (tally-client.ts); readBatch checks each count.
    sent = (await request.json()) as Partial<Tally> | null
  } catch {
    return json({ error: 'not JSON' }, 400)
  }
  const batch = readBatch(sent)
  if (!batch) return json({ error: 'not a batch' }, 400)
  return json(await store.add(batch))
}
