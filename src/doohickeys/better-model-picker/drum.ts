// The Better Model Picker's drum (src/doohickeys/better-model-picker/hero.tsx): one cylinder whose
// axle runs across the popover, every wheel a ring on it, all seen by one camera in front of the
// popover's middle. Each wheel's rows are drawn flat into a canvas of their own (an atlas), then
// warped onto the cylinder a line of pixels at a time: a line's height on screen is where the
// cylinder's surface at its angle meets the camera's view, it is scaled sideways by its distance
// about the popover's middle, so the side wheels' rows lean in as they roll away, and it dims
// toward the rim. So letters squash toward the top and bottom, as on a real drum. At rest the band
// in the middle, where the picked rows show, lies flat (`bend` 0): each of its lines shows the same
// line of the atlas, so the picked rows show undistorted while the rows above and below stay bent.

/** How far the camera stands in front of the drum, in radii. Our own, by eye. */
const cameraDistance = 4

/**
 * How fast the light falls toward the rim: the facing share of the surface to this power, so the
 * rows going over the top fade sooner than they squash. Our own, by eye.
 */
const lightFalloff = 1.5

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
  for (let line = 0; line < count; line++) {
    const y = ((line + 0.5) / count) * 2 * half - half
    const angle = angleAt(y / radius)
    const step = 1e-4
    const slope = (drumY(angle + step) - drumY(angle - step)) / (2 * step)
    lines.y[line] = y
    lines.arc[line] = angle * radius
    lines.scale[line] = drumScale(angle)
    lines.squash[line] = Math.min(1 / Math.max(slope, 1e-3), 8)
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
  /** How far it has come from the list it showed before (0 to 1). */
  fade: number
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
}

/** A wheel's rows drawn flat at three heights, full, a half and a quarter, for squashed lines. */
type Atlas = { wheel: DrumWheel; levels: HTMLCanvasElement[]; width: number; pitch: number }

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
      (['width', 'height', 'dpr', 'band', 'fade'] as const).every(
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
   * middle band, where the picked rows show, `bend` of the way onto it.
   */
  draw(frames: ReadonlyMap<string, DrumWheelFrame>, grown: number, bend: number) {
    const { metrics, lines, flat, scratch } = this
    const target = this.target.getContext('2d')
    const flatContext = flat?.getContext('2d')
    if (!metrics || !lines || !flat || !scratch || !target || !flatContext) return
    flatContext.clearRect(0, 0, flat.width, flat.height)
    this.inked.fill(0)
    for (let line = 0; line < this.bent.length; line++)
      this.bent[line] = grown * (1 + (bend - 1) * this.inBand[line])
    for (const [key, frame] of frames) {
      const slot = this.atlases.get(key)
      if (!slot) continue
      const fade = Math.min(Math.max(frame.fade, 0), 1)
      if (slot.before && fade < 1)
        this.drawWheel(flatContext, slot.before, { ...frame, position: slot.from }, 1 - fade)
      else slot.before = null
      if (slot.now) this.drawWheel(flatContext, slot.now, frame, slot.before ? fade : 1)
    }
    // The perspective sideways, about the popover's middle: each line scaled by its distance.
    target.clearRect(0, 0, this.target.width, this.target.height)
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
  }

  /**
   * Draws one wheel's rows bent down the drum, flat across, into `into`: line by line, from the row
   * of its atlas that the drum's surface shows there, at that line's light, then cut at the
   * wheel's right edge, rows wider than it fading out over `fade` before it, the more the further
   * they overflow: none for a row that just fits, all the way for one cut by `fade` or more, so a
   * wheel widening to fit its row takes the fade off as it goes rather than at the end. Flat (the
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
    // how strongly it fades.
    const wide: { from: number; to: number; row: number; strength: number }[] = []
    for (let line = 0; line < lines.y.length; line++) {
      const y = lines.y[line]
      const bend = this.bent[line]
      const arc = y + (lines.arc[line] - y) * bend
      const lit = lines.light[line]
      const inBand = this.inBand[line]
      const flatFade = Math.min(Math.max((half - Math.abs(y)) / (half - band), 0), 1)
      const light = inBand * (1 + (lit - 1) * bend)
      const peek = (1 - inBand) * frame.reveal * (flatFade + (lit - flatFade) * bend)
      const alpha = opacity * (light + peek)
      if (alpha <= 0.002) continue
      const source = middle + arc
      const row = Math.floor(source / pitch)
      if (row < 0 || row >= wheel.rows.length || source - row * pitch > wheel.rowHeight + 1)
        continue
      const squash = 1 + (lines.squash[line] - 1) * bend
      const level = squash > 3 ? 2 : squash > 1.5 ? 1 : 0
      const image = levels[level]
      const shrink = 2 ** level
      const sourceHeight = Math.max(squash / shrink, 1 / shrink)
      const sourceY = (source * dpr) / shrink - sourceHeight / 2
      context.globalAlpha = alpha
      this.inked[line] = 1
      context.drawImage(image, 0, sourceY, width * dpr, sourceHeight, 0, line, width * dpr, 1)
      const overflow = wheel.widths[row] - width
      if (overflow > 0.01) {
        const last = wide.at(-1)
        if (last && last.to === line && last.row === row) last.to = line + 1
        else
          wide.push({
            from: line,
            to: line + 1,
            row,
            strength: Math.min(overflow / metrics.fade, 1),
          })
      }
    }
    context.globalAlpha = 1
    if (wide.length > 0) {
      const end = width * dpr
      const gradient = context.createLinearGradient(end - metrics.fade * dpr, 0, end, 0)
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
      gradient.addColorStop(1, 'rgba(0, 0, 0, 1)')
      context.globalCompositeOperation = 'destination-out'
      context.fillStyle = gradient
      for (const { from, to, strength } of wide) {
        context.globalAlpha = strength
        context.fillRect(0, from, end, to - from)
      }
      context.globalAlpha = 1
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
