import { useSyncExternalStore } from 'react'

import { tallyKeys, tallyPath } from './tally'
import type { Tally, TallyKey } from './tally'

// The tally as the essay shows it: everyone's clicks as the server last counted them, plus this
// page's own, which show at once and go to the server in batches. Read once something shows it,
// again when the tab comes back into view, and every 15 seconds while it's in view.

const pollEvery = 15_000
/** How long after a click its batch waits for more before it's sent. */
const batchAfter = 1_500

/** The counts the server last answered with, or null before it has. */
let counted: Tally | null = null
/** Clicks not yet sent, and sent but not yet counted in `counted`. */
let pending: Tally = { lab: 0, model: 0, effort: 0 }
let sending: Tally = { lab: 0, model: 0, effort: 0 }
let inFlight = 0
let shown: Tally | null = null
let batchTimer: ReturnType<typeof setTimeout> | undefined
let pollTimer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

function publish() {
  shown = counted && {
    lab: counted.lab + sending.lab + pending.lab,
    model: counted.model + sending.model + pending.model,
    effort: counted.effort + sending.effort + pending.effort,
  }
  for (const listener of listeners) listener()
}

/** Takes the server's counts, never going back on what's shown already. */
function take(next: Tally) {
  counted = counted
    ? {
        lab: Math.max(counted.lab, next.lab),
        model: Math.max(counted.model, next.model),
        effort: Math.max(counted.effort, next.effort),
      }
    : next
  publish()
}

/** The counts in an answer from the tally's API, or null if it isn't one. */
async function readCounts(response: Response) {
  if (!response.ok) return null
  // SAFETY: a 200 from the tally's API is a Tally (tally.ts); each count is checked.
  const counts = (await response.json()) as Partial<Tally> | null
  return counts && tallyKeys.every((key) => Number.isFinite(counts[key]))
    ? { lab: Number(counts.lab), model: Number(counts.model), effort: Number(counts.effort) }
    : null
}

async function refresh() {
  // A read that crosses a batch in flight can't say whether it counted it: wait for the batch.
  if (inFlight) return
  try {
    const counts = await readCounts(await fetch(tallyPath, { cache: 'no-store' }))
    if (counts && !inFlight) take(counts)
  } catch {
    // Offline or the request failed: keep what we had, and try again on the next poll.
  }
}

async function send() {
  batchTimer = undefined
  if (!tallyKeys.some((key) => pending[key] > 0)) return
  const batch = pending
  pending = { lab: 0, model: 0, effort: 0 }
  for (const key of tallyKeys) sending[key] += batch[key]
  inFlight++
  try {
    const response = await fetch(tallyPath, {
      method: 'POST',
      body: JSON.stringify(batch),
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
    })
    const counts = await readCounts(response)
    for (const key of tallyKeys) sending[key] -= batch[key]
    if (counts) take(counts)
    else publish()
  } catch {
    // Not counted: put the batch back, to go with the next.
    for (const key of tallyKeys) {
      sending[key] -= batch[key]
      pending[key] += batch[key]
    }
  } finally {
    inFlight--
  }
}

/** Sends what's waiting at once, as the page is hidden or left. */
function sendNow() {
  if (document.visibilityState !== 'hidden') return
  clearTimeout(batchTimer)
  void send()
}

let leaving = false

function listenForLeaving() {
  if (leaving) return
  leaving = true
  document.addEventListener('visibilitychange', sendNow)
}

/** Counts one click of a wheel on to a row, from the picker on the open page. */
export function countClick(key: TallyKey) {
  listenForLeaving()
  pending[key]++
  publish()
  clearTimeout(batchTimer)
  batchTimer = setTimeout(() => void send(), batchAfter)
}

function onVisibility() {
  if (document.visibilityState === 'visible') void refresh()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  listenForLeaving()
  if (listeners.size === 1) {
    void refresh()
    document.addEventListener('visibilitychange', onVisibility)
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, pollEvery)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    document.removeEventListener('visibilitychange', onVisibility)
    clearInterval(pollTimer)
  }
}

/** Everyone's clicks of the picker's wheels, this page's included; null until the server answers. */
export function useTally() {
  return useSyncExternalStore(
    subscribe,
    () => shown,
    () => null,
  )
}
