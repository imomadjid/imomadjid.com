// The Better Model Picker's drum (src/doohickeys/better-model-picker/hero.tsx): one cylinder whose
// axle runs across the popover, every wheel a ring on it, all seen by one camera in front of the
// popover's middle. Each wheel's rows are drawn flat into a canvas of their own (an atlas), then
// warped onto the cylinder a line of pixels at a time: a line's height on screen is where the
// cylinder's surface at its angle meets the camera's view, it is scaled sideways by its distance
// about the popover's middle, so the side wheels' rows lean in as they roll away, and it dims
// toward the rim. So letters squash toward the top and bottom, as on a real drum. At rest the band
// in the middle, where the picked rows show, lies flat (`bend` 0): each of its lines shows the same
// line of the atlas, so the picked rows show undistorted while the rows above and below stay bent.
// The popover's rim is a lens, as liquid glass's is: in a band along its top and bottom edges each
// line shows the drum from a little nearer the middle, so a row bulges as it reaches the rim, and
// its red and blue split from it, one each way, growing toward the edge.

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
 *
 * Through the rim's lens, a band `rim` deep along each edge: how far into it the line is (`edge`,
 * 0 at its inner side to 1 at the edge), the height it shows from, pulled toward the middle by up
 * to `pull` at the edge (`lensY`, flat), and the same on the drum (`lensArc`, `lensSquash`), and how
 * many of the flat lines it covers there (`lensStretch`, under 1 where it magnifies), and how far it
 * bends sideways toward the middle (`lensSqueeze`, 0 to 1): from nothing at the band's inner side,
 * smoothly up to its most two thirds of the way to the edge, and back to half at the edge, so a
 * straight upright stroke bends in and curls part of the way back as it meets the rim.
 */
export function scanlines(count: number, half: number, rim = 0, pull = 0) {
  const radius = half / drumReach
  const lines = {
    y: new Float64Array(count),
    arc: new Float64Array(count),
    scale: new Float64Array(count),
    squash: new Float64Array(count),
    light: new Float64Array(count),
    edge: new Float64Array(count),
    lensY: new Float64Array(count),
    lensArc: new Float64Array(count),
    lensSquash: new Float64Array(count),
    lensStretch: new Float64Array(count),
    lensSqueeze: new Float64Array(count),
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
    // The lens pulls by the square of how far into the rim the line is, so it starts gently.
    const edge = rim > 0 ? Math.min(Math.max((Math.abs(y) - half + rim) / rim, 0), 1) : 0
    const lensY = y - Math.sign(y) * pull * edge ** 2
    const stretch = rim > 0 ? 1 - (2 * pull * edge) / rim : 1
    const lensAngle = angleAt(lensY / radius)
    lines.edge[line] = edge
    lines.lensY[line] = lensY
    lines.lensArc[line] = lensAngle * radius
    lines.lensStretch[line] = stretch
    lines.lensSquash[line] = Math.min(squashAt(lensAngle) * stretch, 8)
    lines.lensSqueeze[line] = Math.sin(edge * 0.75 * Math.PI) ** 2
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
  /** The rim's lens: how deep its band is, how far it pulls at the edge, how far it splits red
   * and blue at the edge, and how strongly the split colours show there (0 to 1). */
  rim: number
  pull: number
  fringe: number
  fringeStrength: number
  /** How much the rim squeezes a line toward the middle at most, as a share of its width. */
  squeeze: number
}

/**
 * A wheel's rows drawn flat at three heights, full, a half and a quarter, for squashed lines, and
 * each again all in red and all in blue, for the rim's split colours.
 */
type Atlas = {
  wheel: DrumWheel
  levels: HTMLCanvasElement[]
  red: HTMLCanvasElement[]
  blue: HTMLCanvasElement[]
  width: number
  pitch: number
}

/** The split colours: a warm red and a cool blue, our own by eye. */
const fringeRed = 'rgb(255, 48, 48)'
const fringeBlue = 'rgb(48, 120, 255)'

/** `image`'s ink all in `colour`, its coverage kept. */
function tinted(image: HTMLCanvasElement, colour: string) {
  const made = canvas(image.width, image.height)
  const context = made.getContext('2d')
  if (!context) return made
  context.drawImage(image, 0, 0)
  context.globalCompositeOperation = 'source-in'
  context.fillStyle = colour
  context.fillRect(0, 0, made.width, made.height)
  return made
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
  const red = levels.map((level) => tinted(level, fringeRed))
  const blue = levels.map((level) => tinted(level, fringeBlue))
  return { wheel, levels, red, blue, width, pitch }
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
  /** How far open the picker is this frame (0 to 1): the rim's lens comes in with it. */
  private grown = 0
  private atlases = new Map<string, { now: Atlas | null; before: Atlas | null; from: number }>()

  constructor(target: HTMLCanvasElement) {
    this.target = target
  }

  /** Sizes the drum; every wheel is drawn again at the new size. */
  setMetrics(metrics: DrumMetrics) {
    const same =
      this.metrics &&
      (
        [
          'width',
          'height',
          'dpr',
          'band',
          'fade',
          'rim',
          'pull',
          'fringe',
          'fringeStrength',
          'squeeze',
        ] as const
      ).every((key) => this.metrics?.[key] === metrics[key])
    if (same) return
    this.metrics = metrics
    const width = Math.ceil(metrics.width * metrics.dpr)
    const height = Math.ceil(metrics.height * metrics.dpr)
    this.target.width = width
    this.target.height = height
    this.flat = canvas(width, height)
    this.scratch = canvas(width, height)
    this.lines = scanlines(height, metrics.height / 2, metrics.rim, metrics.pull)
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
    this.grown = grown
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
    // The perspective sideways, about the popover's middle: each line scaled by its distance, and
    // in the rim's band squeezed a little more, as the glass bends it in.
    target.clearRect(0, 0, this.target.width, this.target.height)
    const middle = flat.width / 2
    for (let line = 0; line < flat.height; line++) {
      if (!this.inked[line]) continue
      const scale =
        (1 + (lines.scale[line] - 1) * this.bent[line]) *
        (1 - metrics.squeeze * lines.lensSqueeze[line] * grown)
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
      // Through the rim's lens, which comes in as the picker opens: flat, then on the drum.
      const grown = this.grown
      const lensY = y + (lines.lensY[line] - y) * grown
      const drumArc = lines.arc[line] + (lines.lensArc[line] - lines.arc[line]) * grown
      const arc = lensY + (drumArc - lensY) * bend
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
      const flatSquash = 1 + (lines.lensStretch[line] - 1) * grown
      const drumSquash = lines.squash[line] + (lines.lensSquash[line] - lines.squash[line]) * grown
      const squash = flatSquash + (drumSquash - flatSquash) * bend
      const level = squash > 3 ? 2 : squash > 1.5 ? 1 : 0
      const shrink = 2 ** level
      const sourceHeight = Math.max(squash / shrink, 1 / shrink)
      const sourceY = (source * dpr) / shrink - sourceHeight / 2
      const sourceWidth = width * dpr
      this.inked[line] = 1
      // The split colours first, under the row: blue bends more than red, so it shows from nearer
      // the middle, red from further out.
      const edge = lines.edge[line] * grown
      if (edge > 0) {
        const split = ((metrics.fringe * edge ** 2 * dpr) / shrink) * Math.sign(y)
        context.globalAlpha = alpha * metrics.fringeStrength * edge
        context.drawImage(
          atlas.blue[level],
          0,
          sourceY - split,
          sourceWidth,
          sourceHeight,
          0,
          line,
          sourceWidth,
          1,
        )
        context.drawImage(
          atlas.red[level],
          0,
          sourceY + split,
          sourceWidth,
          sourceHeight,
          0,
          line,
          sourceWidth,
          1,
        )
      }
      context.globalAlpha = alpha
      context.drawImage(
        levels[level],
        0,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        line,
        sourceWidth,
        1,
      )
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
