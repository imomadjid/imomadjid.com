// The Pseudo Glass essay's comparison (src/doohickeys/pseudo-glass/glass-compare.tsx): the iOS 27 Photos
// viewer's controls laid out exactly as tools/glass-compare's SwiftUI fixture lays them out in
// the simulator, so the CSS half's glass lands on the capture's to the point. The sizes are
// Photos' own, measured in the simulator on a 402 pt wide iPhone; the figure pulls its top and
// bottom bars together around the photo.

export type CompareStageName = 'phone' | 'desktop'

export type CompareStage = {
  /** The stage's size in points, the capture's size at 1x. */
  width: number
  height: number
  /** How much larger than Photos' own the controls are drawn. */
  scale: number
}

export const compareStages = {
  // Captured on an iPhone 18 Pro at 3x.
  phone: { width: 362, height: 320, scale: 1 },
  // Captured on a 13-inch iPad Pro at 2x, the controls a little larger in the wider frame.
  desktop: { width: 544, height: 340, scale: 1.1 },
} satisfies Record<CompareStageName, CompareStage>

export type CompareControl = { x: number; y: number; width: number; height: number }

/**
 * The controls' rects in stage points: along the top, a 44 pt back button 16 pt in, a 160 pt
 * title capsule in the middle and a 44 pt more button; along the bottom, a 48 pt share button
 * 28 pt in, a 162.3 pt capsule of heart, info and adjust in the middle and a 48 pt trash button.
 * Both bars sit 16 pt in from the stage's edge. Every control is a capsule, so its corner radius
 * is half its shorter side.
 */
export function photosLayout({ width, height, scale: k }: CompareStage): CompareControl[] {
  const top = 16 * k
  const bottom = height - (16 + 48) * k
  const middle = (size: number) => (width - size * k) / 2
  return [
    { x: 16 * k, y: top, width: 44 * k, height: 44 * k },
    { x: middle(160), y: top, width: 160 * k, height: 44 * k },
    { x: width - 60 * k, y: top, width: 44 * k, height: 44 * k },
    { x: 28 * k, y: bottom, width: 48 * k, height: 48 * k },
    { x: middle(162.3), y: bottom, width: 162.3 * k, height: 48 * k },
    { x: width - 76 * k, y: bottom, width: 48 * k, height: 48 * k },
  ]
}
