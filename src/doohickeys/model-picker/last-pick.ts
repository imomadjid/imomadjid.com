import { useSyncExternalStore } from 'react'

import { lineupPath, readLineup } from '#/doohickeys/model-picker/lineup/format'
import type { Sent } from '#/doohickeys/model-picker/lineup/format'
import {
  describe,
  firstOf,
  firstPick,
  labs,
  named,
  nearest,
  pickNamed,
} from '#/doohickeys/model-picker/models'
import type { Lineup, NamedPick, Pick } from '#/doohickeys/model-picker/models'
import { movedKey, pickKey } from '#/doohickeys/model-picker/pick-script'

/**
 * The model last picked, shared by every picker on the page and kept in this browser, so the
 * homepage card shows what was picked in the open doohickey, and the two match as it flies between
 * them (Imo: "Make whatever the last selection is basically the same thing that's in the landing
 * thumbnail"). The prerendered page shows `firstPick`; a first visit, the lineup's own first pick.
 * A pick other than that is kept by name under `pickKey`, so a model joining the lists doesn't turn
 * it into its neighbour, and the head's `PICK_SCRIPT` hides the pill until hydration.
 *
 * The lineup is the live one (`lineup/`), as this browser last had it, or the built-in one. A newer
 * one is asked for once a page is idle, and taken up only while no picker is open.
 */
const listeners = new Set<() => void>()
let last: Pick | undefined
/** Whether `last` was picked on this page, by a hand or the card's demo. */
let picked = false
const lineupKey = 'model-picker:lineup'

function stored<Value>(key: string): Value | null {
  try {
    // SAFETY: only this file writes the keys, and every value read is checked before it's used.
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Value | null
  } catch {
    return null
  }
}
function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage off (a private window's quota, a blocked site): it still holds for the page.
  }
}

/**
 * The kept pick in `lineup`. One whose model it hasn't got is left where it is until the live
 * lineup is in (`live`), which may have it; only then does it go to the nearest there is.
 */
function read(lineup: Lineup, live: boolean): Pick {
  const kept = stored<Partial<NamedPick>>(pickKey)
  if (!kept) return firstOf(lineup)
  const pick = pickNamed(lineup, kept)
  if (pick || !live) return pick ?? firstOf(lineup)
  store(pickKey, null)
  return nearest(lineup, kept)
}

const snapshot = () => (last ??= read(readLineup(stored<Sent>(lineupKey)) ?? labs, false))
const serverSnapshot = () => firstPick

/** False on the server and through hydration, true once the client has rendered its own pick. */
export const useHydrated = () => useSyncExternalStore(subscribe, hydrated, unhydrated)
const hydrated = () => true
const unhydrated = () => false

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function show(pick: Pick) {
  last = pick
  for (const listener of listeners) listener()
}

export const useLastPick = () => useSyncExternalStore(subscribe, snapshot, serverSnapshot)

export function setLastPick(pick: Pick) {
  // The lineup's own first pick isn't kept, so whoever is on it moves on with it.
  const first = describe(pick) === describe(firstOf(pick.labs))
  store(pickKey, first ? null : JSON.stringify(named(pick)))
  showPick(pick)
}

/**
 * Shows `pick` everywhere for this visit without keeping it: the homepage card's demo picks, which
 * the open doohickey starts from as the card flies open, but a reload forgets for the visitor's own.
 */
export function showPick(pick: Pick) {
  picked = true
  show(pick)
}

/** How many pickers are open or closing, and the lineup waiting for them. */
let open = 0
let waiting: Lineup | undefined
/** How long a picker takes to close, with room to spare, ms. */
const closing = 1000

function takeUp() {
  if (open > 0 || !waiting) return
  const lineup = waiting
  waiting = undefined
  const now = snapshot()
  if (JSON.stringify(now.labs) === JSON.stringify(lineup)) return
  show(picked ? nearest(lineup, named(now)) : read(lineup, true))
}

/** Keeps the lineup as it is while a picker is open; call what it returns once it has closed. */
export function holdLineup() {
  open += 1
  return () => {
    setTimeout(() => {
      open -= 1
      takeUp()
    }, closing)
  }
}

/** Takes up a lineup as soon as no picker is open, and keeps it for this browser's next visit. */
export function offerLineup(lineup: Lineup) {
  store(lineupKey, JSON.stringify({ labs: lineup }))
  store(movedKey, describe(firstOf(lineup)) === describe(firstPick) ? null : '1')
  waiting = lineup
  takeUp()
}

let asked = false
/** Asks for the live lineup, once a page, when the browser has nothing better to do. */
export function followLineup() {
  if (asked) return
  asked = true
  const ask = async () => {
    try {
      const response = await fetch(lineupPath)
      if (!response.ok) return
      // SAFETY: the site's own answer, which `readLineup` checks throughout.
      const lineup = readLineup((await response.json()) as Sent)
      if (lineup) offerLineup(lineup)
    } catch {
      // Out of reach: the lineup there is does.
    }
  }
  // Safari has no requestIdleCallback.
  if ('requestIdleCallback' in window) requestIdleCallback(() => void ask(), { timeout: 5000 })
  else setTimeout(() => void ask(), 1500)
}
