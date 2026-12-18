// The Better Model Picker's drum (src/doohickeys/better-model-picker/hero.tsx): one cylinder whose
// axle runs across the popover, every wheel a ring on it, all seen by one camera in front of the
// popover's middle. Each wheel's rows are drawn flat into a canvas of their own (an atlas), then
// warped onto the cylinder a line of pixels at a time: a line's height on screen is where the
// cylinder's surface at its angle meets the camera's view, it is scaled sideways by its distance
// about the popover's middle, so the side wheels' rows lean in as they roll away, and it dims
// toward the rim. So letters squash toward the top and bottom, as on a real drum. At rest the band
// in the middle, where the picked rows show, lies flat (`bend` 0): each of its lines shows the same
// line of the atlas, so the picked rows show undistorted while the rows above and below stay bent.
// Last, the popover's glass refracts the drum as the site's live glass refracts what's behind it
// (src/shaders/live-glass.wgsl), with its own bevel: each point within 14 pt of the edge shows the
// drum from further in, along the edge's normal, by the fitted pull, so the top and bottom edges
// shift the rows up and down (an upright stroke stays upright) and the round ends shift them toward
// each end's middle; the inner part of the bevel magnifies, the outer part folds over and shows a
// squeezed, flipped copy of what is just inside it, as iOS's glass does.

import { knots, pulls, size as fittedSize, slopes } from '#/lib/live-glass-material.json'

/**
 * How far the live glass's bevel pulls a point `d` pt in from its edge toward the inside, in pt:
 * the same cubic Hermite through the fitted knots as `pull` in src/shaders/live-glass.wgsl, 22.9
 * pt at the edge, falling to nothing 14 pt in. Fitted to a 56 pt shape; a smaller one narrows it.
 */
export function glassPull(d: number) {
  if (d >= knots[knots.length - 1]) return 0
  for (let i = 1; i < knots.length; i++) {
    if (d > knots[i]) continue
    const h = knots[i] - knots[i - 1]
    const t = Math.min(Math.max((d - knots[i - 1]) / h, 0), 1)
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * pulls[i - 1] +
      (t3 - 2 * t2 + t) * h * slopes[i - 1] +
      (-2 * t3 + 3 * t2) * pulls[i] +
      (t3 - t2) * h * slopes[i]
    )
  }
  return 0
}

/** How deep the bevel is, in pt: where its pull reaches nothing. */
export const glassReach = knots[pulls.indexOf(0)]

/** How far the camera stands in front of the drum, in radii. Our own, by eye. */
const cameraDistance = 4

/**
 * How fast the light falls toward the rim: the facing share of the surface to this power, so the
 * rows going over the top fade sooner than they squash. Our own, by eye.
 */
const lightFalloff = 1.5

/** 0 below `from`, 1 above `to`, and a smooth S between. */
const smoothstep = (from: number, to: number, value: number) => {
  const share = Math.min(Math.max((value - from) / (to - from), 0), 1)
  return share * share * (3 - 2 * share)
}

/** How much smaller a point on the drum at `angle` (radians, 0 facing the camera) shows. */
export const drumScale = (angle: number) => cameraDistance / (cameraDistance + 1 - Math.cos(angle))

/** How far from the popover's middle a point on the drum at `angle` shows, in radii. */
export const drumY = (angle: number) => Math.sin(angle) * drumScale(angle)

/** The angle where the camera's view grazes the drum, beyond which it shows nothing. */
export const horizon = Math.acos(1 / (cameraDistance + 1))

/** How far from the middle the drum's silhouette shows, in radii. */
export const drumReach = drumY(horizon)

/** The angle on the drum that shows `y` radii from the middle (clamped to the silhouette). */
export function angleAt(y: number) {
  const target = Math.min(Math.max(y, -drumReach), drumReach)
  let low = -horizon
  let high = horizon
  for (let step = 0; step < 40; step++) {
    const middle = (low + high) / 2
    if (drumY(middle) < target) low = middle
    else high = middle
  }
  return (low + high) / 2
}

/**
 * The drum's lines of pixels, `count` of them down a popover `half` tall each side of its middle
 * (any unit): for each, how far along the drum's surface from the middle it shows (`arc`), how much
 * smaller it shows (`scale`), how many of the surface's own lines it covers (`squash`), and how
 * lit it is (`light`), from 1 facing the camera to 0 at the silhouette, which is at the popover's
 * top and bottom edges.
 */
export function scanlines(count: number, half: number) {
  const radius = half / drumReach
  const lines = {
    y: new Float64Array(count),
    arc: new Float64Array(count),
    scale: new Float64Array(count),
    squash: new Float64Array(count),
    light: new Float64Array(count),
  }
  const darkAt = Math.cos(horizon)
  const step = 1e-4
  const squashAt = (angle: number) => {
    const slope = (drumY(angle + step) - drumY(angle - step)) / (2 * step)
    return Math.min(1 / Math.max(slope, 1e-3), 8)
  }
  for (let line = 0; line < count; line++) {
    const y = ((line + 0.5) / count) * 2 * half - half
    const angle = angleAt(y / radius)
    lines.y[line] = y
    lines.arc[line] = angle * radius
    lines.scale[line] = drumScale(angle)
    lines.squash[line] = squashAt(angle)
    lines.light[line] = Math.max(0, (Math.cos(angle) - darkAt) / (1 - darkAt)) ** lightFalloff
  }
  return lines
}

/** One wheel as the drum draws it: its rows, laid out top to bottom, in layout px. */
export type DrumWheel = {
  /** What the rows are, to tell one list from another. */
  rows: readonly string[]
  rowHeight: number
  gap: number
  /** Each row's width. */
  widths: readonly number[]
  /** Paints row `index` with its top at `top`, on a context in layout px. */
  paint: (context: CanvasRenderingContext2D, index: number, top: number) => void
}

/** Where a wheel is this frame, in layout px from the popover's middle and in rows. */
export type DrumWheelFrame = {
  /** Its turn, in rows: 0 the top row in the middle. */
  position: number
  /** Its left edge and width: rows wider are cut at its right edge, fading over `fade`. */
  x: number
  width: number
  /** How far its rows above and below the middle show (0 to 1); the middle row always shows. */
  reveal: number
  /**
   * A row that shows above and below the middle as if revealed, though the others don't, not even
   * in the middle: a row carried off the middle, as the name's columns pass each other in a swap.
   */
  held?: number
  /** How far it has come from the list it showed before (0 to 1). */
  fade: number
  /**
   * Where the list it showed before is, while it goes: its turn, its column (its own width, kept
   * as it was) and its row carried off the middle, if any.
   */
  before?: { position: number; x: number; width: number; held?: number }
}

/** The drum's size: the popover's, in layout px, at `dpr` device pixels each. */
export type DrumMetrics = {
  width: number
  height: number
  dpr: number
  /** Half the height of the band the middle row shows in, which always shows. */
  band: number
  /** How long the fade is that cuts a row wider than its wheel. */
  fade: number
  /** Layout px to a point, for the glass's bevel, which is fitted in points. */
  pt: number
}

/** A wheel's rows drawn flat at three heights, full, a half and a quarter, for squashed lines. */
type Atlas = {
  wheel: DrumWheel
  levels: HTMLCanvasElement[]
  width: number
  pitch: number
}

const canvas = (width: number, height: number) => {
  const made = document.createElement('canvas')
  made.width = Math.max(1, Math.ceil(width))
  made.height = Math.max(1, Math.ceil(height))
  return made
}

function drawAtlas(wheel: DrumWheel, dpr: number): Atlas {
  const pitch = wheel.rowHeight + wheel.gap
  const width = Math.max(1, ...wheel.widths) + 2
  const full = canvas(width * dpr, Math.max(1, wheel.rows.length * pitch) * dpr)
  const context = full.getContext('2d')
  if (context) {
    context.scale(dpr, dpr)
    for (let index = 0; index < wheel.rows.length; index++)
      wheel.paint(context, index, index * pitch)
  }
  const levels = [full]
  for (let level = 1; level < 3; level++) {
    const above = levels[level - 1]
    const below = canvas(above.width, above.height / 2)
    const scaled = below.getContext('2d')
    if (scaled) {
      scaled.imageSmoothingQuality = 'high'
      scaled.drawImage(above, 0, 0, below.width, below.height)
    }
    levels.push(below)
  }
  return { wheel, levels, width, pitch }
}

/** Draws the wheels onto the drum, into `target`, a canvas the popover's size. */
export class Drum {
  private target: HTMLCanvasElement
  private metrics: DrumMetrics | null = null
  private lines: ReturnType<typeof scanlines> | null = null
  private flat: HTMLCanvasElement | null = null
  private scratch: HTMLCanvasElement | null = null
  /** The drum as the camera sees it, before the glass refracts it. */
  private seen: HTMLCanvasElement | null = null
  /** How much the glass's bevel fades each line (a column a pixel wide), for the bevel's scale. */
  private fade: { canvas: HTMLCanvasElement; scale: number } | null = null
  /** Which lines of the flat drawing hold anything this frame, so the rest are skipped. */
  private inked = new Uint8Array(0)
  /** How far each line is bent onto the drum this frame (0 flat, 1 on the drum). */
  private bent = new Float64Array(0)
  /** How far each line is inside the middle band (1 inside, 0 outside, soft at its edges). */
  private inBand = new Float64Array(0)
  private atlases = new Map<string, { now: Atlas | null; before: Atlas | null; from: number }>()

  constructor(target: HTMLCanvasElement) {
    this.target = target
  }

  /** Sizes the drum; every wheel is drawn again at the new size. */
  setMetrics(metrics: DrumMetrics) {
    const same =
      this.metrics &&
      (['width', 'height', 'dpr', 'band', 'fade', 'pt'] as const).every(
        (key) => this.metrics?.[key] === metrics[key],
      )
    if (same) return
    this.metrics = metrics
    const width = Math.ceil(metrics.width * metrics.dpr)
    const height = Math.ceil(metrics.height * metrics.dpr)
    this.target.width = width
    this.target.height = height
    this.flat = canvas(width, height)
    this.scratch = canvas(width, height)
    this.seen = canvas(width, height)
    this.fade = null
    this.lines = scanlines(height, metrics.height / 2)
    this.inked = new Uint8Array(height)
    this.bent = new Float64Array(height)
    this.inBand = new Float64Array(height)
    const soft = metrics.band * 0.1
    for (let line = 0; line < height; line++) {
      const away = Math.abs(this.lines.y[line])
      this.inBand[line] = Math.min(Math.max((metrics.band + soft - away) / soft, 0), 1)
    }
    for (const slot of this.atlases.values()) {
      slot.now = slot.now && drawAtlas(slot.now.wheel, metrics.dpr)
      slot.before = null
    }
  }

  /**
   * Sets what a wheel shows. A new list fades in over the old (by the frame's `fade`), which stays
   * where it was, at row `from`; `redraw` draws the same list again, as when the theme changes.
   */
  setWheel(key: string, wheel: DrumWheel, from: number, redraw = false) {
    const slot = this.atlases.get(key)
    const dpr = this.metrics?.dpr ?? 1
    const same = slot?.now && slot.now.wheel.rows.join('\n') === wheel.rows.join('\n')
    if (slot && same && !redraw) return
    const atlas = drawAtlas(wheel, dpr)
    if (!slot) this.atlases.set(key, { now: atlas, before: null, from })
    else if (same) slot.now = atlas
    else this.atlases.set(key, { now: atlas, before: slot.now, from })
  }

  /**
   * Draws a frame: the wheels where `frames` puts them, `grown` of the way onto the drum, and the
   * middle band, where the picked rows show, `bend` of the way onto it, all through the popover's
   * glass, `glassWidth` wide (layout px), which refracts `grown` of the way.
   */
  draw(
    frames: ReadonlyMap<string, DrumWheelFrame>,
    grown: number,
    bend: number,
    glassWidth: number,
  ) {
    const { metrics, lines, flat, scratch, seen } = this
    const target = seen?.getContext('2d')
    const flatContext = flat?.getContext('2d')
    if (!metrics || !lines || !flat || !scratch || !seen || !target || !flatContext) return
    flatContext.clearRect(0, 0, flat.width, flat.height)
    this.inked.fill(0)
    for (let line = 0; line < this.bent.length; line++)
      this.bent[line] = grown * (1 + (bend - 1) * this.inBand[line])
    for (const [key, frame] of frames) {
      const slot = this.atlases.get(key)
      if (!slot) continue
      const fade = Math.min(Math.max(frame.fade, 0), 1)
      if (slot.before && fade < 1)
        this.drawWheel(
          flatContext,
          slot.before,
          { ...frame, ...(frame.before ?? { position: slot.from }) },
          1 - fade,
        )
      else slot.before = null
      if (slot.now) this.drawWheel(flatContext, slot.now, frame, slot.before ? fade : 1)
    }
    // The perspective sideways, about the popover's middle: each line scaled by its distance.
    target.clearRect(0, 0, seen.width, seen.height)
    const middle = flat.width / 2
    for (let line = 0; line < flat.height; line++) {
      if (!this.inked[line]) continue
      const scale = 1 + (lines.scale[line] - 1) * this.bent[line]
      if (scale === 1) target.drawImage(flat, 0, line, flat.width, 1, 0, line, flat.width, 1)
      else
        target.drawImage(
          flat,
          0,
          line,
          flat.width,
          1,
          middle * (1 - scale),
          line,
          flat.width * scale,
          1,
        )
    }
    this.refract(glassWidth, grown)
  }

  /**
   * Draws the drum as the camera sees it into the target through the popover's glass: a pill
   * `glassWidth` wide (layout px) and the drum's height, round ends included, in the canvas's
   * middle, whose bevel shows each point within its reach from further in along the edge's normal,
   * `strength` of the live glass's pull (0 to 1). Along the top and bottom edges the normal is
   * upright, so each line there shows another line, as tall a run of them as it squeezes. Round
   * each end the normal points out from the end's middle, so each ring there, a device pixel wide
   * and drawn from the outside in, each over the last, shows the drum scaled about that middle.
   */
  private refract(glassWidth: number, strength: number) {
    const { metrics, seen } = this
    const target = this.target.getContext('2d')
    if (!metrics || !seen || !target) return
    target.clearRect(0, 0, this.target.width, this.target.height)
    target.drawImage(seen, 0, 0)
    if (strength <= 0) return
    const { dpr, pt } = metrics
    // The bevel fitted to a 56 pt shape narrows on a smaller one, as the live glass's does.
    const scale = Math.min(1, Math.min(glassWidth, metrics.height) / (fittedSize * pt))
    const perPoint = pt * dpr
    const reach = glassReach * scale * perPoint
    // How far in, in device px, a point `d` device px in from the edge shows the drum from.
    const pulled = (d: number) => strength * glassPull(d / perPoint / scale) * scale * perPoint
    const radius = seen.height / 2
    const middle = seen.width / 2
    const ends = Math.max(glassWidth * dpr - 2 * radius, 0) / 2
    const left = middle - ends
    const right = middle + ends
    // The straight edges' lines end on whole pixels, which the ends then draw over.
    const from = Math.floor(left)
    const across = Math.ceil(right) - from
    target.imageSmoothingQuality = 'high'
    // The straight top and bottom edges, between the ends' middles.
    for (let line = 0; line < seen.height; line++) {
      const above = line - radius
      const side = Math.sign(above + 0.5)
      const d = radius - Math.abs(above + 0.5)
      if (d >= reach || across <= 0) continue
      const shown = (y: number) => y - side * pulled(radius - Math.abs(y))
      const top = shown(above)
      const bottom = shown(above + 1)
      const height = Math.max(Math.abs(bottom - top), 1)
      const y = radius + (top + bottom) / 2 - height / 2
      target.clearRect(from, line, across, 1)
      target.drawImage(seen, from, y, across, height, from, line, across, 1)
    }
    // The round ends, past their middles (and a pixel short of them, so no seam shows), each ring
    // replacing what is under it, so where it shows the same as before, its soft edge leaves no
    // trace.
    target.globalCompositeOperation = 'copy'
    for (const [centre, side] of [
      [left, -1],
      [right, 1],
    ] as const) {
      // On a whole pixel: a soft edge there would fade the same column once a ring.
      const inside = Math.round(centre) - side
      for (let outer = radius; outer > 0; outer--) {
        const ring = outer - 0.5
        const d = radius - ring
        const shownFrom = Math.max(ring - pulled(d), 0.5)
        const zoom = ring / shownFrom
        target.save()
        target.beginPath()
        target.arc(centre, radius, outer, Math.PI / 2, -Math.PI / 2, side > 0)
        target.lineTo(inside, radius - outer)
        target.lineTo(inside, radius + outer)
        target.closePath()
        target.clip()
        // Only the square about the end's middle, scaled up about it by the ring's zoom.
        const size = outer + 1
        target.drawImage(
          seen,
          centre - size / zoom,
          radius - size / zoom,
          (2 * size) / zoom,
          (2 * size) / zoom,
          centre - size,
          radius - size,
          2 * size,
          2 * size,
        )
        target.restore()
        if (d >= reach) break
      }
    }
    // The drum dims toward the rim, and the bevel shows it from further in, where it is brighter,
    // so each line of the bevel is faded back to the light the drum has where it shows, and eased
    // out across the bevel besides: the rows dissolve into the edge, refracted. A line's fade serves across the ends too, where
    // the light varies with the height as it does along the straight edges.
    target.globalCompositeOperation = 'destination-out'
    target.globalAlpha = strength
    target.drawImage(
      this.fadeFor(scale, reach),
      0,
      0,
      1,
      seen.height,
      0,
      0,
      seen.width,
      seen.height,
    )
    target.globalAlpha = 1
    target.globalCompositeOperation = 'source-over'
  }

  /**
   * How much to fade each line of the bevel (a column a pixel wide, as alpha), at its full pull:
   * by how much less light the drum has at the line than where the line shows it from, times an
   * ease from none at the bevel's inner side to all of it at the edge. The light alone left most of
   * the flipped copy as strong as the rows inside: it sits where the drum is still half lit.
   */
  private fadeFor(scale: number, reach: number) {
    const { metrics, lines } = this
    if (this.fade?.scale === scale) return this.fade.canvas
    const height = lines?.light.length ?? 0
    const made = canvas(1, height)
    const context = made.getContext('2d')
    this.fade = { canvas: made, scale }
    if (!metrics || !lines || !context) return made
    const perPoint = metrics.pt * metrics.dpr
    const radius = height / 2
    // The drum's light `y` device px from the middle, between its lines.
    const lightAt = (y: number) => {
      const at = Math.min(Math.max(y + radius - 0.5, 0), height - 1)
      const below = Math.floor(at)
      const above = Math.min(below + 1, height - 1)
      return lines.light[below] + (lines.light[above] - lines.light[below]) * (at - below)
    }
    const pixels = context.createImageData(1, height)
    for (let line = 0; line < height; line++) {
      const away = Math.abs(line + 0.5 - radius)
      const d = radius - away
      if (d >= reach) continue
      const from = away - glassPull(d / perPoint / scale) * scale * perPoint
      const shown = lightAt(from)
      const kept = (shown > 0 ? Math.min(lightAt(away) / shown, 1) : 1) * smoothstep(0, reach, d)
      pixels.data[line * 4 + 3] = Math.round((1 - kept) * 255)
    }
    context.putImageData(pixels, 0, 0)
    return made
  }

  /**
   * Draws one wheel's rows bent down the drum, flat across, into `into`: line by line, from the row
   * of its atlas that the drum's surface shows there, at that line's light, then cut at the
   * wheel's right edge, rows wider than it fading out to nothing at the edge, over as long as they
   * overflow up to `fade`: a row that just fits fades over nothing, one cut by `fade` or more over
   * all of it, so a wheel widening to fit its row shortens the fade as it goes rather than taking
   * it off at the end, and a cut row never ends in a hard edge. Flat (the
   * picker not yet grown), the rows above and below the band fade evenly to nothing at its top and
   * bottom.
   */
  private drawWheel(
    into: CanvasRenderingContext2D,
    atlas: Atlas,
    frame: DrumWheelFrame,
    opacity: number,
  ) {
    const { metrics, lines, scratch } = this
    const context = scratch?.getContext('2d')
    if (!metrics || !lines || !scratch || !context || opacity <= 0) return
    const { dpr, band } = metrics
    const { wheel, levels, pitch } = atlas
    const middle = frame.position * pitch + wheel.rowHeight / 2
    const width = Math.min(frame.width, atlas.width)
    if (width <= 0) return
    const left = metrics.width / 2 + frame.x
    const half = metrics.height / 2
    context.clearRect(0, 0, scratch.width, scratch.height)
    // Runs of lines showing a row wider than the wheel, to fade at its edge: each run's row, and
    // how long its fade is.
    const wide: { from: number; to: number; row: number; length: number }[] = []
    for (let line = 0; line < lines.y.length; line++) {
      const y = lines.y[line]
      const bend = this.bent[line]
      const arc = y + (lines.arc[line] - y) * bend
      const lit = lines.light[line]
      const inBand = this.inBand[line]
      const source = middle + arc
      const row = Math.floor(source / pitch)
      if (row < 0 || row >= wheel.rows.length || source - row * pitch > wheel.rowHeight + 1)
        continue
      const flatFade = Math.min(Math.max((half - Math.abs(y)) / (half - band), 0), 1)
      // A wheel carrying a row off the middle shows only that one in the middle too, unless
      // revealed: the rows beside it would come into the middle as it goes.
      const held = frame.held === undefined ? undefined : row === frame.held
      const light = inBand * (held === false ? frame.reveal : 1) * (1 + (lit - 1) * bend)
      const reveal = held ? 1 : frame.reveal
      const peek = (1 - inBand) * reveal * (flatFade + (lit - flatFade) * bend)
      const alpha = opacity * (light + peek)
      if (alpha <= 0.002) continue
      const squash = 1 + (lines.squash[line] - 1) * bend
      // The atlas's level for this squash, a half or a quarter tall past each doubling, and around
      // each switch both levels mixed, so a stroke doesn't step from sharp to soft as it rolls.
      const octave = Math.log2(squash)
      const level = Math.min(Math.floor(octave), 2)
      const mix = level < 2 ? smoothstep(0.4, 0.8, octave - level) : 0
      const sourceWidth = width * dpr
      const drawLevel = (at: number, share: number) => {
        const shrink = 2 ** at
        const sourceHeight = Math.max(squash / shrink, 1 / shrink)
        const sourceY = (source * dpr) / shrink - sourceHeight / 2
        context.globalAlpha = share
        context.drawImage(
          levels[at],
          0,
          sourceY,
          sourceWidth,
          sourceHeight,
          0,
          line,
          sourceWidth,
          1,
        )
      }
      this.inked[line] = 1
      // Its two levels added together onto the empty line.
      context.globalCompositeOperation = 'lighter'
      drawLevel(level, alpha * (1 - mix))
      if (mix > 0) drawLevel(level + 1, alpha * mix)
      const overflow = wheel.widths[row] - width
      if (overflow > 0.01) {
        const last = wide.at(-1)
        if (last && last.to === line && last.row === row) last.to = line + 1
        else
          wide.push({
            from: line,
            to: line + 1,
            row,
            length: Math.min(overflow, metrics.fade),
          })
      }
    }
    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
    if (wide.length > 0) {
      const end = width * dpr
      context.globalCompositeOperation = 'destination-out'
      for (const { from, to, length } of wide) {
        const gradient = context.createLinearGradient(end - length * dpr, 0, end, 0)
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
        gradient.addColorStop(1, 'rgba(0, 0, 0, 1)')
        context.fillStyle = gradient
        context.fillRect(0, from, end, to - from)
      }
      context.globalCompositeOperation = 'source-over'
    }
    into.drawImage(
      scratch,
      0,
      0,
      Math.ceil(width * dpr),
      scratch.height,
      Math.round(left * dpr),
      0,
      Math.ceil(width * dpr),
      scratch.height,
    )
  }
}
