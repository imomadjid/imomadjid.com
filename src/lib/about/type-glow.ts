// The charge of the glow-in-the-dark ink on “lasting impression”
// (src/components/about/type/lasting-impression.tsx). It charges on the light wall and spends its
// glow on the dark one. Charging is quick at first and then a trickle, as a phone's is: half full
// in about four seconds, four fifths in ten. On the dark wall the glow halves every twelve, and
// never dies out: a faint charge stays, so the phrase is never duller than the text round it.

const chargeTau = 6
const glowHalfLife = 12
const glowFloor = 0.3
/** The ink has seen some light before the visitor came, so there is a glow to find at once. */
export const arrivesWith = 0.4

/** The charge's clock: `level` as it was at `at` (ms), on the dark wall or not. */
export type Ink = { level: number; at: number; dark: boolean; started: boolean }

export const freshInk = (): Ink => ({ level: arrivesWith, at: 0, dark: false, started: false })

/** How charged `ink` is at `now` (ms), 0 to 1. */
export function chargeAt(ink: Ink, now: number) {
  if (!ink.started) return ink.level
  const seconds = Math.max(0, now - ink.at) / 1000
  return ink.dark
    ? Math.max(glowFloor, ink.level * 2 ** (-seconds / glowHalfLife))
    : 1 - (1 - ink.level) * Math.exp(-seconds / chargeTau)
}

/** Notes that the wall has turned (or not) at `now`: the charge carries on from where it is. */
export function turn(ink: Ink, dark: boolean, now: number): Ink {
  return { level: chargeAt(ink, now), at: now, dark, started: true }
}

/** The charge as the tooltip shows it, a whole percentage. */
export const percentOf = (level: number) => Math.round(Math.min(1, Math.max(0, level)) * 100)
