import { useSyncExternalStore } from 'react'

import { firstPick, labs } from '#/doohickeys/model-picker/models'
import type { Pick } from '#/doohickeys/model-picker/models'
import { pickKey as key } from '#/doohickeys/model-picker/pick-script'

/**
 * The model last picked, shared by every picker on the page and kept in this browser, so the
 * homepage card shows what was picked in the open doohickey, and the two match as it flies between
 * them (Imo: "Make whatever the last selection is basically the same thing that's in the landing
 * thumbnail"). The prerendered page, and a first visit, show `firstPick`. A pick other than that is
 * kept under `pickKey`, which the head's `PICK_SCRIPT` checks to hide the pill until hydration.
 */
const listeners = new Set<() => void>()
let last: Pick | undefined

/** A kept pick, if it still names a model in `labs` (the lists change with new models). */
function read(): Pick {
  try {
    // SAFETY: only `setLastPick` writes the key; each field is checked against `labs` below.
    const kept = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Pick> | null
    if (!kept) return firstPick
    const { lab = -1, tier = -1, version = -1, effort = -2 } = kept
    const efforts = labs[lab]?.tiers[tier]?.versions[version]?.efforts
    if (!efforts || effort < -1 || effort >= efforts.length) return firstPick
    return { lab, tier, version, effort }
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
  last = pick
  try {
    if (kept(pick)) localStorage.setItem(key, JSON.stringify(pick))
    else localStorage.removeItem(key)
  } catch {
    // Storage off (a private window's quota, a blocked site): the pick still holds for the page.
  }
  for (const listener of listeners) listener()
}

/**
 * Shows `pick` everywhere for this visit without keeping it: the homepage card's demo picks, which
 * the open doohickey starts from as the card flies open, but a reload forgets for the visitor's own.
 */
export function showPick(pick: Pick) {
  last = pick
  for (const listener of listeners) listener()
}
