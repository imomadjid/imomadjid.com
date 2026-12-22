import { useSyncExternalStore } from 'react'

import { firstPick, named, pickNamed } from '#/doohickeys/model-picker/models'
import type { NamedPick, Pick } from '#/doohickeys/model-picker/models'
import { pickKey as key } from '#/doohickeys/model-picker/pick-script'

/**
 * The model last picked, shared by every picker on the page and kept in this browser, so the
 * homepage card shows what was picked in the open doohickey, and the two match as it flies between
 * them (Imo: "Make whatever the last selection is basically the same thing that's in the landing
 * thumbnail"). The prerendered page, and a first visit, show `firstPick`. A pick other than that is
 * kept by name under `pickKey`, so a model joining the lists doesn't turn it into its neighbour, and the head's `PICK_SCRIPT` checks to hide the pill until hydration.
 */
const listeners = new Set<() => void>()
let last: Pick | undefined

/**
 * A kept pick, if it still names a model in `labs` (the lists change with new models). One that
 * doesn't is dropped, as are those kept by place in the lists, as they were until December 2026.
 */
function read(): Pick {
  try {
    // SAFETY: only `setLastPick` writes the key; `pickNamed` checks each name against `labs`.
    const kept = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<NamedPick> | null
    if (!kept) return firstPick
    const pick = pickNamed(kept)
    if (!pick) localStorage.removeItem(key)
    return pick ?? firstPick
  } catch {
    return firstPick
  }
}

const snapshot = () => (last ??= read())
const serverSnapshot = () => firstPick
/** Whether a pick should hide the prerendered pill until hydration: anything but `firstPick`. */
const kept = (pick: Pick) =>
  pick.lab !== firstPick.lab ||
  pick.tier !== firstPick.tier ||
  pick.version !== firstPick.version ||
  pick.effort !== firstPick.effort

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

export const useLastPick = () => useSyncExternalStore(subscribe, snapshot, serverSnapshot)

export function setLastPick(pick: Pick) {
  try {
    if (kept(pick)) localStorage.setItem(key, JSON.stringify(named(pick)))
    else localStorage.removeItem(key)
  } catch {
    // Storage off (a private window's quota, a blocked site): the pick still holds for the page.
  }
  showPick(pick)
}

/**
 * Shows `pick` everywhere for this visit without keeping it: the homepage card's demo picks, which
 * the open doohickey starts from as the card flies open, but a reload forgets for the visitor's own.
 */
export function showPick(pick: Pick) {
  last = pick
  for (const listener of listeners) listener()
}
