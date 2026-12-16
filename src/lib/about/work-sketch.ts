import { generator } from '#/lib/seeded-random'

import { logoStrokes } from './work-logo-strokes'

// The pen's drawings in the Work paragraph, as path data: each company pill's quick ballpoint
// sketch of itself (its outline in two passes, a loose trace of its logo, a scribble for its
// name), and the wavering strokes of the timeline under “before, during, and after”. Seeded, so
// a drawing is the same on every visit.

type Point = [number, number]
type SketchCompany = keyof typeof logoStrokes

const round = (value: number) => Number(value.toFixed(2))

/** A smooth path through every one of `points` (Catmull-Rom as cubic Béziers). */
function smoothPath(points: readonly Point[]) {
  if (points.length < 2) return ''
  let d = `M${round(points[0][0])} ${round(points[0][1])}`
  for (let index = 0; index < points.length - 1; index++) {
    const p0 = points[index - 1] ?? points[index]
    const p1 = points[index]
    const p2 = points[index + 1]
    const p3 = points[index + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(p2[0])} ${round(p2[1])}`
  }
  return d
}

/** A point on a w x h stadium's outline, grown by `grow`, `t` turns round from its left end's middle. */
function stadium(w: number, h: number, t: number, grow: number): Point {
  const r = h / 2 + grow
  const straight = w - h
  const arc = Math.PI * r
  const perimeter = 2 * straight + 2 * arc
  let s = (((t % 1) + 1) % 1) * perimeter
  const cy = h / 2
  // The left end's upper half, the top, the right end, the bottom and the left end's lower half.
  if (s < arc / 2) {
    const a = Math.PI + s / r
    return [h / 2 + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  s -= arc / 2
  if (s < straight) return [h / 2 + s, cy - r]
  s -= straight
  if (s < arc) {
    const a = -Math.PI / 2 + s / r
    return [w - h / 2 + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  s -= arc
  if (s < straight) return [w - h / 2 - s, cy + r]
  s -= straight
  const a = Math.PI / 2 + s / r
  return [h / 2 + r * Math.cos(a), cy + r * Math.sin(a)]
}

/** Where the pill sets its logo: 10px in, 16px square, centred on its height. */
const LOGO_LEFT = 10
/** Where the name starts, after the logo and its gap, and how far short of the end it stops. */
const LABEL_LEFT = 32
const LABEL_RIGHT = 11

export type PillSketch = { outline: [string, string]; logo: string[]; label: string }

/** The pen's sketch of `company`'s w x h pill, in the pill's own pixels. */
export function pillSketch(company: SketchCompany, w: number, h: number, seed: number): PillSketch {
  const random = generator(seed)
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount
  // One pass round the outline, from `from` to `to` turns, drifting off it as a hand does.
  const pass = (from: number, to: number, grow: number) => {
    const points: Point[] = []
    const steps = 34
    let drift = 0
    for (let index = 0; index <= steps; index++) {
      drift = (drift + jitter(0.35)) * 0.85
      const [x, y] = stadium(w, h, from + ((to - from) * index) / steps, grow + drift)
      points.push([x + jitter(0.25), y + jitter(0.25)])
    }
    return smoothPath(points)
  }
  // The logo, loosely: its real outlines with a hand's wander in them.
  const top = (h - 16) / 2
  const logo = logoStrokes[company].map((stroke) => {
    let driftX = 0
    let driftY = 0
    const points: Point[] = []
    for (let index = 0; index < stroke.length; index += 2) {
      driftX = (driftX + jitter(0.22)) * 0.8
      driftY = (driftY + jitter(0.22)) * 0.8
      points.push([
        LOGO_LEFT + stroke[index] + driftX + jitter(0.12),
        top + stroke[index + 1] + driftY + jitter(0.12),
      ])
    }
    return smoothPath(points)
  })
  // The name: a zig-zag scribble along the line.
  const zig: Point[] = []
  const end = w - LABEL_RIGHT
  const count = Math.max(4, Math.round((end - LABEL_LEFT) / 7))
  for (let index = 0; index <= count; index++) {
    const x = LABEL_LEFT + ((end - LABEL_LEFT) * index) / count + jitter(0.8)
    zig.push([x, h / 2 + (index % 2 ? 3.4 : -3.4) + jitter(0.8)])
  }
  return { outline: [pass(0.03, 0.985, 0.8), pass(0.58, 1.2, 1.7)], logo, label: smoothPath(zig) }
}

/** A straight stroke from `from` to `to`, wavering by up to `wobble` px across it. */
export function wobbleLine(from: Point, to: Point, seed: number, wobble = 0.5, segments = 4) {
  const random = generator(seed)
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy) || 1
  const nx = -dy / length
  const ny = dx / length
  const points: Point[] = []
  for (let index = 0; index <= segments; index++) {
    const t = index / segments
    const end = index === 0 || index === segments
    const off = (random() * 2 - 1) * wobble * (end ? 0.3 : 1)
    points.push([from[0] + dx * t + nx * off, from[1] + dy * t + ny * off])
  }
  return smoothPath(points)
}
