import { play } from 'cuelume'
import { animate, cancelFrame, frame, motionValue } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'

import { subscribeSceneTone } from '#/components/about/shared/scene-dark'
import { Drum } from '#/doohickeys/better-model-picker/drum'
import type { DrumWheel, DrumWheelFrame } from '#/doohickeys/better-model-picker/drum'
import { markPaths } from '#/doohickeys/better-model-picker/marks'
import { firstPick, itemsOf, labs, turn } from '#/doohickeys/better-model-picker/models'
import type { LabId, Pick } from '#/doohickeys/better-model-picker/models'
import { picker, popover, popoverContent, wheelRow } from '#/doohickeys/better-model-picker/scene'
import { watchCanvasPixels } from '#/lib/gallery-gpu'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { wheelUnit } from '#/lib/wheel-unit'

// The Better Model Picker's wheels (src/doohickeys/better-model-picker/hero.tsx): what each one
// shows and where, drawn on the drum (`drum.ts`), turned by the browser's own scroll snap (each
// wheel's `WheelScroller`, hero.tsx), ticking as each row passes the middle, and each row's width,
// as the wheel turns through it, setting the popover's.

export type WheelKey = 'lab' | 'tier' | 'version' | 'effort'
const wheelKeys: readonly WheelKey[] = ['lab', 'tier', 'version', 'effort']
type TextKey = Exclude<WheelKey, 'lab'>
const textKeys: readonly TextKey[] = ['tier', 'version', 'effort']

/** Where a wheel sits across the open content and how wide it is, in points. */
type Place = { x: number; width: number }

/**
 * Where each wheel sits across the open content, from its left edge, and how wide the content is,
 * in points, as the DOM lays it out: the logo, 12 apart the model's name (its tier and version in
 * the order the lab writes them, a quarter em apart), and 12 apart its effort, if it has one.
 * `widths` are the name's and the effort's widths now, `versionFirst` how far the name has gone
 * over to the version first (0 to 1, between two labs), and `effortGap` how much of the gap before
 * the effort shows (0 to 1, as a model with no effort comes or goes).
 */
function layoutOf(widths: Record<TextKey, number>, versionFirst: number, effortGap: number) {
  const { gap, nameGap, fontSize } = popoverContent
  const lab: Place = { x: 0, width: wheelRow.height }
  const nameStart = lab.width + gap
  const between = nameGap * fontSize
  const tierFirst = { tier: nameStart, version: nameStart + widths.tier + between }
  const versionAhead = { version: nameStart, tier: nameStart + widths.version + between }
  const mix = (a: number, b: number) => a + (b - a) * versionFirst
  const tier: Place = { x: mix(tierFirst.tier, versionAhead.tier), width: widths.tier }
  const version: Place = { x: mix(tierFirst.version, versionAhead.version), width: widths.version }
  const nameEnd = nameStart + widths.tier + between + widths.version
  const effort: Place = { x: nameEnd + gap * effortGap, width: widths.effort }
  const places = { lab, tier, version, effort } satisfies Record<WheelKey, Place>
  return { places, width: effort.x + effort.width }
}

/** The width of a wheel's row at `position` (rows), between two rows as it turns between them. */
export function widthAt(widths: readonly number[], position: number) {
  if (widths.length === 0) return 0
  const last = widths.length - 1
  const at = Math.min(Math.max(position, 0), last)
  const row = Math.floor(at)
  const next = widths[Math.min(row + 1, last)]
  return widths[row] + (next - widths[row]) * (at - row)
}

/**
 * How the wheels move on their own: a wheel's width going from an old list's to a new one's on the
 * picker's own spring (0.35 s, no bounce, as it opens on); as a wheel turns its width follows it,
 * row by row, with no spring of its own; a wheel's rows fading in as it's hovered or turned over
 * 200 ms on an ease-out, as a state swap; and a new list over the old one quicker, over 150 ms, as
 * the new rolls in, so the two cross only briefly. The name's columns swap places on the wheels'
 * own landing spring (`swapTo`). Our own timings.
 */
const follow = toMotion(spring(0.35))
const swap = { duration: 0.2, ease: 'easeOut' } as const
const listSwap = { duration: 0.15, ease: 'easeOut' } as const
/** How far the name's columns arc up and down the drum as they swap, in rows. Our own, by eye. */
const swapArc = 0.5
/** The wheels a pick changes come in left to right, this far apart (s). Our own, by eye. */
const columnBeat = 0.05
/**
 * A wheel rolling to a pick on its own, and the name's columns swapping: SwiftUI's `.snappy` (0.5
 * s, damping 0.85), which from rest overshoots by under 1%, a third of a pixel.
 */
const land = toMotion(swiftui.snappy)
/**
 * Where the browser has no `scrollend` event (Safari before 26.2), a scroll has ended once its
 * scroller has been still this long, in ms. The snap's own animation sends scroll events every
 * frame, so it counts as part of the scroll.
 */
const scrollQuiet = 120

/**
 * The scroll a row takes, in px. `clientHeight` is rounded to a whole pixel and a scroller's height
 * mostly isn't: at 95.5 px it read 96, so the last row's 382 px of scroll came to 3.98 rows and the
 * wheel never knew it was at its end. The scroll between the first row and the last, over the rows
 * between, is exact there.
 */
const rowScroll = (
  scroller: HTMLElement,
  range = scroller.scrollHeight - scroller.clientHeight,
) => {
  const rows = scroller.childElementCount
  return rows > 1 && range > 0 ? range / (rows - 1) : scroller.clientHeight
}

/**
 * Past an end a scroll stretches the wheel out, as a drag past Motion's `dragConstraints` does
 * (Imo: "is it possible to have like the nice elasticity like in the drag constraints while like
 * trying to, you know, scroll past the edge while still not being that sort of weird pause
 * thing?"), and the momentum of a flick bounces it, as macOS and iOS do (Imo: "this is a simple
 * hard flick down on my trackpad can you see how its taking so long").
 *
 * A wheel event has no phase, so the wheel reads one from the stream of them (a stream ends after
 * `streamGap` without one, or turned back; one that has bounced carries on through a stall of up to
 * `tailStall`, unless an event comes bigger by `grownBy`). While a stream's deltas hold up, fingers are pushing:
 * what they push past the end adds up and wears off every frame with a time constant of `wearOff`
 * (s), shown through UIScrollView's rubber band, (1 - 1 / (x c / d + 1)) d with c 0.55 and d
 * `stretchReach`, so a steady push holds the wheel out and it never reaches half a row. Once the
 * deltas fade, it's momentum: the wheel bounces from where it is at the stream's speed and the rest
 * of the stream is ignored, as WebKit and Chrome do on macOS ("Ignore the rest of a momentum
 * scroll, which would otherwise fight the spring animation", WebKit's ScrollingEffectsController).
 * Before, every momentum event topped the stretch up, so a hard flick held it out as long as its
 * momentum lasted, 1.5 s. A lone event, a mouse wheel's notch, bounces at once.
 *
 * The bounce is Chrome's macOS elastic overscroll (elastic_overscroll_controller_exponential.cc),
 * after AppKit's: (x0 + 0.31 v t) e^(-12.5 t), a critically damped spring that peaks about 80 ms in
 * and settles in 0.4 to 0.55 s. v is in rows a second, a row being `rowScroll` of scroll.
 */
const stretchReach = 0.5
const wearOff = 0.25
const stretched = (pushed: number) => stretchReach * (1 - 1 / ((pushed * 0.55) / stretchReach + 1))
/** A stretch as a share of `stretchReach`, kept short of it, for the curves' inverses. */
const reached = (stretch: number) => Math.min(stretch, 0.99 * stretchReach) / stretchReach
/** The push the rubber band shows as `stretch`, so a push takes over from a bounce where it is. */
const pushedFor = (stretch: number) => (stretchReach / 0.55) * (1 / (1 - reached(stretch)) - 1)
/** The most one wheel event pushes, in rows, so a jump in a stream doesn't fling the wheel. */
const pushMost = 2
/**
 * A bounce that has come down to this (rows) is over: 0.08 pt, half a pixel on a 2× screen. At
 * 0.02 the last 0.8 pt went in one frame, a pop at the end of every bounce in Imo's recording; the
 * bounce now runs about 0.18 s longer to get here.
 */
const bounceRest = 0.002
/** Wheel events further apart than this, in ms, are separate scrolls (WebKit and Chrome 100). */
const streamGap = 120
/** The longest stall, in ms, a stream that has bounced carries on through. */
const tailStall = 1000
/** An event this much bigger than the one before has grown: fingers, not momentum. */
const grownBy = 1.1
/** A stream is momentum once this many events in a row haven't grown, to under `fadeTo` of its biggest. */
const fadeRun = 5
const fadeTo = 0.75
/** A lone event's delta counts as spread over this (s), for its speed. */
const loneSpan = 0.1
const bounceAmplitude = 0.31
const bounceRate = 12.5
/** The bounce's stretch at `t` (s) from `from` (rows) at `speed` (rows a second), eased to half a row. */
const bounceAt = (from: number, speed: number, t: number) =>
  stretchReach *
  Math.tanh(((from + bounceAmplitude * speed * t) * Math.exp(-bounceRate * t)) / stretchReach)
/**
 * The `from` a bounce shows as `stretch` at its start, so it starts where the wheel is: from the
 * stretch itself, the tanh dropped it 1.2 pt the frame a push handed over and then stalled, a hitch
 * after the peak in Imo's recording.
 */
const bounceFrom = (stretch: number) => stretchReach * Math.atanh(reached(stretch))
/** What Motion's frame loop tells a step: the time since the last frame, in ms. */
type FrameStep = { delta: number }

/**
 * Each wheel is held on its row (Imo: "trying to get it off of the selected row for a wheel, it
 * seems heavier, like it takes more effort ... the more it's closer to the threshold, the more
 * it'll like quickly snap back, but after going past the threshold ... it should have a satisfying
 * snap to the next row ... when its heavy there should still be a like it slightly moving but like
 * just heavier"). The scroll still moves freely, on the browser's own snap; only what the wheel
 * shows of it changes, a function of the scroll with nothing chasing it, so none of the old
 * ratchet's catch-up returns (notes.md). Off its row the wheel moves `give` as far as the
 * scroll at first, through UIScrollView's rubber band up to `reach`, so it strains harder the
 * further it goes; let go there, the snap brings the scroll back and the wheel with it, the quicker
 * the further it was. Once the scroll is `breakaway` off the row, past the snap's own midpoint so a
 * hand resting there doesn't flicker between rows, the hold lets go and the wheel snaps on to the
 * next row on `snap`, right on its middle, and stays there, as a combination lock's wheel clicks
 * into place (Imo: "when I snap to the next row ... the next row is perfectly centered ... like
 * one of those combination locks, like bike locks, where they only snap to one place"), until the
 * scroll comes up to the row and strains on past it. A fast scroll (`fastFrom` to `fastTo`, rows a
 * second) wears the hold away, so a flick rolls through smoothly rather than row by row. Our own,
 * by eye: no app's wheel does this. On the dev tools DialKit's "Model picker wheels" panel changes
 * these live (`src/dev/detent-dials.tsx`); they're read on every use, so a change takes at the next
 * scroll.
 */
export const detentTuning = {
  give: 0.45,
  reach: 0.3,
  breakaway: 0.58,
  fastFrom: 3,
  fastTo: 10,
  /** The snap on to the next row: quick, with a touch of give (the ratchet's, notes.md). */
  snap: toMotion(spring(0.18, 0.1)),
  /**
   * How much scroll a row takes, in rows' height: the scroller's snap points are this far apart
   * (`WheelScroller` in hero.tsx, through the `--wheel-scroll-per-row` variable the dev tools'
   * panel sets). The browser's snap decides the row at half of it, so this, not `breakaway`, is how
   * far a hand has to go. Six, Imo's by feel ("6 feels nice"); it was two.
   */
  scrollPerRow: 6,
  /**
   * How far the whole popover leans with a wheel strained off its row, in points a row of strain
   * (Imo: "when we are attempting to scroll with the effort ... the whole glass popover should
   * slightly go in that direction, up or down, and then when it goes to the next position, it
   * should bounce back"): about 5.5 pt by the breakaway, where the strain is 0.14 row (Imo:
   * "make the popover lean 2x as far" than the first 20).
   */
  lean: 40,
  /** The popover's spring as it follows the lean, and back as the wheel clicks on: one bounce. */
  leanSpring: toMotion(spring(0.35, 0.5)),
}
/** How quickly a scroll's measured speed falls back, a time constant in ms. */
const speedFalls = 80
/** How far a wheel held on its row shows `off` rows of scroll off it. */
const strained = (off: number) => {
  const { give, reach } = detentTuning
  return Math.sign(off) * reach * (1 - 1 / ((Math.abs(off) * give) / reach + 1))
}
/** How much a scroll at `speed` (rows a second) is held: 1 when slow, none when fast. */
export const holdAt = (speed: number) => {
  const { fastFrom, fastTo } = detentTuning
  const t = Math.min(Math.max((speed - fastFrom) / Math.max(fastTo - fastFrom, 0.01), 0), 1)
  return 1 - t * t * (3 - 2 * t)
}
/**
 * The row a wheel is held on, and `lock`, the way it last snapped on to it (1 down the list, -1
 * up, 0 once the scroll has come up to the row): while locked, the scroll is still on its way to
 * the row and the wheel sits right on the row's middle. A turn starts unlocked, so a scroll the
 * browser's snap landed a hair short of its row (its sizes are rounded) strains as usual next time.
 */
type Held = { row: number; lock: number }
/**
 * What a wheel `held` holds once its scroll is at `scroll` (rows), and where it shows, the hold
 * `hold` strong.
 */
export const detent = (scroll: number, held: Held, hold: number) => {
  let { row, lock } = held
  if (Math.abs(scroll - row) > detentTuning.breakaway) {
    const next = Math.round(scroll)
    lock = Math.sign(next - row)
    row = next
  } else if (lock && (scroll - row) * lock >= 0) lock = 0
  const now = { row, lock }
  return { held: now, shown: heldOn(scroll, now, hold) }
}
/** Where a wheel `held`, the hold `hold` strong, shows a scroll at `scroll`. */
export const heldOn = (scroll: number, { row, lock }: Held, hold: number) => {
  const off = scroll - row
  const shows = lock && off * lock < 0 ? 0 : strained(off)
  return row + off + (shows - off) * hold
}

/** A list going out: the row it showed, the row the new list rolls in from, and its width. */
type Leaving = { from: number; start: number; width: number }

/** A tick at most this often, in ms, so a fast spin doesn't rattle. Our own tuning. */
const tickEvery = 35

type Values = Record<Exclude<keyof DrumWheelFrame, 'before' | 'held'>, MotionValue<number>>

type Options = {
  /** How far open the picker is (0 to 1). */
  grown: MotionValue<number>
  /** The open content's width, in points. */
  contentWidth: MotionValue<number>
  /**
   * How far the open popover has slid across from where the pill centres it, in points, so the
   * wheel being turned stays where it is as the content's width changes around it (`relayout`).
   * The picker slides it home as it closes.
   */
  shift: MotionValue<number>
  /** A scroll has picked `pick`: the picker shows it (`show`). */
  onPick: (pick: Pick) => void
  /** How far the popover leans with a wheel strained off its row, in points down (`lean`). */
  leaned: MotionValue<number>
}

type Elements = {
  /** The picker, which keeps a scroll between its wheels from scrolling the page. */
  button: HTMLElement
  /** The content, laid out at the open size, whose font size is 28 points. */
  content: HTMLElement
  canvas: HTMLCanvasElement
  /** Each wheel's picked row in the DOM: its font and colour, and where it is for the pointer. */
  wheels: Record<WheelKey, HTMLElement | null>
  /** Each wheel's scroller (`WheelScroller`, hero.tsx), whose scroll turns it. */
  scrollers: Record<WheelKey, HTMLElement | null>
  /** OpenAI's mark, whose fill follows the theme. */
  openaiMark: Element | null
}

/** A lab's mark as an image the drum can draw, the size its row is. */
async function markImage(lab: LabId, openaiFill: string) {
  const svg =
    lab === 'gemini'
      ? (await geminiSvg()).replace('<svg ', '<svg width="64" height="64" ')
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64"><path fill="${lab === 'openai' ? openaiFill : '#d97757'}" d="${markPaths[lab]}"/></svg>`
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } finally {
    URL.revokeObjectURL(url)
  }
  return image
}

/**
 * Gemini's mark, which is a file of its own, fetched once; a failed fetch leaves the DOM drawing
 * the picker, and the next attach tries again.
 */
let gemini: Promise<string> | null = null
function geminiSvg() {
  gemini ??= fetch('/images/labs/gemini.svg').then((response) => {
    if (!response.ok) throw new Error(`Gemini's mark failed to load: ${response.status}`)
    return response.text()
  })
  gemini.catch(() => {
    gemini = null
  })
  return gemini
}

/** One context to measure rows' widths with, made the first time it's needed. */
let measuring: CanvasRenderingContext2D | null = null
/** The widths of `rows` set in `font`, in CSS px. */
function widthsIn(font: string, rows: readonly string[]) {
  measuring ??= document.createElement('canvas').getContext('2d')
  if (!measuring) return rows.map(() => 0)
  measuring.font = font
  const context = measuring
  return rows.map((row) => context.measureText(row).width)
}

/** A text wheel's rows' widths, before any are measured. */
type ListWidths = { rows: readonly number[]; before: number; had: boolean }
const listOf = (): ListWidths => ({ rows: [], before: 0, had: false })

/** The picker's wheels: their motion values, and once attached, the drum that draws them. */
export class PickerWheels {
  readonly values: Record<WheelKey, Values>
  private options: Options
  /** The pick shown, the pick a scroll turns from (the shown one, or one picked since). */
  private shown: Pick | null = null
  private pick: Pick | null = null
  /** Where each lab was left, to come back to. */
  private left = new Map<number, Pick>()
  /** The wheel a scroll last turned to pick, and which way it went. */
  private turned: { key: WheelKey; direction: number } | null = null
  private open = false
  private reduceMotion = false
  private shownRows = new Map<WheelKey, string>()
  /** Each wheel's roll to a pick on its own, which a scroll stops. */
  private rollMotions = new Map<WheelKey, AnimationPlaybackControls>()
  /** Where each scroller was put to match a pick, so its own scroll event isn't taken as a turn. */
  private synced = new Map<WheelKey, number>()
  private hovered: WheelKey | null = null
  private turning = new Set<WheelKey>()
  /** Wheels rolling to a pick on their own, as a wheel before them changes what they show. */
  private rolling = new Set<WheelKey>()
  /** Each wheel's latest roll, so one a scroll or a later roll caught doesn't end it. */
  private rolls = new Map<WheelKey, number>()
  private leaving = new Map<WheelKey, Leaving>()
  private placed = false
  /** Where the content was last laid out (`relayout`), in points. */
  private layout: ReturnType<typeof layoutOf> | null = null
  /**
   * The wheel the popover keeps in place: the share of the way across it the pointer was (0 to 1)
   * and where across the picker that point stays, in points.
   */
  private anchor: { key: WheelKey; share: number; at: number } | null = null
  /** Where the pointer was across the window last, in CSS px. */
  private pointerX = 0
  /** Where the popover's lean is going, and the spring taking it there. */
  private leanTo = 0
  private leaning: AnimationPlaybackControls | undefined
  /**
   * Each text wheel's rows' widths, in points (`rows`), and, from the list before it, the width it
   * showed and whether it had any rows: `morph` (0 to 1) goes from that width to this list's.
   */
  private lists = { tier: listOf(), version: listOf(), effort: listOf() }
  private morph = {
    tier: motionValue(1),
    version: motionValue(1),
    effort: motionValue(1),
  }
  /** How far the name has gone over to the version first (0 to 1), as OpenAI and Google write. */
  private versionFirst = motionValue(0)
  /**
   * The name's columns swapping order: from and to how far the version is first, and the column
   * that passes over the top.
   */
  private swap: { from: number; to: number; top: 'tier' | 'version' } | null = null
  private attached: {
    elements: Elements
    drum: Drum
    pt: number
    dpr: number
    ready: boolean
    logos: Partial<Record<LabId, HTMLImageElement>>
    inks: string
  } | null = null

  constructor(options: Options) {
    this.options = options
    const values = () => ({
      position: motionValue(0),
      x: motionValue(0),
      width: motionValue(0),
      reveal: motionValue(0),
      fade: motionValue(1),
    })
    this.values = { lab: values(), tier: values(), version: values(), effort: values() }
  }

  /**
   * How far the picked rows, in the middle band, are bent onto the drum (0 to 1): only while a
   * wheel turns. At rest they lie flat, undistorted, while the rows above and below stay on the
   * drum; with reduced motion they never bend.
   */
  private bend = motionValue(0)

  private bendTo() {
    const busy = this.turning.size > 0 || this.rolling.size > 0 || this.swap !== null
    const bent = this.open && !this.reduceMotion && busy
    if (this.reduceMotion) this.bend.jump(0)
    else animate(this.bend, bent ? 1 : 0, follow)
  }

  /** A wheel's font, from its DOM row, at the size it shows open. */
  private fontOf(key: TextKey) {
    const attached = this.attached
    const element = attached?.elements.wheels[key]
    if (!attached || !element) return null
    const style = getComputedStyle(element)
    return `${style.fontWeight} ${popoverContent.fontSize * attached.pt}px ${style.fontFamily}`
  }

  /** The colours the wheels draw in, which change with the theme. */
  private inksOf(elements: Elements) {
    const colour = (element: Element | null, property: 'color' | 'fill') =>
      element ? getComputedStyle(element)[property] : ''
    return [
      colour(elements.wheels.tier, 'color'),
      colour(elements.wheels.effort, 'color'),
      colour(elements.openaiMark, 'fill'),
    ].join(' ')
  }

  /** The last row of `key`'s list as shown. */
  private lastRow(key: WheelKey) {
    return Math.max(0, itemsOf(this.shown ?? firstPick)[key].length - 1)
  }

  /** A wheel's rows for the drum, for `pick`. */
  private wheelOf(key: WheelKey, pick: Pick): DrumWheel | null {
    const attached = this.attached
    if (!attached) return null
    const { pt, logos } = attached
    const rowHeight = wheelRow.height * pt
    if (key === 'lab') {
      const rows = labs.map((lab) => lab.id)
      return {
        rows,
        rowHeight,
        gap: wheelRow.logoGap * pt,
        widths: rows.map(() => rowHeight),
        paint: (context, index, top) => {
          const logo = logos[rows[index]]
          if (logo) context.drawImage(logo, 0, top, rowHeight, rowHeight)
        },
      }
    }
    const rows = itemsOf(pick)[key]
    const element = attached.elements.wheels[key]
    const font = this.fontOf(key)
    if (!element || !font) return null
    const colour = getComputedStyle(element).color
    measuring ??= document.createElement('canvas').getContext('2d')
    if (!measuring) return null
    measuring.font = font
    const metrics = measuring.measureText('Hg')
    // The DOM sets each row on a line as tall as the font (`leading-none`), centred in the row: the
    // baseline sits half the ascent less the descent below the middle.
    const baseline =
      rowHeight / 2 + (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
    return {
      rows,
      rowHeight,
      gap: wheelRow.gap * pt,
      widths: widthsIn(font, rows),
      paint: (context, index, top) => {
        context.font = font
        context.fillStyle = colour
        context.fillText(rows[index], 0, top + baseline)
      },
    }
  }

  /**
   * Shows `pick`: each wheel's list and row, and each wheel's place. A wheel a scroll turned is
   * landing already; a wheel whose list changed fades the new one in over the old and rolls in to
   * its row the way the turned wheel went, unless its row reads the same.
   */
  show(pick: Pick) {
    const before = this.shown
    this.shown = pick
    this.pick = pick
    this.left.set(pick.lab, pick)
    const turned = this.turned?.key
    const direction = this.turned?.direction ?? 1
    this.turned = null
    const attached = this.attached
    const moving = Boolean(attached?.ready && before && this.placed)
    const items = itemsOf(pick)
    this.measureLists(pick, moving)
    const versionFirst = labs[pick.lab].versionFirst ? 1 : 0
    const swapping = moving && !this.reduceMotion && this.versionFirst.get() !== versionFirst
    if (swapping && this.swap?.to !== versionFirst) this.swapTo(versionFirst)
    else if (!swapping) {
      this.swap = null
      this.versionFirst.jump(versionFirst)
    }
    // The wheels that move come in left to right, a beat apart, in the new lab's column order.
    const leftToRight: readonly WheelKey[] = versionFirst
      ? ['lab', 'version', 'tier', 'effort']
      : ['lab', 'tier', 'version', 'effort']
    const delays = new Map<WheelKey, number>()
    for (const key of leftToRight) {
      const listChanged = this.shownRows.get(key) !== items[key].join('\n')
      const rowChanged = Math.round(this.values[key].position.get()) !== Math.max(0, pick[key])
      if (key !== turned && (listChanged || rowChanged) && !this.reduceMotion)
        delays.set(key, delays.size * columnBeat)
    }
    for (const key of wheelKeys) {
      const values = this.values[key]
      const rows = items[key]
      const index = Math.max(0, pick[key])
      const changed = this.shownRows.get(key) !== rows.join('\n')
      const from = values.position.get()
      const wheel = attached?.ready && changed ? this.wheelOf(key, pick) : null
      if (wheel && attached) {
        attached.drum.setWheel(key, wheel, from)
        this.shownRows.set(key, rows.join('\n'))
      }
      if (!moving) {
        values.position.jump(index)
        values.fade.jump(1)
        continue
      }
      if (key === turned) continue
      // Another wheel's pick changed the list of one being turned (a lab landing while the tier
      // turns): its new list fades in where it is, and its scroll goes on turning it, unrolled, as
      // a roll fought the scroll and yanked the wheel back a row.
      if (this.turning.has(key)) {
        if (changed && !this.reduceMotion) {
          values.fade.jump(0)
          animate(values.fade, 1, listSwap)
        }
        continue
      }
      const delay = delays.get(key) ?? 0
      if (this.swap && (key === 'tier' || key === 'version')) {
        // The name's columns are swapping: the old row goes over to the new across the swap
        // (`swapTo`), in place.
        if (changed) this.leaving.set(key, { from, start: index, width: values.width.get() })
        values.fade.jump(1)
        values.position.jump(index)
        continue
      }
      if (changed) {
        // The new list fades in over the old as it rolls in by a row, the way the turned wheel
        // went; the old one rolls out with it, in its column at its own width. Where its row reads
        // the same it just stands in: two of the same row crossing dimmed it for 150 ms ("5.5" as
        // Opus's versions gave way to Haiku's), and only this wheel's row shows while another turns.
        const was = before ? itemsOf(before)[key][Math.round(from)] : undefined
        if (was === rows[index]) {
          this.leaving.delete(key)
          values.fade.jump(1)
          values.position.jump(index)
          continue
        }
        values.fade.jump(0)
        animate(values.fade, 1, { ...listSwap, delay })
        const start = index - Math.sign(direction || 1)
        this.leaving.set(key, { from, start, width: values.width.get() })
        if (this.reduceMotion) values.position.jump(index)
        else this.roll(key, index, start, delay)
      } else if (Math.round(from) !== index) {
        if (this.reduceMotion) values.position.jump(index)
        else this.roll(key, index, undefined, delay)
      }
    }
    this.placed = Boolean(attached?.ready)
    this.relayout()
    for (const key of wheelKeys) if (key !== turned) this.syncScroller(key)
  }

  /**
   * Leans the popover with a wheel strained `strain` rows off its row, the way its rows go (up
   * as the strain grows, the list's later rows being lower), on `leanSpring`, so as the wheel
   * clicks on to its next row and the strain goes, the popover springs back with a bounce.
   */
  private lean(strain: number) {
    const to = this.reduceMotion ? 0 : -strain * detentTuning.lean
    if (to === this.leanTo) return
    this.leanTo = to
    this.leaning?.stop()
    this.leaning = animate(this.options.leaned, to, detentTuning.leanSpring)
  }

  /**
   * Leans the popover with a wheel stretched `strain` rows past an end, as `lean` does with a
   * strain, but at once: the stretch has its own push and bounce (`wheeled`).
   */
  private leanWith(strain: number) {
    this.leaning?.stop()
    this.leanTo = -strain * detentTuning.lean
    this.options.leaned.set(this.leanTo)
  }

  /**
   * Puts `key`'s scroller on its picked row at once, unless a scroll is turning it, so the next
   * scroll starts from the row the wheel shows or is rolling to.
   */
  private syncScroller(key: WheelKey) {
    const scroller = this.attached?.elements.scrollers[key]
    if (!scroller?.clientHeight || !this.shown || this.turning.has(key)) return
    const top = Math.max(0, this.shown[key]) * rowScroll(scroller)
    // Kept even when it's there already: a list that shrank had the browser clamp its scroll.
    this.synced.set(key, top)
    if (Math.abs(scroller.scrollTop - top) >= 1) scroller.scrollTop = top
  }

  /**
   * Swaps the name's columns over to `versionFirst` (1 to put the version first): the two pass
   * each other on the drum, the one going left over the top and the one going right underneath,
   * half a row apart as they cross (`arcOf`), each going over from its old row to its new one at
   * the top of its arc, where they're furthest apart. On the wheels' landing spring.
   *
   * A swap can only be caught by one back, which reverses it from where it is: the same column
   * keeps the top, and it is as far from the end it now goes to as it was from where it set out,
   * so it arcs on, and shows the row it was showing, with no jump.
   */
  private swapTo(versionFirst: number) {
    const caught = this.swap
    const swap = caught
      ? { from: caught.to, to: caught.from, top: caught.top }
      : {
          from: this.versionFirst.get(),
          to: versionFirst,
          top: versionFirst ? ('version' as const) : ('tier' as const),
        }
    this.swap = swap
    const motion = animate(this.versionFirst, versionFirst, land)
    void motion.finished.then(() => {
      if (this.swap !== swap) return
      this.swap = null
      this.bendTo()
    })
    this.bendTo()
  }

  /**
   * How far `key`'s column has arced up the drum in a swap, in rows (up for the column passing
   * over the top, down for the other), and how far it has gone over from its old row to its new
   * one (0 to 1); null for a column not swapping.
   */
  private arcOf(key: WheelKey) {
    const swap = this.swap
    if (!swap || (key !== 'tier' && key !== 'version')) return null
    const through = Math.min(
      Math.max((this.versionFirst.get() - swap.from) / (swap.to - swap.from), 0),
      1,
    )
    const arc = swapArc * Math.sin(Math.PI * through) * (key === swap.top ? 1 : -1)
    // Over the middle fifth of the swap, as eased as the columns' slide.
    const eased = through * through * (3 - 2 * through)
    return { arc, into: Math.min(Math.max((eased - 0.4) / 0.2, 0), 1) }
  }

  /**
   * Measures each text wheel's rows for `pick`. A list that changed while `moving` keeps the old
   * one's widths, at the row it stayed at, for its width to go from on the spring.
   */
  private measureLists(pick: Pick, moving: boolean) {
    const attached = this.attached
    if (!attached?.ready) return
    const items = itemsOf(pick)
    for (const key of textKeys) {
      const list = this.lists[key]
      const font = this.fontOf(key)
      const rows = font ? widthsIn(font, items[key]).map((width) => width / attached.pt) : []
      const same = rows.length === list.rows.length && rows.every((w, i) => w === list.rows[i])
      if (same) continue
      if (moving && !this.reduceMotion) {
        list.before = this.widthOf(key)
        list.had = this.hasRows(key) > 0.5
        this.morph[key].jump(0)
        animate(this.morph[key], 1, follow)
      } else this.morph[key].jump(1)
      list.rows = rows
    }
  }

  /** How wide a text wheel shows now, in points: its row's at its position, from the old list's. */
  private widthOf(key: TextKey) {
    const list = this.lists[key]
    const now = widthAt(list.rows, this.values[key].position.get())
    return list.before + (now - list.before) * this.morph[key].get()
  }

  /** Whether a text wheel has rows (0 to 1, as it goes from the old list's to the new one's). */
  private hasRows(key: TextKey) {
    const list = this.lists[key]
    const had = list.had ? 1 : 0
    return had + ((list.rows.length > 0 ? 1 : 0) - had) * this.morph[key].get()
  }

  /**
   * Places the wheels and sizes the content for where they are now: each text wheel as wide as
   * its row at its position, so a turn toward a longer row widens it (and the popover and the
   * pill) as it goes, uncovering the row's cut end, and one toward a shorter row narrows it,
   * cutting the row it leaves.
   */
  private relayout() {
    const attached = this.attached
    if (!attached?.ready || !this.placed) return
    const widths = {
      tier: this.widthOf('tier'),
      version: this.widthOf('version'),
      effort: this.widthOf('effort'),
    }
    // The name's columns slide over eased in and out, so near the swap's ends, where its arc has
    // them least apart, they've hardly moved toward each other.
    const v = this.versionFirst.get()
    this.layout = layoutOf(widths, v * v * (3 - 2 * v), this.hasRows('effort'))
    const { places, width } = this.layout
    const { pt } = attached
    for (const key of wheelKeys) {
      // From the content's middle, in layout px, where the drum's middle is.
      this.values[key].x.jump((places[key].x - width / 2) * pt)
      this.values[key].width.jump(places[key].width * pt)
    }
    this.options.contentWidth.jump(width)
    const anchor = this.anchor
    if (anchor) this.options.shift.jump(anchor.at - this.pointOf(anchor.key, anchor.share))
  }

  /**
   * Where the point `share` of the way across `key` (0 to 1) is across the picker, in points, with
   * the popover where the pill centres it (no `shift`): the content starts half its width left of
   * the pill's middle.
   */
  private pointOf(key: WheelKey, share: number) {
    if (!this.layout) return 0
    const { places, width } = this.layout
    const place = places[key]
    return picker.right - picker.width(width) / 2 - width / 2 + place.x + place.width * share
  }

  /**
   * Keeps the point of `key` under the pointer where it is from now on, while the picker stays
   * open: as the wheel turns, and as the wheels after it turn to match, the content grows and
   * shrinks around that point, so the pointer stays over the same wheel without following it. A
   * wheel the pointer is in the middle of grows both ways alike; one it's a quarter of the way
   * across grows a quarter to the left and three quarters to the right. Each scroll keeps the
   * point it starts on, from where the popover is then, so nothing jumps.
   */
  private keep(key: WheelKey) {
    if (!this.open) return
    const rect = this.attached?.elements.wheels[key]?.getBoundingClientRect()
    const across = rect && rect.width > 0 ? (this.pointerX - rect.left) / rect.width : 0.5
    const share = Math.min(Math.max(across, 0), 1)
    this.anchor = { key, share, at: this.pointOf(key, share) + this.options.shift.get() }
  }

  /** The picker opened or closed (rows above and below only show open), or the motion setting. */
  setState(open: boolean, reduceMotion: boolean) {
    this.open = open
    if (!open) this.anchor = null
    if (!open) this.lean(0)
    this.reduceMotion = reduceMotion
    for (const key of wheelKeys) this.reveal(key)
    this.bendTo()
    // Opening puts each scroller on its row, in case its rows' spacing changed while closed.
    if (open) for (const key of wheelKeys) this.syncScroller(key)
  }

  /**
   * A scroll is landing `key` on `row`: the wheels after it turn to match (`turn`), and a lab left
   * comes back to where it was.
   */
  private settle(key: WheelKey, row: number) {
    const before = this.pick
    if (!before) return
    const next = turn(before, key, row, this.left)
    const same = wheelKeys.every((each) => next[each] === before[each])
    if (same) return
    this.turned = { key, direction: row - before[key] }
    this.pick = next
    this.options.onPick(next)
  }

  private reveal(key: WheelKey, delay = 0) {
    const shown =
      this.open && (this.hovered === key || this.turning.has(key) || this.rolling.has(key))
    animate(this.values[key].reveal, shown ? 1 : 0, { ...swap, delay })
  }

  /**
   * Rolls `key` to `row` on its own, from `from` (rows) after `delay` (s): on the drum, its rows
   * above and below showing as they do when it turns, so a row rolling in passes over the drum and
   * through the glass rather than being cut at the middle band's edge, and hidden again once it
   * has landed.
   */
  private roll(key: WheelKey, row: number, from?: number, delay = 0) {
    const roll = (this.rolls.get(key) ?? 0) + 1
    this.rolls.set(key, roll)
    this.rolling.add(key)
    this.reveal(key, delay)
    this.bendTo()
    // It has landed once it shows its row, well before its spring counts as at rest.
    const position = this.values[key].position
    const far = Math.abs((from ?? position.get()) - row) >= 0.05
    const landed = () => {
      stopWatching()
      if (this.rolls.get(key) !== roll) return
      this.rolling.delete(key)
      this.reveal(key)
      this.bendTo()
    }
    const stopWatching = position.on('change', (now) => {
      if (far && Math.abs(now - row) < 0.05) landed()
    })
    this.rollMotions.get(key)?.stop()
    if (from !== undefined) position.jump(from)
    const motion = animate(position, row, { ...land, delay })
    this.rollMotions.set(key, motion)
    void motion.finished.catch(() => {}).then(landed)
  }

  /** A scroll has started to turn `key`: it reveals its rows, bends, and stops a roll under way. */
  private startTurning(key: WheelKey) {
    this.turning.add(key)
    this.keep(key)
    this.rolls.set(key, (this.rolls.get(key) ?? 0) + 1)
    this.rolling.delete(key)
    this.rollMotions.get(key)?.stop()
    this.reveal(key)
    this.bendTo()
  }

  /**
   * The scroll turning `key` has ended on `row`: the wheels after it turn to match. Unless
   * `place`, a snap still going lands the wheel on its row.
   */
  private stopTurning(key: WheelKey, row: number, place = true) {
    this.turning.delete(key)
    if (place) this.values[key].position.set(row)
    this.settle(key, row)
    this.reveal(key)
    this.bendTo()
  }

  /** The wheel under the pointer at `x` (client px). */
  private wheelAt(x: number) {
    const wheels = this.attached?.elements.wheels
    if (!wheels) return null
    const found = wheelKeys.find((key) => {
      const rect = wheels[key]?.getBoundingClientRect()
      return rect && rect.width > 0 && x >= rect.left && x <= rect.right
    })
    return found ?? null
  }

  /**
   * Draws the wheels with the drum, into `elements.canvas`, and turns them as their scrollers
   * scroll. Returns what takes it all down again.
   */
  attach(elements: Elements) {
    const { grown } = this.options
    const drum = new Drum(elements.canvas)
    const hasScrollEnd = 'onscrollend' in window
    const logos: Partial<Record<LabId, HTMLImageElement>> = {}
    const attached = { elements, drum, pt: 0, dpr: 0, ready: false, logos, inks: '' }
    this.attached = attached
    this.shownRows.clear()
    this.placed = false
    const draw = () => {
      if (!attached.ready) return
      const frames = new Map<string, DrumWheelFrame>()
      for (const key of wheelKeys) {
        const values = this.values[key]
        const swapping = this.arcOf(key)
        const position = values.position.get() + (swapping?.arc ?? 0)
        const leaving = this.leaving.get(key)
        frames.set(key, {
          position,
          x: values.x.get(),
          width: values.width.get(),
          reveal: values.reveal.get(),
          held: swapping ? Math.round(values.position.get()) : undefined,
          fade: swapping && leaving ? swapping.into : values.fade.get(),
          before: leaving && {
            position: leaving.from + position - leaving.start,
            x: values.x.get(),
            width: leaving.width,
            held: swapping ? Math.round(leaving.from) : undefined,
          },
        })
      }
      drum.draw(
        frames,
        grown.get(),
        this.bend.get(),
        popover.width(this.options.contentWidth.get()) * attached.pt,
      )
    }
    // Drawn in Motion's render step: a change from a spring comes in Motion's update step, so the
    // drum draws in that same frame, with the glass the springs move. On a frame of its own it drew
    // a frame behind the popover's box, and one more frame after each spring had ended. Motion
    // runs a callback queued twice in a frame once.
    const schedule = () => frame.render(draw)

    // The drum's size follows the point size and the screen's density.
    const size = () => {
      const pt = parseFloat(getComputedStyle(elements.content).fontSize) / popoverContent.fontSize
      if (!(pt > 0)) return false
      const dpr = window.devicePixelRatio || 1
      const changed = pt !== attached.pt || dpr !== attached.dpr
      attached.pt = pt
      attached.dpr = dpr
      drum.setMetrics({
        width: wheelRow.canvasWidth * pt,
        height: popover.height * pt,
        dpr,
        band: wheelRow.band * pt,
        fade: wheelRow.fade * popoverContent.fontSize * pt,
        pt,
      })
      return changed
    }
    const redraw = () => {
      if (!attached.ready || !this.shown) return
      this.shownRows.clear()
      const pick = this.shown
      for (const key of wheelKeys) {
        const wheel = this.wheelOf(key, pick)
        if (!wheel) continue
        drum.setWheel(key, wheel, this.values[key].position.get(), true)
        this.shownRows.set(key, itemsOf(pick)[key].join('\n'))
      }
      this.placed = true
      this.measureLists(pick, false)
      this.versionFirst.jump(labs[pick.lab].versionFirst ? 1 : 0)
      this.relayout()
      schedule()
    }
    size()
    // Only a new point size or screen density draws everything again. The canvas is sized in
    // points, so its device pixels change with exactly those; the content also resizes as its DOM
    // rows change to a new pick, and drawing again then would cut the pick's springs short (the
    // name's columns swapping, a new list's width) by jumping them to where they end.
    const watching = new AbortController()
    watchCanvasPixels(
      elements.canvas,
      () => {
        if (size()) redraw()
      },
      watching.signal,
    )

    // Draw once the font and the marks have loaded, then hide the DOM's rows.
    let live = true
    const openaiFill = () =>
      elements.openaiMark ? getComputedStyle(elements.openaiMark).fill : '#000'
    const load = async () => {
      attached.inks = this.inksOf(elements)
      const fonts = (['tier', 'effort'] as const).map((key) => this.fontOf(key))
      const [marks] = await Promise.all([
        Promise.all(labs.map((lab) => markImage(lab.id, openaiFill()))),
        ...fonts.map((font) => (font ? document.fonts.load(font) : [])),
      ])
      if (!live) return
      for (const [index, lab] of labs.entries()) attached.logos[lab.id] = marks[index]
      attached.ready = true
      redraw()
      elements.content.toggleAttribute('data-drawn', true)
    }
    void load().catch(() => {})

    // The theme turned: draw again in its colours, of which only OpenAI's mark is an image. A
    // moment later, once the page's colours have settled.
    let inkCheck = 0
    const checkInks = () => {
      inkCheck = 0
      const inks = this.inksOf(elements)
      if (inks === attached.inks || !attached.ready) return
      attached.inks = inks
      void markImage('openai', openaiFill())
        .then((mark) => {
          if (!live) return
          attached.logos.openai = mark
          redraw()
        })
        .catch(() => {})
    }
    const unsubscribeTone = subscribeSceneTone(() => {
      if (!inkCheck) inkCheck = window.setTimeout(checkInks, 50)
    })

    // Every move redraws, and a row passing the middle under a scroll ticks.
    const relayout = () => this.relayout()
    const unsubscribe = [
      grown.on('change', schedule),
      this.bend.on('change', schedule),
      this.versionFirst.on('change', relayout),
      this.options.contentWidth.on('change', schedule),
    ]
    for (const key of textKeys) {
      unsubscribe.push(this.values[key].position.on('change', relayout))
      unsubscribe.push(this.morph[key].on('change', relayout))
    }
    let lastTick = 0
    for (const key of wheelKeys) {
      const values = this.values[key]
      for (const value of Object.values(values)) unsubscribe.push(value.on('change', schedule))
      // A turning wheel clicks once a row, as the row comes to the middle.
      let row = Math.round(values.position.get())
      unsubscribe.push(
        values.position.on('change', (position) => {
          const now = Math.min(Math.max(Math.round(position), 0), this.lastRow(key))
          if (now === row) return
          const forward = now > row
          row = now
          if (!this.turning.has(key) || performance.now() - lastTick < tickEvery) return
          lastTick = performance.now()
          play('select', { emphasis: 'strong', direction: forward ? 'forward' : 'back' })
        }),
      )
      // The wheel follows its scroller, in snap points, and lands once the scroll has ended.
      const scroller = elements.scrollers[key]
      if (!scroller) continue
      let quiet = 0
      // Which end the wheel is stretched past (1 the last row, -1 the first) and that end's row;
      // where the stretch is shown from (the end row, or where a scroll back has taken the wheel);
      // and the stretch, as a push (`pushed`, through the rubber band) or a bounce (from `from` at
      // `speed`, `elapsed` s in), which a frame loop runs while there is one.
      let side = 0
      let end = 0
      let base = 0
      let mode: 'push' | 'bounce' | null = null
      let pushed = 0
      let pushedAt = 0
      let from = 0
      let speed = 0
      let elapsed = 0
      let still = true
      // The hold on a row (`detent`): the row it holds, where that puts the wheel, the snap on to a
      // new row (`snap`, added to `target` and springing to none), and the scroll's speed.
      let held: Held = { row: 0, lock: 0 }
      let target = 0
      const snap = motionValue(0)
      let snapping: AnimationPlaybackControls | undefined
      let scrollAt = 0
      let scrollWas = 0
      let scrollSpeed = 0
      // How strong the hold was at the last scroll event, so a change in it goes through the snap.
      let lastHold = 1
      unsubscribe.push(
        // The snap moves the wheel whether or not it's still turning: a turn can end mid-snap, and
        // the snap lands it. Not while it rolls to a pick, which moves it itself.
        snap.on('change', (now) => {
          if (!mode && !this.rolling.has(key)) values.position.set(target + now)
        }),
      )
      // Folds a step in what the wheel shows that the scroll didn't make into the snap, which springs
      // it away at the speed it had, so a quick run of snaps rolls on rather than starting from rest.
      const snapBy = (step: number, velocity = snap.getVelocity()) => {
        if (this.reduceMotion || Math.abs(step) < 1e-6) return
        snapping?.stop()
        snap.jump(snap.get() + step)
        snapping = animate(snap, 0, { ...detentTuning.snap, velocity })
      }
      // A turn starts held on the row its scroll is on, and from where the wheel is: a wheel caught
      // rolling to a pick, its scroller already on the new row, goes on from where the roll had it,
      // at the roll's speed, rather than breaking away at once from the row it was leaving.
      const begin = () => {
        if (this.turning.has(key)) return
        const velocity = values.position.getVelocity()
        const was = values.position.get()
        this.startTurning(key)
        const raw = scroller.scrollTop / rowScroll(scroller)
        held = { row: Math.round(raw), lock: 0 }
        target = heldOn(raw, held, 1)
        lastHold = 1
        scrollSpeed = 0
        scrollAt = 0
        snapping?.stop()
        snap.jump(0)
        snapBy(was - target, velocity)
      }
      // A turn lands on `row`: the popover stops leaning, and a snap still going carries on to it.
      const land = (row: number) => {
        this.lean(0)
        target = row
        this.stopTurning(key, row, !snap.isAnimating())
      }
      // The wheel stream: which way, when its last event came, its last event's size, how many
      // events in a row have been no bigger than the one before, its biggest, and whether it has
      // bounced, after which the rest of it is ignored.
      let streamWay = 0
      let streamAt = -Infinity
      let last = 0
      let shrinking = 0
      let growing = 0
      let biggest = 0
      let bounced = false
      const stretch = () =>
        mode === 'push' ? stretched(pushed) : mode === 'bounce' ? bounceAt(from, speed, elapsed) : 0
      // Past an end the wheel stays on its end row and the popover leans with the stretch instead
      // (Imo: "if its like the first or last item there should also be a lean instead of the
      // elastic that we made for the wheel"). A snap on to the end row still going carries on, or
      // the wheel would jump the rest of the way as it reached the end.
      const show = (now = stretch()) => {
        values.position.set(base + snap.get())
        this.leanWith(side * now)
      }
      // Motion schedules a step once however often it's asked, and cancelling one that isn't
      // scheduled does nothing.
      const stop = () => cancelFrame(step)
      // The stretch is over. At the end row its turn is over; scrolled back, the wheel just
      // follows the scroll on.
      const settle = () => {
        stop()
        const atEnd = base === end
        mode = null
        side = 0
        values.position.set(base + snap.get())
        if (!this.turning.has(key) || !(atEnd || still)) return
        land(atEnd ? end : Math.round(base))
      }
      const bounce = (rowsPerSecond: number) => {
        from = bounceFrom(stretch())
        speed = rowsPerSecond
        elapsed = 0
        mode = 'bounce'
      }
      const step = ({ delta }: FrameStep) => {
        const seconds = delta / 1000
        if (mode === 'push') {
          pushed *= Math.exp(-seconds / wearOff)
          // No push for a stream's gap: the fingers have stopped, and it springs back.
          if (performance.now() - pushedAt > streamGap) bounce(0)
        } else elapsed += seconds
        // Only a bounce settles: a push holds while it's coming, however slight (a slow push, a few
        // pixels an event, never built up before it was settled), and bounces once it stops.
        const now = stretch()
        if (mode === 'bounce' && elapsed > 0.1 && now < bounceRest) settle()
        else show(now)
      }
      // The step shows the stretch, in this frame's update, before the drum draws it.
      const run = () => frame.update(step, true)
      const ended = () => {
        window.clearTimeout(quiet)
        still = true
        if (!this.turning.has(key) || mode) return
        // (A scroll ends at once on reaching an end, mid-snap: the snap lands it.)
        const row = Math.round(scroller.scrollTop / rowScroll(scroller))
        land(Math.min(Math.max(row, 0), this.lastRow(key)))
      }
      const scrolled = () => {
        const top = scroller.scrollTop
        // Scroll events at the place a pick put the scroller are the pick's, not a turn.
        const synced = this.synced.get(key)
        if (synced !== undefined && Math.abs(top - synced) < 1) return
        this.synced.delete(key)
        if (!scroller.clientHeight) return
        still = false
        if (!hasScrollEnd) {
          window.clearTimeout(quiet)
          quiet = window.setTimeout(ended, scrollQuiet)
        }
        begin()
        const raw = top / rowScroll(scroller)
        // The scroll's speed, rows a second: up at once with a quicker event, so a sudden fast
        // move lets go straight away, and down over about 80 ms, so a slowing one is held again
        // gradually rather than flickering between held and let go from one event to the next.
        const at = performance.now()
        if (scrollAt) {
          const gap = Math.max(at - scrollAt, 1)
          const now = (Math.abs(raw - scrollWas) * 1000) / gap
          scrollSpeed =
            now > scrollSpeed ? now : now + (scrollSpeed - now) * Math.exp(-gap / speedFalls)
        }
        scrollAt = at
        scrollWas = raw
        const hold = this.reduceMotion ? 0 : holdAt(scrollSpeed)
        const next = detent(raw, held, hold)
        // Where the wheel would show at this scroll as it was held at the last event: anything
        // between that and where it shows now the scroll didn't make, and it goes through the snap.
        // That's the snap on to the next row's middle as the hold lets go, and the hold coming or
        // going with the scroll's speed, which jumped the wheel by up to a third of a row in a
        // frame. Taken at this scroll, so as the hold wears away a fast scroll isn't trailed by it.
        const stayed = heldOn(raw, held, lastHold)
        target = next.shown
        held = next.held
        lastHold = hold
        // The popover leans with the strain, none while the wheel is clicked on to its row.
        this.lean(held.lock ? 0 : strained(raw - held.row) * hold)
        snapBy(stayed - target)
        // Scrolled back while stretched, the wheel follows the scroll and the stretch goes on
        // over it, so nothing jumps; within a fiftieth of a row of the end it's still at the end.
        // (A stretch's frame loop shows it.)
        if (mode) {
          base = Math.abs(target - end) < 0.02 ? end : target
          return
        }
        values.position.set(target + snap.get())
      }
      // The browser stops a scroll at the wheel's ends (`overscroll-none`). A wheel event there,
      // the way the scroller can't go, stretches the wheel past the end instead.
      const wheeled = (event: WheelEvent) => {
        const way = Math.sign(event.deltaY)
        if (way === 0 || !scroller.clientHeight) return
        const pixels = Math.abs(event.deltaY * wheelUnit(event, scroller.clientHeight))
        const gap = event.timeStamp - streamAt
        // A momentum's tail can stall for a moment but never comes back bigger: a stream that has
        // bounced carries on through a pause, unless the scroll pushes harder than its last event.
        const carriesOn = bounced && gap < tailStall && pixels <= last * grownBy
        const lone = way !== streamWay || (gap > streamGap && !carriesOn)
        // (A new stream's counts start again below, from no last event.)
        if (lone) {
          streamWay = way
          last = 0
          biggest = 0
          bounced = false
        }
        streamAt = event.timeStamp
        shrinking = last > 0 && pixels <= last ? shrinking + 1 : 0
        growing = last > 0 && pixels > last * grownBy ? growing + 1 : 0
        // A new flick can start before the last one's momentum has died (Imo, flicking again and
        // again at an end: "it's extremely inconsistent"), with no pause between them: two events
        // in a row that each grow by a tenth are fingers again, as momentum only fades (Chrome's
        // coalesced events wobble, but rarely up twice running), and the push starts afresh.
        if (bounced && growing >= 2) {
          bounced = false
          biggest = 0
        }
        last = pixels
        biggest = Math.max(biggest, pixels)
        if (this.reduceMotion || bounced) return
        const range = scroller.scrollHeight - scroller.clientHeight
        if (way > 0 ? scroller.scrollTop < range - 1 : scroller.scrollTop > 1) return
        const rows = pixels / rowScroll(scroller, range)
        // Rows a second: a lone event's delta over `loneSpan`, otherwise over the gap since the
        // stream's last event.
        const rate = rows / (lone ? loneSpan : Math.max(gap, 4) / 1000)
        // Fading: `fadeRun` events in a row, each no bigger than the one before, down to under
        // `fadeTo` of the stream's biggest. Momentum fades like that, smoothly, event after event;
        // fingers wobble (three in a row under 0.85 of the biggest took a push for momentum
        // within 50 ms and dropped it).
        const fading = shrinking >= fadeRun && pixels < fadeTo * biggest
        if (side !== way) {
          side = way
          mode = null
        }
        begin()
        end = way > 0 ? this.lastRow(key) : 0
        base = end
        // Momentum bounces, and the rest of its stream is ignored. A lone event, a notch, bounces
        // too, but fingers that go on pushing take over from it. (A lone event is never fading: it
        // starts its stream's counts.)
        if (fading || lone) {
          bounce(rate)
          bounced = fading
        } else {
          if (mode !== 'push') pushed = pushedFor(stretch())
          mode = 'push'
          pushed += Math.min(rows, pushMost)
          pushedAt = performance.now()
        }
        run()
      }
      scroller.addEventListener('scroll', scrolled, { passive: true })
      scroller.addEventListener('wheel', wheeled, { passive: true })
      scroller.addEventListener('scrollend', ended)
      unsubscribe.push(() => {
        window.clearTimeout(quiet)
        stop()
        snapping?.stop()
        scroller.removeEventListener('scroll', scrolled)
        scroller.removeEventListener('wheel', wheeled)
        scroller.removeEventListener('scrollend', ended)
      })
    }

    // A scroll over the open picker between its wheels scrolls nothing, not the page; over a wheel
    // its scroller takes it.
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !this.open) return
      const target = event.target
      if (target instanceof Element && target.closest('[data-wheel-scroller]')) return
      event.preventDefault()
    }
    const onMove = (event: PointerEvent) => {
      this.pointerX = event.clientX
      const key = this.open ? this.wheelAt(event.clientX) : null
      if (key === this.hovered) return
      const was = this.hovered
      this.hovered = key
      if (was) this.reveal(was)
      if (key) this.reveal(key)
    }
    const onLeave = () => {
      const was = this.hovered
      this.hovered = null
      if (was) this.reveal(was)
    }
    for (const key of wheelKeys) this.syncScroller(key)
    elements.button.addEventListener('wheel', onWheel, { passive: false })
    elements.button.addEventListener('pointermove', onMove)
    elements.button.addEventListener('pointerleave', onLeave)

    return () => {
      live = false
      cancelFrame(draw)
      window.clearTimeout(inkCheck)
      watching.abort()
      unsubscribeTone()
      for (const stop of unsubscribe) stop()
      for (const motion of this.rollMotions.values()) motion.stop()
      this.rollMotions.clear()
      elements.button.removeEventListener('wheel', onWheel)
      elements.button.removeEventListener('pointermove', onMove)
      elements.button.removeEventListener('pointerleave', onLeave)
      elements.content.removeAttribute('data-drawn')
      this.attached = null
    }
  }
}
