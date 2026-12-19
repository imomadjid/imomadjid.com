import { play } from 'cuelume'
import { animate, cancelFrame, frame, motionValue } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'

import { subscribeSceneTone } from '#/components/about/shared/scene-dark'
import { Drum } from '#/doohickeys/model-picker/drum'
import type { DrumWheel, DrumWheelFrame } from '#/doohickeys/model-picker/drum'
import { markPaths } from '#/doohickeys/model-picker/marks'
import { firstPick, itemsOf, labs, turn } from '#/doohickeys/model-picker/models'
import type { LabId, Pick } from '#/doohickeys/model-picker/models'
import { picker, popover, popoverContent, wheelRow } from '#/doohickeys/model-picker/scene'
import { watchCanvasPixels } from '#/lib/gallery-gpu'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { wheelUnit } from '#/lib/wheel-unit'

// The Model Picker's wheels (src/doohickeys/model-picker/hero.tsx): what each one
// shows and where, drawn on the drum (`drum.ts`), turned by the browser's own scroll snap (each
// wheel's `WheelScroller`, hero.tsx), ticking as the hold lets go on to each row, and each row's width,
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
 * UIScrollView's rubber band, (1 - 1 / (x / d + 1)) d: as far as `x` at first, less and less the
 * further it goes, and never as far as `d`, either way. The hold's strain (`strained`), the push
 * past an end and the momentum's lean (`flungBy`) all go through it.
 */
const rubberBand = (x: number, d: number) => Math.sign(x) * d * (1 - 1 / (Math.abs(x) / d + 1))
/**
 * Past an end the wheel stays on its end row and the popover leans instead (Imo: "if its like the
 * first or last item there should also be a lean instead of the elastic that we made for the
 * wheel"), by how far the scroll has pushed past the end, through the rubber band with x scaled by
 * 0.55, as UIScrollView's is, and d `endReach` (rows): it holds while the fingers keep pushing and
 * goes no further than `endReach`. It springs back on `leanSpring`, as the in-list lean does, once
 * the push stops.
 *
 * A wheel event has no phase, so the wheel reads one from the stream of them: a stream ends after
 * `streamGap` without an event, or turned back, and its push with it (a web page can't tell fingers
 * resting on the trackpad from lifted ones). Once its deltas fade it's momentum, whose pushes count
 * no more, as WebKit and Chrome do on macOS ("Ignore the rest of a momentum scroll, which would
 * otherwise fight the spring animation", WebKit's ScrollingEffectsController): it leans the popover
 * by its speed instead (`flungBy`), so a flick leans and eases back as its momentum dies rather
 * than being held out for as long as it lasts (a stream that has let go carries on through a stall
 * of up to `tailStall`, unless an event comes bigger by `grownBy`: fingers again).
 *
 * It follows how far the fingers push, not how fast: a push that wore off as it came in showed
 * their speed, and on a long scroll fell back while they still pushed and pulsed with them (Imo:
 * "see if there's any jittering or there's any, you know, shivering in the popover lean"; see
 * notes.md).
 */
const endReach = 0.25
/**
 * How long a flick's momentum leans the popover past an end before it springs back, in ms: a bump
 * out on the quicker spring and straight home. Our own, by eye.
 */
const endBounce = 150
/**
 * The popover's lean, in rows of strain, with a wheel turning at `speed` rows a second, through the
 * rubber band to the same `endReach`: `detentTuning.momentumLean` rows a row a second at first,
 * less and less as it goes.
 */
const flungBy = (speed: number) => rubberBand(speed * detentTuning.momentumLean, endReach)
/** Wheel events further apart than this, in ms, are separate scrolls (WebKit and Chrome 100). */
const streamGap = 120
/** The longest stall, in ms, a stream that has let go carries on through. */
const tailStall = 1000
/** An event this much bigger than the one before has grown: fingers, not momentum. */
const grownBy = 1.1
/** A scroll with no event for this long, in ms, has stopped moving, ended or not. */
const scrollStall = 80
/** How quickly a stream's measured speed follows its events, a time constant in ms. */
const streamEase = 50
/** A stream is momentum once this many events in a row haven't grown, to under `fadeTo` of its biggest. */
const fadeRun = 5
const fadeTo = 0.75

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
 * by eye: no app's wheel does this. They were tuned live in a DialKit panel on the dev tools, now
 * gone (Imo: "You can go ahead and remove dial kit for this component"): these are the values he
 * settled on.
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
   * (`WheelScroller` in hero.tsx). The browser's snap decides the row at half of it, so this, not `breakaway`, is how
   * far a hand has to go. Four, Imo's by feel: it was two, then six ("6 feels nice"), then three
   * ("Let's set it to 3"), then four ("Now set it to 4").
   */
  scrollPerRow: 4,
  /**
   * How far the whole popover leans with a wheel strained off its row, in points a row of strain
   * (Imo: "when we are attempting to scroll with the effort ... the whole glass popover should
   * slightly go in that direction, up or down, and then when it goes to the next position, it
   * should bounce back"): about 5.5 pt by the breakaway, where the strain is 0.14 row (Imo:
   * "make the popover lean 2x as far" than the first 20).
   */
  lean: 40,
  /**
   * The popover's spring as it follows the lean, and back as the wheel clicks on or a push lets
   * go: no bounce, the springing back is the bounce (Imo: "the snap to the return position is
   * already the bounce, so there shouldn't be another bounce on top"). It was 0.5, past its place
   * by about 1 pt and back.
   */
  leanSpring: toMotion(spring(0.35, 0)),
  /**
   * How far the popover leans with a wheel's momentum, in rows of strain a row a second (through
   * `flungBy`'s rubber band): about 6 pt at 10 rows a second (Imo: "initially a quick lean with
   * the first scroll then it doesnt immediately snap back but sort of lingers as the momentum slows
   * and it settles on a row"). Our own, by eye.
   */
  momentumLean: 0.04,
  /**
   * The spring the popover follows a wheel's momentum on, quicker than `leanSpring`, so a flick
   * leans it at once and the lean comes off as the momentum does, rather than trailing it (Imo:
   * "please make the momentum lean snappier"); the strain's lean and the spring back after a click
   * keep `leanSpring`. Our own, by eye.
   */
  momentumSpring: toMotion(spring(0.2, 0)),
}
/** How quickly a scroll's measured speed falls back, a time constant in ms. */
const speedFalls = 80
/**
 * How long a flick's lean lingers as its momentum dies, a time constant in ms: kept from while the
 * hold is under half there (above 6.5 rows a second), so a slow scroll's strain and click are as
 * they were (Imo: "doesnt immediately snap back but sort of lingers as the momentum slows"). Our
 * own, by eye.
 */
const lingerFor = 400
/** How far a wheel held on its row shows `off` rows of scroll off it. */
const strained = (off: number) => rubberBand(off * detentTuning.give, detentTuning.reach)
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

/**
 * A wheel held at least this much (`holdAt`: 1 slow, 0 fast) as it clicks on to a row picks the
 * row there and then, turning the wheels after it (`scrolled`). Half way, our own.
 */
const liveHold = 0.5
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
  /**
   * How far the popover leans, in points down (`lean`): with a wheel strained off its row or
   * turning fast, or pushed past an end.
   */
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

/** One context to measure rows with, made the first time it's needed. */
let measuring: CanvasRenderingContext2D | null = null
const measurer = () => (measuring ??= document.createElement('canvas').getContext('2d'))
/** The widths of `rows` set in `font`, in CSS px. */
function widthsIn(font: string, rows: readonly string[]) {
  const context = measurer()
  if (!context) return rows.map(() => 0)
  context.font = font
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
  /** The wheel that last leaned the popover: only it lets the lean go (`lean`). */
  private leanBy: WheelKey | null = null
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
    if (this.reduceMotion) this.bend.jump(0)
    else animate(this.bend, this.open && busy ? 1 : 0, follow)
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
    const measure = measurer()
    if (!measure) return null
    measure.font = font
    const metrics = measure.measureText('Hg')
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
   * Leans the popover by `strain` rows of strain (a wheel's strain off its row, its momentum's or
   * its push past an end), the way its rows go (up as the strain grows, the list's later rows being
   * lower), on `leanSpring`, so as the wheel clicks on to its next row and the strain goes, the
   * popover springs back.
   */
  private lean(strain: number, key?: WheelKey, flung = false) {
    // Only the wheel that last leaned it lets it go, so one wheel's turn landing doesn't drop the
    // lean of another strained since.
    if (key) {
      if (strain === 0 && this.leanBy !== key) return
      this.leanBy = key
    }
    // Closed, it never leans: a scroll still ending (a snap, momentum, a stalled push's timer)
    // would lean the pill as it closes, and nothing would bring it back until the next scroll.
    const to = this.reduceMotion || !this.open ? 0 : -strain * detentTuning.lean
    if (to === this.leanTo) return
    this.leanTo = to
    this.leaning?.stop()
    this.leaning = animate(
      this.options.leaned,
      to,
      flung ? detentTuning.momentumSpring : detentTuning.leanSpring,
    )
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
    if (!open) {
      this.anchor = null
      this.lean(0)
    }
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

    // Every move redraws.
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
      // The wheel follows its scroller, in snap points, and lands once the scroll has ended.
      const scroller = elements.scrollers[key]
      if (!scroller) continue
      let quiet = 0
      // The hold on a row (`detent`): the row it holds, where that puts the wheel, the snap on to a
      // new row (`snap`, added to `target` and springing to none), and the scroll's speed.
      let held: Held = { row: 0, lock: 0 }
      let target = 0
      const snap = motionValue(0)
      let snapping: AnimationPlaybackControls | undefined
      let scrollAt = 0
      let scrollWas = 0
      let scrollWay = 0
      let stalled = 0
      let scrollSpeed = 0
      // How strong the hold was at the last scroll event, so a change in it goes through the snap.
      let lastHold = 1
      // Whether the wheel clicked on to the row it's locked on held (a slow turn, not a flick).
      let lockHeld = false
      // How far a flick leans the popover, the way it went, and when: it lingers (`lingerFor`).
      let linger = 0
      let lingerAt = 0
      let lingerWay = 0
      // Whether this turn has been a flick, its momentum leaning the popover.
      let flicked = false
      unsubscribe.push(
        // The snap moves the wheel whether or not it's still turning: a turn can end mid-snap, and
        // the snap lands it. Not while it rolls to a pick, which moves it itself.
        snap.on('change', (now) => {
          if (!this.rolling.has(key)) values.position.set(target + now)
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
        linger = 0
        flicked = false
        const velocity = values.position.getVelocity()
        const was = values.position.get()
        this.startTurning(key)
        const raw = scroller.scrollTop / rowScroll(scroller)
        held = { row: Math.round(raw), lock: 0 }
        target = heldOn(raw, held, 1)
        lastHold = 1
        lockHeld = false
        scrollSpeed = 0
        scrollAt = 0
        snapping?.stop()
        snap.jump(0)
        snapBy(was - target, velocity)
      }
      // A turn lands on `row`, and a snap still going carries on to it. The popover stops leaning,
      // unless a wheel stream is still coming: the scroll ends as it reaches an end, under fingers
      // or momentum still going, which lean it on past the end until the stream stops.
      const land = (row: number) => {
        window.clearTimeout(stalled)
        linger = 0
        if (performance.now() - streamAt < streamGap) leanPastEnd()
        else if (!endLean) this.lean(0, key)
        target = row
        this.stopTurning(key, row, !snap.isAnimating())
      }
      // The wheel stream: which way, when its last event came, its last event's size, how many
      // events in a row have been no bigger than the one before, its biggest, whether it has let
      // go (momentum), its speed (rows a second, eased over `streamEase`), and how far fingers have
      // pushed past the end, in rows.
      let streamWay = 0
      let streamAt = -Infinity
      let last = 0
      let shrinking = 0
      let growing = 0
      let biggest = 0
      let letGo = false
      let streamSpeed = 0
      let pushed = 0
      // While the popover leans past the end, the timer that springs it back once the stream has
      // stopped (`release`); none otherwise.
      let endLean = 0
      const leanPastEnd = () => {
        window.clearTimeout(endLean)
        endLean = window.setTimeout(release, streamGap)
      }
      // The stream past the end is over: the popover springs back, on the quicker spring after a
      // flick's bounce.
      const release = (flung = false) => {
        window.clearTimeout(endLean)
        if (endLean) this.lean(0, key, flung)
        endLean = 0
        pushed = 0
      }
      // Whether this stream's momentum has bounced off the end already.
      let bounced = false
      const ended = () => {
        window.clearTimeout(quiet)
        if (!this.turning.has(key)) return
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
        if (!hasScrollEnd) {
          window.clearTimeout(quiet)
          quiet = window.setTimeout(ended, scrollQuiet)
        }
        begin()
        // A touch past an end: iOS Safari rubber-bands the scroller itself (`overscroll-contain` for
        // a coarse pointer) and reports a scroll before its start or past its end while it's
        // stretched. Read as rows, that broke the hold away on to a row before the first, a click
        // and a blank row halfway through the stretch and another click as it sprang back, and its
        // quick spring back read as a flick, throwing the lean the other way (Imo, on his iPhone: "I
        // hear 2 clicks ... whenever I scroll down like 50% down ... I hear a click, and then when I
        // release my finger I hear another click"). The wheel reads the scroll held to its ends,
        // and what's past them leans the popover, as a trackpad's push past an end does.
        const unit = rowScroll(scroller)
        const endRow = Math.max(scroller.scrollHeight - scroller.clientHeight, 0) / unit
        const raw = Math.min(Math.max(top / unit, 0), endRow)
        const over = top / unit - raw
        // The scroll's speed, rows a second: up at once with a quicker event, so a sudden fast
        // move lets go straight away, and down over about 80 ms, so a slowing one is held again
        // gradually rather than flickering between held and let go from one event to the next.
        const at = performance.now()
        if (raw !== scrollWas) scrollWay = Math.sign(raw - scrollWas)
        if (scrollAt) {
          const gap = Math.max(at - scrollAt, 1)
          const now = (Math.abs(raw - scrollWas) * 1000) / gap
          scrollSpeed =
            now > scrollSpeed ? now : now + (scrollSpeed - now) * Math.exp(-gap / speedFalls)
        }
        // A scroll coming back toward the row it's held on, as the snap brings it back once the
        // fingers let go, is held however fast it goes: the hold wears away so a scroll can roll on
        // through, and coming back the wheel lurched away from its row by up to a sixth of a row.
        const returning = !held.lock && (raw - held.row) * (raw - scrollWas) < 0
        scrollAt = at
        scrollWas = raw
        // A wheel a slow turn clicked on to a row stays right on its middle until the scroll has come
        // up to the row, however fast it comes: the browser's snap carries it there once the fingers
        // lift, quickly, and the hold wearing away with that speed let the wheel slip back toward
        // the scroll, half way to the row it had left, and spring back on to its row as the snap
        // slowed (Imo: "why does it do this slow twitch after a slow scroll near the settle end").
        // A flick's clicks aren't held, so it still rolls on through.
        const hold = this.reduceMotion
          ? 0
          : returning || (held.lock && lockHeld)
            ? 1
            : holdAt(scrollSpeed)
        const next = detent(raw, held, hold)
        // Where the wheel would show at this scroll as it was held at the last event: anything
        // between that and where it shows now the scroll didn't make, and it goes through the snap.
        // That's the snap on to the next row's middle as the hold lets go, and the hold coming or
        // going with the scroll's speed, which jumped the wheel by up to a third of a row in a
        // frame. Taken at this scroll, so as the hold wears away a fast scroll isn't trailed by it.
        const stayed = heldOn(raw, held, lastHold)
        // The hold lets go on to a new row: the wheel clicks on to it.
        if (next.held.row !== held.row) {
          // It ticks once a row, here. It used to tick as the row it showed came to the middle,
          // and a slow scroll whose speed hovered about where the hold starts to wear away
          // (`holdAt`) carried the wheel back and forth over the middle and ticked twice or three
          // times a row (Imo: "When I scroll between rows slowly, I can hear 2 clicks ... but its
          // not all the time"); the hold lets go only past the breakaway, either way, so it can't
          // go back and forth.
          if (at - lastTick >= tickEvery) {
            lastTick = at
            const forward = next.held.row > held.row
            play('select', { emphasis: 'strong', direction: forward ? 'forward' : 'back' })
          }
          // A slow scroll's click picks the row there and then, so the wheels after it turn to
          // match at once rather than once the scroll has ended, which waited for the fingers to
          // lift and the browser's snap to finish (Imo: "start them on the click when slow"). A
          // fast one picks only where it lands, so a flick across rows doesn't turn them at every
          // row.
          if (hold >= liveHold)
            this.settle(key, Math.min(Math.max(next.held.row, 0), this.lastRow(key)))
          lockHeld = hold >= liveHold
        }
        target = next.shown
        held = next.held
        lastHold = hold
        // The popover leans with the strain, none while the wheel is clicked on to its row, and with
        // the wheel's speed as the hold wears away with it: a flick leans it at once, and as its
        // momentum slows the lean eases off with it, and the hold's strain and clicks take over
        // until it lands, when it springs back.
        const strain = held.lock ? 0 : strained(raw - held.row) * hold
        // The flick's lean, while it's still a flick (the hold under half there). Once its momentum
        // has slowed to where the hold takes over, it's gone at once and the popover springs back
        // on the quicker spring: easing off with the momentum's long tail, over a second and more,
        // it crept home (Imo: "wayyy to like mushy and not snappy at all near the end of a flick").
        const flinging = hold < liveHold
        let leanRows = strain + (flinging ? (1 - hold) * flungBy(scrollWay * scrollSpeed) : 0)
        // While it's a flick its lean lingers, easing off as it goes, so a row clicked on to on the
        // way doesn't drop the lean to nothing and lean it again.
        const lingering =
          flinging && lingerWay === scrollWay ? linger * Math.exp(-(at - lingerAt) / lingerFor) : 0
        if (leanRows * scrollWay < lingering) leanRows = scrollWay * lingering
        if (flinging) {
          linger = leanRows * scrollWay
          lingerAt = at
          lingerWay = scrollWay
          if (Math.abs(leanRows - strain) > Math.abs(strain)) flicked = true
        } else {
          linger = 0
          // The rest of a flick's momentum clicks the wheel on over its last rows, and leaned the
          // popover again at each, a wobble once it had sprung back: it stays home until the
          // momentum has died (the stall, below).
          if (flicked) leanRows = 0
        }
        // A flick's lean goes on the quicker spring, and so does its spring back.
        let flung = flicked
        if (over !== 0) {
          leanRows = rubberBand(over * 0.55, endReach)
          linger = 0
          flung = false
        }
        this.lean(leanRows, key, flung)
        // A scroll that stops without ending (fingers resting, or at an end, where the scroller
        // can't go) sends no more events: its speed goes, and the strain stays, held again: after a
        // fast drag the wheel was left a third of the way to its next row, barely held.
        window.clearTimeout(stalled)
        stalled = window.setTimeout(() => {
          linger = 0
          flicked = false
          // A finger resting on a stretch past an end sends nothing more: the lean holds, and
          // follows the stretch back as it springs back.
          if (over !== 0) return
          if (lastHold < 1 && !this.reduceMotion && this.turning.has(key)) {
            const now = scroller.scrollTop / rowScroll(scroller)
            const was = heldOn(now, held, lastHold)
            target = heldOn(now, held, 1)
            lastHold = 1
            scrollSpeed = 0
            snapBy(was - target)
            values.position.set(target + snap.get())
            if (!endLean) this.lean(held.lock ? 0 : strained(now - held.row), key)
          } else if (!endLean) this.lean(strain, key)
        }, scrollStall)
        snapBy(stayed - target)
        values.position.set(target + snap.get())
      }
      // The browser stops a scroll at the wheel's ends (`overscroll-none`). A wheel event there,
      // the way the scroller can't go, leans the popover instead.
      const wheeled = (event: WheelEvent) => {
        const way = Math.sign(event.deltaY)
        if (way === 0 || !scroller.clientHeight) return
        const pixels = Math.abs(event.deltaY * wheelUnit(event, scroller.clientHeight))
        const gap = event.timeStamp - streamAt
        // A momentum's tail can stall for a moment but never comes back bigger: a stream that has
        // let go carries on through a pause, unless the scroll pushes harder than its last event.
        const carriesOn = letGo && gap < tailStall && pixels <= last * grownBy
        const lone = way !== streamWay || (gap > streamGap && !carriesOn)
        // (A new stream's counts start again below, from no last event.)
        if (lone) {
          streamWay = way
          last = 0
          biggest = 0
          letGo = false
          streamSpeed = 0
          bounced = false
          release()
        }
        streamAt = event.timeStamp
        shrinking = last > 0 && pixels <= last ? shrinking + 1 : 0
        growing = last > 0 && pixels > last * grownBy ? growing + 1 : 0
        // A new flick can start before the last one's momentum has died (Imo, flicking again and
        // again at an end: "it's extremely inconsistent"), with no pause between them: two events
        // in a row that each grow by a tenth are fingers again, as momentum only fades (Chrome's
        // coalesced events wobble, but rarely up twice running), and the push starts afresh.
        if (letGo && growing >= 2) {
          letGo = false
          biggest = 0
          pushed = 0
          bounced = false
        }
        last = pixels
        biggest = Math.max(biggest, pixels)
        const range = scroller.scrollHeight - scroller.clientHeight
        const rows = pixels / rowScroll(scroller, range)
        // (A lone event's gap is the pause before it, so it counts for next to nothing.)
        const rate = rows / (Math.max(gap, 4) / 1000)
        streamSpeed += (rate - streamSpeed) * (1 - Math.exp(-gap / streamEase))
        // Fading: `fadeRun` events in a row, each no bigger than the one before, down to under
        // `fadeTo` of the stream's biggest. Momentum fades like that, smoothly, event after event;
        // fingers wobble (three in a row under 0.85 of the biggest took a push for momentum
        // within 50 ms and dropped it).
        if (shrinking >= fadeRun && pixels < fadeTo * biggest) letGo = true
        if (this.reduceMotion) return
        if (way > 0 ? scroller.scrollTop < range - 1 : scroller.scrollTop > 1) return
        // Fingers lean it by how far they've pushed, and it holds while they push. Momentum bounces
        // it once, as far as it was going fast, and springs straight back (`endBounce`), the rest
        // of the momentum let go by: leaning with the momentum's speed as it died, it took over a
        // second to come home (Imo: "the momentum of the popover lean is still too mushy ... should
        // we add a cap or something?").
        if (letGo) {
          if (bounced) return
          bounced = true
          const out = Math.max(Math.abs(flungBy(streamSpeed)), rubberBand(pushed * 0.55, endReach))
          this.lean(way * out, key, true)
          window.clearTimeout(endLean)
          endLean = window.setTimeout(() => release(true), endBounce)
          return
        }
        pushed += rows
        this.lean(way * rubberBand(pushed * 0.55, endReach), key)
        leanPastEnd()
      }
      scroller.addEventListener('scroll', scrolled, { passive: true })
      scroller.addEventListener('wheel', wheeled, { passive: true })
      scroller.addEventListener('scrollend', ended)
      unsubscribe.push(() => {
        window.clearTimeout(quiet)
        window.clearTimeout(endLean)
        window.clearTimeout(stalled)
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
