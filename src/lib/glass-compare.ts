// The Pseudo Glass essay's comparison (src/components/glass-compare.tsx): Control Center-style
// modules laid out exactly as tools/glass-compare's SwiftUI fixture lays them out in the iOS 27
// simulator, so the CSS half's glass lands on the capture's to the point. The sizes follow an
// iOS 27 Control Center screenshot: 70 pt modules 15 pt apart on a 402 pt wide iPhone.

export type CompareStageName = 'phone' | 'desktop'

export type CompareStage = {
  /** The stage's size in points, the capture's size at 1x. */
  width: number
  height: number
  /** A round module's diameter, and the gap between modules. */
  unit: number
  gap: number
}

export const compareStages = {
  // The top of the iPhone 18 Pro's wallpaper, captured on an iPhone 18 Pro at 3x.
  phone: { width: 362, height: 320, unit: 70, gap: 15 },
  // The top right of the MacBook Pro's, captured on a 13-inch iPad Pro at 2x.
  desktop: { width: 544, height: 340, unit: 76, gap: 16 },
} satisfies Record<CompareStageName, CompareStage>

export type CompareModule = { x: number; y: number; width: number; height: number }

/**
 * The modules' rects in stage points: four columns, two round buttons over the Focus pill, two
 * tall sliders beside them, then a row of four round buttons, the grid centred on the stage.
 * Every module is a capsule, so its corner radius is half its shorter side.
 */
export function moduleLayout({ width, height, unit, gap }: CompareStage): CompareModule[] {
  const gridWidth = unit * 4 + gap * 3
  const gridHeight = unit * 3 + gap * 2
  const left = (width - gridWidth) / 2
  const top = (height - gridHeight) / 2
  const column = (index: number) => left + index * (unit + gap)
  const row = (index: number) => top + index * (unit + gap)
  const tall = unit * 2 + gap
  return [
    { x: column(0), y: row(0), width: unit, height: unit },
    { x: column(1), y: row(0), width: unit, height: unit },
    { x: column(0), y: row(1), width: tall, height: unit },
    { x: column(2), y: row(0), width: unit, height: tall },
    { x: column(3), y: row(0), width: unit, height: tall },
    ...[0, 1, 2, 3].map((index) => ({ x: column(index), y: row(2), width: unit, height: unit })),
  ]
}
