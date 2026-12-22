// Whether the Sunlit light's drift holds still behind a full-screen dialog. The dialog's backdrop
// blurs the page under an 80% tint, so each frame of the drift costs two passes and a blur of the
// whole screen for next to nothing on it. The light keeps drawing what changes it, a theme change
// for one, since the backdrop is thin enough to show that.
//
// Unlike page-cover.ts, which one open doohickey sets once its solid backdrop hides the page, this
// stops neither the light altogether nor the page's looping animations, and it counts its holders:
// a photo opened from See more holds the light as the overlay under it does, and closing the photo
// leaves the overlay's hold in place.

let holders = 0
const listeners = new Set<() => void>()

const notify = () => {
  for (const listener of listeners) listener()
}

/** Holds the light's drift still until the returned release is called; calling it again is safe. */
export function holdLight() {
  let held = true
  holders += 1
  if (holders === 1) notify()
  return () => {
    if (!held) return
    held = false
    holders -= 1
    if (holders === 0) notify()
  }
}

/** Whether anything holds the light's drift still now. */
export function lightHeld() {
  return holders > 0
}

/** Calls `listener` as the first hold is taken and the last released; returns the unsubscribe. */
export function onLightHold(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
