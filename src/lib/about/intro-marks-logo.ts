import type { MarkLetter } from './intro-marks-logo-letters'

// The name as its own logo, and back, in the text's own colour. The “imo” mark is three lines, a
// capsule, a rounded rectangle and a circle, and each is one letter: the capsule folds shut into
// the I's stem; the rectangle opens at the middle of its floor, which draws back into the feet as
// the top sinks into two arches and the middle stem grows down between them; and the circle
// settles into the o. A letter here is a line too, its centre-line, as wide at every point as the
// letter is there, so the whole turn is one pen line changing shape: nothing fills in, flips or
// crosses itself, and every frame on the way reads as the letters forming.

/** Allo's units per em. */
const UPEM = 2048
/** The mark's box in its own units, and its line's width there for the weight of the text. */
export const MARK = { width: 152, height: 68, line: 8.4 }
/** The mark's height in em: its width then comes to the name's, near enough. */
export const MARK_HEIGHT = 0.76
/** The middle of a capital above the baseline, in em, where the mark is centred. */
export const CAP_MIDDLE = 745 / UPEM

export type MorphLine = {
  /** Each point as the mark and as the letter (x, y, x, y), and the line's width at it. */
  from: number[]
  to: number[]
  widthFrom: number
  widthTo: number[]
  lead: readonly number[] | undefined
  open: boolean
}

/**
 * Where the browser set the name, in pixels from its box's top left: the left edge of each letter
 * and the right edge of the last (`origins`), the baseline, and the font size.
 */
type NameMetrics = { origins: number[]; baseline: number; fontSize: number }

/**
 * Each of the mark's lines and its letter's (`letters`, from ./intro-marks-logo-letters.ts, which
 * the page loads apart, as the turn needs it), in the name's own pixels.
 */
export function buildLines(
  { origins, baseline, fontSize }: NameMetrics,
  letters: readonly MarkLetter[],
): MorphLine[] {
  const unit = fontSize / UPEM
  const scale = (MARK_HEIGHT * fontSize) / MARK.height
  const width = (origins[3] ?? 0) - (origins[0] ?? 0)
  const left = (origins[0] ?? 0) + (width - MARK.width * scale) / 2
  const top = baseline - CAP_MIDDLE * fontSize - (MARK.height * scale) / 2
  return letters.map((pair, index) => {
    const origin = origins[index] ?? 0
    return {
      from: pair.mark.map((value, at) => (at % 2 ? top : left) + value * scale),
      to: pair.letter.map((value, at) =>
        at % 2 ? baseline - value * unit : origin + value * unit,
      ),
      widthFrom: MARK.line * scale,
      widthTo: pair.width.map((value) => value * unit),
      lead: pair.lead,
      open: pair.open ?? false,
    }
  })
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t
const n = (value: number) => value.toFixed(3)

/** A point that leads is further along the turn than the rest, by an ease out. */
const ahead = (t: number) => 1 - (1 - t) ** 2

/**
 * The line at `t` (0 the mark, 1 the letter) as a shape to fill: a disc at every point and a band
 * to the next, so its width can differ from point to point, which a stroke's can't. All are wound
 * one way, so a nonzero fill is their union.
 */
export function ribbon({ from, to, widthFrom, widthTo, lead, open }: MorphLine, t: number) {
  const early = ahead(t) - t
  const count = widthTo.length
  const xs: number[] = []
  const ys: number[] = []
  const radii: number[] = []
  for (let index = 0; index < count; index++) {
    const own = t + (lead?.[index] ?? 0) * early
    xs.push(mix(from[index * 2] ?? 0, to[index * 2] ?? 0, own))
    ys.push(mix(from[index * 2 + 1] ?? 0, to[index * 2 + 1] ?? 0, own))
    radii.push(mix(widthFrom, widthTo[index] ?? widthFrom, own) / 2)
  }
  let d = ''
  // The way the line was last heading, for a disc whose own band has no length.
  let ux = 1
  let uy = 0
  for (let index = 0; index < count; index++) {
    const x = xs[index] ?? 0
    const y = ys[index] ?? 0
    const r = radii[index] ?? 0
    const next = index + 1 < count ? index + 1 : open ? -1 : 0
    const dx = (xs[next] ?? x) - x
    const dy = (ys[next] ?? y) - y
    const length = Math.hypot(dx, dy)
    if (length > 0.001) {
      ux = dx / length
      uy = dy / length
      const q = radii[next] ?? r
      const nx = x + dx
      const ny = y + dy
      d += `M${n(x - uy * r)} ${n(y + ux * r)}L${n(nx - uy * q)} ${n(ny + ux * q)}L${n(nx + uy * q)} ${n(ny - ux * q)}L${n(x + uy * r)} ${n(y - ux * r)}Z`
    }
    // The disc, in quarters from where the line leaves it. A quarter's ends fix its centre well;
    // a half's don't once they are rounded, and each disc then sat a tenth of a pixel aside, a
    // bead on the line. Starting on the line, not on the band's corner, leaves no speck there.
    const arc = `A${n(r)} ${n(r)} 0 0 0 `
    d += `M${n(x + ux * r)} ${n(y + uy * r)}${arc}${n(x + uy * r)} ${n(y - ux * r)}${arc}${n(x - ux * r)} ${n(y - uy * r)}${arc}${n(x - uy * r)} ${n(y + ux * r)}${arc}${n(x + ux * r)} ${n(y + uy * r)}Z`
  }
  return d
}

/** `value`'s place between `from` and `to`, clamped to 0 to 1. */
export const ramp = (value: number, from: number, to: number) =>
  Math.max(0, Math.min(1, (value - from) / (to - from)))

/**
 * Where, along the turn, the real text comes up over the lines, and where the lines then go: only
 * once the lines are within a few hundredths of a pixel of the letters, or the text would show
 * beside them as a ghost.
 */
export const LAND = { text: [0.97, 0.995], lines: [0.995, 0.9995] } as const
