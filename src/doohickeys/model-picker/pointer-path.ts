/**
 * How a hand moves a pointer from one place to another, for the pointer that plays the picker's
 * demos (the homepage card's, `demo-pointer.ts`, and the dev tools' video).
 */

export type Point = { x: number; y: number }

/** Minimum jerk, 0 to 1 with no speed at either end: how a hand reaches. */
export const smooth = (u: number) => {
  const v = Math.min(Math.max(u, 0), 1)
  return v * v * v * (10 + v * (-15 + 6 * v))
}

/**
 * Where a move from `from` to `to` has the pointer at `u` of the way (0 to 1): a reach that speeds
 * up early and slows long into its end, bowed to one side as a wrist's arc, a few px past the
 * target and back, as a hand lands.
 */
export function movePoint(
  from: Point,
  to: Point,
  u: number,
  { bow, overshoot }: { bow: number; overshoot: number },
): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6) return to
  const along = { x: dx / length, y: dy / length }
  const past = { x: to.x + along.x * overshoot, y: to.y + along.y * overshoot }
  const reach = overshoot > 0 ? 0.84 : 1
  if (u >= 1) return to
  if (u >= reach) {
    const back = smooth((u - reach) / (1 - reach))
    return { x: past.x + (to.x - past.x) * back, y: past.y + (to.y - past.y) * back }
  }
  const s = smooth(Math.pow(u / reach, 0.82))
  const side = bow * length * Math.sin(Math.PI * s)
  return {
    x: from.x + (past.x - from.x) * s - along.y * side,
    y: from.y + (past.y - from.y) * s + along.x * side,
  }
}
