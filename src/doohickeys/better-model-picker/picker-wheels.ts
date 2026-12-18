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
 * Each scroller has this much empty scroll, in snap points, before its first row and after its
 * last, with no snap point in it, for a scroll to push the wheel past an end with (`stretched`).
 * Each push is taken and the scroller put back on the end row at once, so this needs only room
 * for one scroll event's push.
 */
export const endSlack = 2

/**
 * Past an end a scroll stretches the wheel out, as a drag past Motion's `dragConstraints` does
 * (Imo: "is it possible to have like the nice elasticity like in the drag constraints while like
 * trying to, you know, scroll past the edge while still not being that sort of weird pause
 * thing?"). What the scroll pushes past the end adds up, and wears off every frame, shrinking
 * with a time constant of `wearOff` (s), so a steady push holds the wheel out about as far as it
 * pushes in that time, more the faster it goes, and once the pushes stop or die away, as a
 * trackpad's momentum does, it eases back to the end row on its own. (Wearing off as an ease-out
 * started again at each push, a slow push's sparse events wore away before the next came and
 * showed half a pixel.) The wheel shows the push through UIScrollView's rubber
 * band, (1 - 1 / (x c / d + 1)) d with c 0.55 and d `stretchReach`, so it gives less the further
 * it goes and never reaches half a row. It never waits for the scroll to end, which held a long
 * flick out for 0.7 s, and never switches between following a push and springing back, which
 * made a momentum whose deltas wobble shiver. Our own values, by eye.
 */
const stretchReach = 0.5
const wearOff = 0.25
/** Once no push has come for `pushIdle`, it wears off quicker, over this (s). */
const wearOffIdle = 0.1
const stretched = (pushed: number) => stretchReach * (1 - 1 / ((pushed * 0.55) / stretchReach + 1))
/** A push past an end that has worn down to this (snap points), a third of a pixel, is over. */
const pushOver = 0.02
/** A push no scroll has added to for this long, in ms, is over once it has worn down. */
const pushIdle = 200
/** An input over a wheel counts as the person's for this long, in ms. */
const inputKeeps = 120
/** What Motion's frame loop tells a step: the time since the last frame, in ms. */
type FrameStep = { delta: number }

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
        // went, unless its row reads the same; the old one rolls out with it, in its column at its
        // own width.
        values.fade.jump(0)
        animate(values.fade, 1, { ...listSwap, delay })
        const was = before ? itemsOf(before)[key][Math.round(from)] : undefined
        const start = was === rows[index] ? index : index - Math.sign(direction || 1)
        this.leaving.set(key, { from, start, width: values.width.get() })
        if (start === index || this.reduceMotion) values.position.jump(index)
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
   * Puts `key`'s scroller on its picked row at once, unless a scroll is turning it, so the next
   * scroll starts from the row the wheel shows or is rolling to.
   */
  private syncScroller(key: WheelKey) {
    const scroller = this.attached?.elements.scrollers[key]
    if (!scroller?.clientHeight || !this.shown || this.turning.has(key)) return
    const top = (Math.max(0, this.shown[key]) + endSlack) * scroller.clientHeight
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
    this.reduceMotion = reduceMotion
    for (const key of wheelKeys) this.reveal(key)
    this.bendTo()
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

  /** The scroll turning `key` has ended on `row`: the wheels after it turn to match. */
  private stopTurning(key: WheelKey, row: number) {
    this.turning.delete(key)
    this.values[key].position.set(row)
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
      // Which end a scroll is pushing the wheel past (1 the last row, -1 the first), that end's
      // row, how far it has pushed (`stretched`), the most it has, when it last pushed, and
      // whether it is wearing off; where the stretch is shown from (the end row, or where a
      // scroll back has taken the wheel); the end a push is over at, whose scroll's leftovers
      // are ignored; where the scroll was last; and whether it has ended.
      let side = 0
      let end = 0
      let pushed = 0
      let peak = 0
      let pushedAt = 0
      let wearing = false
      let base = 0
      let over = 0
      let lastRaw = 0
      let still = true
      // The person's last input over the wheel, which way (1 down the list) and when: the
      // browser moves the scroller by itself as a scroll ends, which isn't theirs.
      let inputWay = 0
      let inputAt = -Infinity
      let touchedAt = -Infinity
      const theirs = (way: number) => {
        const now = performance.now()
        return (inputWay === way && now - inputAt < inputKeeps) || now - touchedAt < inputKeeps
      }
      const wheeled = (event: WheelEvent) => {
        inputWay = Math.sign(event.deltaY)
        inputAt = performance.now()
      }
      const touched = () => {
        touchedAt = performance.now()
      }
      const show = () => values.position.set(base + side * stretched(pushed))
      // A push past an end puts the scroller back on the end row at once, its scroll event
      // ignored: so it never sits in the slack, where the snap would bring it back once the
      // scroll ended and, caught by the wheel, pull it back a row, and a scroll back turns the
      // wheel from the end row at once.
      const toEnd = (row: number) => {
        const top = (row + endSlack) * scroller.clientHeight
        this.synced.set(key, top)
        scroller.scrollTop = top
        lastRaw = row
      }
      const stopWearing = () => {
        if (wearing) cancelFrame(wear)
        wearing = false
      }
      // The push has worn off. At the end row its turn is over, and the rest of its scroll, the
      // tail of a trackpad's momentum above all, turns the wheel no further; scrolled back, the
      // wheel just follows the scroll on.
      const wornOff = () => {
        stopWearing()
        const atEnd = base === end
        pushed = 0
        peak = 0
        values.position.set(base)
        if (atEnd) over = side
        side = 0
        if (!this.turning.has(key) || !(atEnd || still)) return
        this.stopTurning(key, atEnd ? end : Math.round(base))
      }
      // The push wears off every frame, and is over once it's worn down to nothing, after a real
      // push or once no push has come for a moment.
      const wear = ({ delta }: FrameStep) => {
        const idle = performance.now() - pushedAt > pushIdle
        pushed *= Math.exp(-delta / 1000 / (idle ? wearOffIdle : wearOff))
        if (pushed < pushOver && (peak > 2 * pushOver || idle)) wornOff()
        else show()
      }
      const push = (row: number, amount: number) => {
        end = row
        base = row
        pushed = Math.max(0, pushed + amount)
        peak = Math.max(peak, pushed)
        pushedAt = performance.now()
        show()
        if (!wearing) frame.update(wear, true)
        wearing = true
      }
      const ended = () => {
        window.clearTimeout(quiet)
        still = true
        // The scroll is over and the snap has brought the scroller back: a new one may push.
        over = 0
        if (!this.turning.has(key) || wearing) return
        const row = Math.round(scroller.scrollTop / scroller.clientHeight - endSlack)
        this.stopTurning(key, Math.min(Math.max(row, 0), this.lastRow(key)))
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
        const last = this.lastRow(key)
        const raw = top / scroller.clientHeight - endSlack
        // Once a push is over, the rest of its scroll past the end is none of the wheel's: it
        // follows again once a scroll comes back in among the rows.
        if (over !== 0 && (over > 0 ? raw >= last - 0.01 : raw <= 0.01)) {
          if (over > 0 ? raw > last : raw < 0) toEnd(over > 0 ? last : 0)
          return
        }
        // While the wheel shows an end row, or past it, the scroller moving back in among the rows
        // with no input of theirs that way is the browser settling it as a scroll ends: it goes
        // back on the end row, and the wheel stays.
        const shown = values.position.get()
        const atEnd = shown >= last - 1e-3 ? 1 : shown <= 1e-3 ? -1 : 0
        const inward = atEnd > 0 ? raw < last : atEnd < 0 && raw > 0
        if (inward && !theirs(-atEnd)) {
          toEnd(atEnd > 0 ? last : 0)
          return
        }
        over = 0
        if (!this.turning.has(key)) {
          this.startTurning(key)
          lastRaw = values.position.get()
        }
        const beyond = raw < 0 ? -1 : raw > last ? 1 : 0
        if (beyond !== 0) {
          const row = beyond > 0 ? last : 0
          if (side !== beyond) {
            side = beyond
            pushed = 0
            peak = 0
            lastRaw = row
          }
          const amount = (raw - lastRaw) * side
          toEnd(row)
          if (this.reduceMotion) {
            values.position.jump(row)
            return
          }
          push(row, amount)
          return
        }
        lastRaw = raw
        // Scrolled back while stretched, the wheel follows the scroll and the stretch goes on
        // wearing off over it, so nothing jumps; within a fiftieth of a row of the end, as the
        // browser can leave the scroller once a scroll ends, it's still at the end.
        if (side !== 0) {
          base = Math.abs(raw - end) < 0.02 ? end : raw
          show()
          return
        }
        values.position.set(raw)
      }
      scroller.addEventListener('scroll', scrolled, { passive: true })
      scroller.addEventListener('wheel', wheeled, { passive: true })
      scroller.addEventListener('touchmove', touched, { passive: true })
      scroller.addEventListener('scrollend', ended)
      unsubscribe.push(() => {
        window.clearTimeout(quiet)
        scroller.removeEventListener('scroll', scrolled)
        scroller.removeEventListener('wheel', wheeled)
        scroller.removeEventListener('touchmove', touched)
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
