import { animate } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue, ValueAnimationTransition } from 'motion/react'

import { doohickeyTuning as tuning } from '#/doohickeys/settings'
import type { Rect } from '#/lib/gallery-flight-geometry'
import { coverPage } from '#/lib/page-cover'
import { fullScaleRect, recedePage } from '#/lib/page-recede'
import { toMotion } from '#/lib/transition'

// A doohickey's open view flying out of its card and back (src/doohickeys/view.tsx).

// The card's corner radius (rounded-2xl), which it keeps as it grows into the open card.
const cardRadius = 16

/**
 * A fine grain for a card while it fades: a tile of noise, from 1 - `grain` to 1 in alpha. A card
 * is a faint translucent fill a few levels of 255 off the wall, and Chromium rounds a partial
 * opacity in whole levels that go back and forth as it fades (measured on the glass the cards once
 * were: 0, -1, 0, -1, -2, -1, -2 from opacity 1 to 0), a shimmer on a change that small. Varying
 * the alpha a little from pixel to pixel scatters that rounding, so it fades nearly evenly with no
 * grain to see.
 */
const grain = 0.25
const grainTile = 64
const grainMask = `url("data:image/svg+xml,${encodeURIComponent(
  [
    `<svg xmlns='http://www.w3.org/2000/svg' width='${grainTile}' height='${grainTile}'>`,
    "<filter id='g' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>",
    "<feTurbulence type='fractalNoise' baseFrequency='0.8' stitchTiles='stitch' seed='7'/>",
    `<feComponentTransfer><feFuncA type='linear' slope='${2.5 * grain}' intercept='${1 - 1.75 * grain}'/></feComponentTransfer>`,
    `</filter><rect width='${grainTile}' height='${grainTile}' filter='url(#g)'/></svg>`,
  ].join(''),
)}")`

/**
 * Lays the grain over a card as it fades (`grainMask`), or takes it off. Not the flying card: laid
 * over it at full opacity, as the relight starts, the grain let 1 level of the page through, more
 * than it saved.
 */
function grainOn(face: HTMLElement, on: boolean) {
  const style = face.style
  if (!on) {
    for (const property of ['mask-image', 'mask-size', 'mask-repeat'])
      style.removeProperty(property)
    return
  }
  style.maskImage = grainMask
  style.maskSize = `${grainTile}px ${grainTile}px`
  style.maskRepeat = 'repeat'
}

const cardOf = (id: string) =>
  document.querySelector<HTMLElement>(`[data-doohickey-id="${CSS.escape(id)}"]`)

/** The card's square, the part that flies; the link also holds its caption. */
const faceOf = (card: HTMLElement) => card.querySelector<HTMLElement>('[data-card-face]') ?? card

/** Hides `card`'s square while the view is out of it (data-lifted), and shows every other's. */
function lift(card: HTMLElement | null) {
  for (const lifted of document.querySelectorAll('[data-doohickey-id][data-lifted]')) {
    if (lifted !== card) lifted.removeAttribute('data-lifted')
  }
  card?.setAttribute('data-lifted', '')
}

/**
 * Rests the Doohickeys row on `card`, at the snap point its arrows would stop it on (the card on
 * the column's edge), if it isn't there already. The browser's own scrollIntoView doesn't know
 * the row's padding or snapping: it left the card under the row's left fade.
 */
function restRowOn(card: HTMLElement) {
  const item = card.closest<HTMLElement>('[data-snap]')
  const scroller = item?.closest('ul')?.parentElement
  const first = scroller?.querySelector<HTMLElement>('[data-snap]')
  if (!item || !scroller || !first) return
  const max = scroller.scrollWidth - scroller.clientWidth
  const left = Math.min(max, Math.max(0, item.offsetLeft - first.offsetLeft))
  if (Math.abs(scroller.scrollLeft - left) > 1) scroller.scrollTo({ left, behavior: 'instant' })
}

/** Scrolls the page, at once, to put `card` at full size in the middle of the screen. */
function centrePageOn(card: HTMLElement) {
  const full = fullScaleRect(faceOf(card))
  window.scrollTo({
    top: window.scrollY + full.y + full.height / 2 - window.innerHeight / 2,
    behavior: 'instant',
  })
}

/**
 * While a doohickey is open: the homepage's scroll is locked, and the document carries
 * `data-doohickey-layer` until the view has gone, which keeps the contents raised above it
 * (src/components/table-of-contents.tsx). The scrollbar's width, where there is one, pads the page
 * as it goes, so nothing shifts.
 */
function holdPage(held: boolean) {
  const root = document.documentElement
  if (held) {
    const scrollbar = window.innerWidth - root.clientWidth
    root.style.overflow = 'hidden'
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`
    root.setAttribute('data-doohickey-layer', '')
  } else {
    root.style.removeProperty('overflow')
    root.style.removeProperty('padding-right')
  }
}

/** Runs `task` at an idle moment (Safari has no idle callback); returns what cancels it. */
function whenIdle(task: () => void) {
  if ('requestIdleCallback' in globalThis) {
    const id = requestIdleCallback(task, { timeout: 1000 })
    return () => cancelIdleCallback(id)
  }
  const id = window.setTimeout(task, 100)
  return () => window.clearTimeout(id)
}

let inerting: (() => void) | null = null

/** A close before the column went inert leaves it as it is, rather than restyling it in flight. */
function cancelInert() {
  inerting?.()
  inerting = null
}

/**
 * The homepage's column (the cards, the wand, the links; not its contents, which stay in reach
 * above the view) is inert behind an open view. Turning it inert or back restyles all of it, some
 * 2,000 elements: 4 to 7 ms, or 30 at a 4x slower CPU, which fell on the first frames of an open
 * and of a close. So the column goes inert once the view has landed and comes back once it has
 * gone, each at an idle moment, restyled there rather than in the next frame; `then` runs after.
 * Neither flight leaves the page in reach meanwhile: the view covers it, and focus is in it.
 */
function inertPage(inert: boolean, then?: () => void) {
  cancelInert()
  const column = document.querySelector('[data-sunlit-anchor]')
  if (!column || column.hasAttribute('inert') === inert) {
    then?.()
    return
  }
  inerting = whenIdle(() => {
    inerting = null
    column.toggleAttribute('inert', inert)
    void getComputedStyle(column).visibility
    then?.()
  })
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
/**
 * The box between the card (0) and the open card (1): its height grows by ratio, as a zoom does, and its shape, the width to the height, turns from the card's to the open
 * card's on the square of the way. Mixed by difference, the width, which changes six times as much
 * as the height, was still far from the card when the height had all but landed, so the box came in
 * wide over the next card and squeezed into the square in the last of its way. Shaped so, it is
 * the card's shape well before it lands, and only scales in.
 */
function mixRect(from: Rect, to: Rect, amount: number): Rect {
  if (from.height <= 0 || to.height <= 0) return from
  const height = from.height * (to.height / from.height) ** amount
  const fromAspect = from.width / from.height
  const toAspect = to.width / to.height
  const width = height * fromAspect * (toAspect / fromAspect) ** (amount * amount)
  // Each edge moves with its side's growth, so none overshoots: with the middle moving straight,
  // the sides closing in ahead of it carried an edge past the card and back.
  const along = (start: number, end: number, size: number) =>
    Math.abs(end - start) < 0.5 ? amount : (size - start) / (end - start)
  return {
    x: mix(from.x, to.x, along(from.width, to.width, width)),
    y: mix(from.y, to.y, along(from.height, to.height, height)),
    width,
    height,
  }
}

/** Where a card nobody can find (scrolled off a row that's gone) opens from: the middle. */
function middleRect(): Rect {
  const size = Math.min(window.innerWidth, window.innerHeight) * 0.4
  return {
    x: (window.innerWidth - size) / 2,
    y: (window.innerHeight - size) / 2,
    width: size,
    height: size,
  }
}

// Made once: the open card is placed every frame.
let coarsePointer: MediaQueryList | undefined

/**
 * The open card: as wide as the homepage's column and centred as it is, `height` of the screen
 * tall, at the top. On a touch screen it sits below the strip a swipe
 * down starts in, so the grabber isn't drawn over it.
 */
function wideRect(): Rect {
  const width = window.innerWidth
  const height = window.innerHeight
  const { column, side, top, wide, height: share } = tuning.open.card
  const pad = width < wide ? top.narrow : top.wide
  // The homepage's column: as wide as it, and centred as it is.
  const cardWidth = Math.min(column, width - 2 * side)
  return {
    x: (width - cardWidth) / 2,
    y: (coarsePointer ??= matchMedia('(pointer: coarse)')).matches
      ? Math.max(pad, tuning.swipe.edge)
      : pad,
    width: cardWidth,
    height: Math.round(height * share),
  }
}

type Phase = 'closed' | 'open' | 'closing'

/**
 * The flight's own state, which the view's layout effect and gestures drive and React doesn't
 * render: whether the view is open, closing or closed, the card it flies from and to, and the
 * spring under way. `progress` runs from the card (0) to the open card (1), and `paint` poses the
 * open view from it.
 *
 * The card grows from its square into the open card, wide and half the screen tall, as one
 * box (`frame`), its edges and corners riding one spring. What the open card holds is laid out
 * once, at the open card's size (`content`), and cropped to the card as it grows, never laid out
 * again (DESIGN.md, "Opening out of something"). An element both cards show (a shared element,
 * `data-doohickey-shared`) flies from its place in the card to its place in the open card, so it
 * reads as the same thing moving; the rest fades in over the last of the way (`fade`). The page
 * behind is covered as the card grows (`backdrop`).
 */
export class DoohickeyFlight {
  phase: Phase = 'closed'
  /** The text follows the progress (`data-doohickey-leave`) until the view next lands open. */
  private textFollows = false
  /** The doohickey whose card is lifted. */
  onScreen: string | null = null
  /** The card's link. */
  card: HTMLElement | null = null
  /** Whether a key opened it, so focus returns to the card as keyboard focus only then. */
  keyboard = false
  /** Whether the page pushed this doohickey's address, so a close can go Back to the page's. */
  pushed = false
  /** A swipe's speed, in progress a second, for the close it lets go (release). */
  private releaseVelocity: number | undefined
  private everOpened = false
  /** The card on screen, where the flight starts and lands. */
  private rect: Rect | null = null
  /** Each shared element's place in the card, by name, where it starts and lands. */
  private sharedFrom = new Map<string, Rect>()
  /** Each shared element's place in the open card, from the open card's corner, measured once
   *  it's laid out: relative, so it holds however far the open card has scrolled. */
  private sharedTo = new Map<string, Rect>()
  private motion: AnimationPlaybackControls | null = null
  private root: HTMLElement | null = null
  /** Taking off, the card, still lit under the flying card as its light fades (takeOff). */
  private takeoff: {
    face: HTMLElement
    motion: AnimationPlaybackControls
    /** The card's laid-out width, against which its width on screen gives the page's scale. */
    width: number
  } | null = null

  constructor(
    readonly progress: MotionValue<number>,
    private readonly events: { landed: () => void; closed: () => void },
  ) {}

  paint = () => {
    const root = this.root
    if (!root) return
    root.removeAttribute('data-unposed')
    const p = clamp01(this.progress.get())
    // Read before anything is written, so the reads don't force a layout mid-frame.
    this.followCard()
    // The open card scrolls away with its text (`scroller`), so it lands, and takes off on a
    // close, where the scroll has put it. The card and what it holds sit in the scroller, so they
    // are placed in its frame, the scroll further down than on screen.
    const scroller = root.querySelector<HTMLElement>('[data-flight="scroller"]')
    const scroll = scroller?.scrollTop ?? 0
    const wide = wideRect()
    const to = { ...wide, y: wide.y - scroll }
    const card = this.rect ?? middleRect()
    const frame = mixRect(card, to, p)
    const inScroller = (rect: Rect): Rect => ({ ...rect, y: rect.y + scroll })
    layered(root, p < 1)
    const backdrop = root.querySelector<HTMLElement>('[data-flight="backdrop"]')
    if (backdrop) backdrop.style.opacity = String(p)
    const flying = root.querySelector<HTMLElement>('[data-flight="frame"]')
    if (flying) place(flying, inScroller(frame), cardRadius)
    this.clipTakeoff(frame)
    const content = root.querySelector<HTMLElement>('[data-flight="content"]')
    if (content) {
      place(content, wide, cardRadius)
      // The open card's content, cropped to the card where it has got to.
      content.style.clipPath = `inset(${frame.y - to.y}px ${to.x + to.width - frame.x - frame.width}px ${to.y + to.height - frame.y - frame.height}px ${frame.x - to.x}px round ${cardRadius}px)`
    }
    const caption = root.querySelector<HTMLElement>('[data-flight="caption"]')
    // In the homepage's column, under the open card.
    if (caption) caption.style.paddingTop = `${wide.y + wide.height}px`
    const fade = String(clamp01((p - (1 - tuning.open.fade)) / tuning.open.fade))
    for (const faded of root.querySelectorAll<HTMLElement>('[data-doohickey-fade]'))
      faded.style.opacity = fade
    // Text that came in out of a blur on its own (DoohickeyText) goes back into it as the card
    // leaves, over the same share of the way, and follows a swipe or a close turned round back
    // out of it; an open is left to its entrance.
    const leaving = this.phase === 'closing' || this.textFollows
    for (const text of root.querySelectorAll<HTMLElement>('[data-doohickey-leave]')) {
      text.style.opacity = leaving ? fade : ''
      text.style.filter = leaving ? `blur(${(1 - Number(fade)) * 8}px)` : ''
    }
    // How far the card has grown, which its shared elements go by, so they ride on it: moved
    // straight by the spring, the title ran ahead of the card, which grows by ratio.
    const grown =
      Math.abs(to.height - card.height) < 0.5
        ? p
        : (frame.height - card.height) / (to.height - card.height)
    for (const shared of root.querySelectorAll<HTMLElement>('[data-doohickey-shared]'))
      this.paintShared(shared, p, { card, to, frame, grown })
  }

  /**
   * Where the card and its shared elements are this frame. The page behind shrinks and grows back
   * on a spring of its own, so a card measured once (at full size, as the close starts) was where
   * the card would be, not where it was: the open card landed on it a little large while the page
   * was still growing, then snapped to the card. Following the card lands it on the card exactly.
   */
  private followCard(card = this.card) {
    if (!card?.isConnected) return
    this.rect = faceOf(card).getBoundingClientRect()
    for (const shared of card.querySelectorAll<HTMLElement>('[data-doohickey-shared]')) {
      const name = shared.dataset.doohickeyShared
      if (name) this.sharedFrom.set(name, shared.getBoundingClientRect())
    }
  }

  /**
   * Moves a shared element from its place in the card toward its own in the open card, held where
   * it is on the card: its offset from the card's corner and its size go from the card's to the
   * open card's as the card grows.
   */
  private paintShared(
    element: HTMLElement,
    p: number,
    { card, to: open, frame, grown }: { card: Rect; to: Rect; frame: Rect; grown: number },
  ) {
    const name = element.dataset.doohickeyShared ?? ''
    const from = this.sharedFrom.get(name)
    if (!from) {
      // The card doesn't show it: it comes in with the rest.
      element.style.transform = ''
      element.style.opacity = String(clamp01((p - (1 - tuning.open.fade)) / tuning.open.fade))
      return
    }
    let offset = this.sharedTo.get(name)
    if (!offset) {
      element.style.transform = ''
      const measured = element.getBoundingClientRect()
      offset = {
        x: measured.x - open.x,
        y: measured.y - open.y,
        width: measured.width,
        height: measured.height,
      }
      this.sharedTo.set(name, offset)
    }
    const to = { ...offset, x: open.x + offset.x, y: open.y + offset.y }
    element.style.opacity = ''
    // Not hovered on the way: it takes off from under the pointer that opened the card, where the
    // card's picture of it has no hover look, and would switch to it in the first frame.
    element.style.pointerEvents = p < 1 ? 'none' : ''
    element.style.transformOrigin = '0 0'
    const x = frame.x + mix(from.x - card.x, to.x - open.x, grown)
    const y = frame.y + mix(from.y - card.y, to.y - open.y, grown)
    element.style.transform = `translate(${x - to.x}px, ${y - to.y}px) scale(${mix(from.width / to.width, 1, grown)}, ${mix(from.height / to.height, 1, grown)})`
  }

  /** The popup mounts once the view opens: it is posed before its first paint. */
  setRoot = (root: HTMLElement | null) => {
    this.root = root
    if (!root) return
    this.paint()
    // The server's picture of the open card (DoohickeyCover) gives way to the view, in the same
    // frame. It isn't shown again: React renders it only once, and leaves its style alone.
    const cover = document.querySelector<HTMLElement>('[data-doohickey-cover]')
    if (cover) cover.style.display = 'none'
  }

  /** The screen changed size: the open card follows, and its shared elements move with it. */
  resize = () => {
    this.sharedTo.clear()
    this.paint()
  }

  /** The open card's content changed (a step): its shared elements are measured again. */
  remeasure() {
    this.sharedTo.clear()
  }

  /** Springs the view open (1) or home (0), from `velocity` in progress a second. */
  run(target: 0 | 1, velocity?: number) {
    this.motion?.stop()
    const options: ValueAnimationTransition<number> = {
      ...toMotion(target === 1 ? tuning.open.motion : tuning.close),
      onComplete: () => {
        this.motion = null
        if (target === 1) {
          this.textFollows = false
          this.paint()
          coverPage(true)
          inertPage(true)
          this.events.landed()
        } else this.relight()
      },
    }
    if (velocity !== undefined) options.velocity = velocity
    this.motion = animate(this.progress, target, options)
  }

  /** Starts over with `card`: which shared elements it has, and where it is (followCard). */
  private measureCard(card: HTMLElement | null) {
    this.sharedFrom.clear()
    this.sharedTo.clear()
    this.rect = card ? null : middleRect()
    this.followCard(card)
  }

  /** Opens `id` out of its card, or turns a close back round (Forward straight after Back). */
  open(id: string, { direct, reduceMotion }: { direct: boolean; reduceMotion: boolean }) {
    const card = cardOf(id)
    const reopening = this.phase === 'closing'
    const atOnce = direct && !this.everOpened
    this.everOpened = true
    if (!reopening) {
      this.pushed = !atOnce
      this.keyboard = card?.matches(':focus-visible') ?? false
      this.measureCard(card)
    }
    this.phase = 'open'
    // Opened again before the last close let the column go: it stays inert.
    cancelInert()
    // Turned round mid-close, the text comes back with the card rather than all at once.
    this.textFollows = reopening
    this.endTakeoff()
    this.unlight()
    this.onScreen = id
    holdPage(true)
    this.card = card
    lift(card)
    if (card) recedePage(card, true, tuning.recede)
    if (card && !reopening && !atOnce && !reduceMotion) this.takeOff(card)
    if (atOnce || reduceMotion) {
      this.stop()
      // A reduced-motion close fading out, turned round.
      this.root?.style.removeProperty('opacity')
      this.progress.jump(1)
      coverPage(true)
      inertPage(true)
      // Painted here: a view that mounts open is opened in a layout effect, before the effect that
      // paints on every change has subscribed, so the jump alone left it as its first paint drew it,
      // closed in the middle of the screen. (StrictMode's remount in development painted it again.)
      this.paint()
      return
    }
    if (!reopening) this.progress.jump(0)
    this.run(1)
  }

  /**
   * A step to `id`: its card takes the open one's place behind, scrolled into view, so the
   * close flies home to it.
   */
  step(id: string) {
    if (id === this.onScreen) return
    this.endTakeoff()
    const card = cardOf(id)
    this.onScreen = id
    this.card = card
    lift(card)
    // At an idle moment: read in the step, its layout forced the step's whole layout early (8 ms
    // at a 4x slower CPU), for a row hidden behind the view, which a close rests again anyway.
    if (card)
      whenIdle(() => {
        if (this.phase === 'open' && this.card === card) restRowOn(card)
      })
    this.remeasure()
  }

  /** Rests the Doohickeys row on the card a close is flying home to, if one is. */
  restRow = () => {
    if (this.phase === 'closing' && this.card?.isConnected) restRowOn(this.card)
  }

  /**
   * Closing: the open card flies home to the card as the page grows back round it, following the
   * card as it goes (followCard).
   */
  close({ reduceMotion }: { reduceMotion: boolean }) {
    if (this.phase !== 'open') return
    this.phase = 'closing'
    // The page scrolls again as the card flies home to it; it comes back in reach once the view
    // has gone (inertPage).
    holdPage(false)
    cancelInert()
    coverPage(false)
    const id = this.onScreen
    const card = this.card?.isConnected ? this.card : id ? cardOf(id) : null
    this.card = card
    // Behind the open card, at once, the page comes to rest as it would round the card: its row
    // on the card's snap point and, for a visit straight to the address, the card in the middle of
    // the screen. A close the page pushed goes Back, and the router puts the page back where it
    // was when the card was opened; scrolling here as well made the page jump as the router's
    // scroll landed.
    if (card) {
      restRowOn(card)
      if (!this.pushed) centrePageOn(card)
    }
    this.measureCard(card)
    if (card) recedePage(card, false, tuning.recede)
    const velocity = this.releaseVelocity
    this.releaseVelocity = undefined
    // With reduced motion nothing moves, and nor does it when the open card has scrolled away: flown
    // home from out of sight, it dropped in from above the window across most of the screen, its
    // name with it. Either way the view fades out where it is.
    if (reduceMotion || !this.openCardInView()) {
      this.stop()
      // The card is back in its place under the fading view, so the view fades into it rather
      // than leaving a gap that fills once it has gone.
      lift(null)
      const root = this.root
      if (!root) {
        this.finishClose()
        return
      }
      const fade = animate(root, { opacity: 0 }, { duration: 0.2, ease: 'easeOut' })
      this.motion = fade
      void fade.then(() => {
        if (this.phase === 'closing') this.finishClose()
      })
      return
    }
    this.run(0, velocity)
  }

  /** Whether enough of the open card is on screen (a quarter of it) to fly home from. */
  private openCardInView() {
    const scroller = this.root?.querySelector<HTMLElement>('[data-flight="scroller"]')
    const wide = wideRect()
    const top = wide.y - (scroller?.scrollTop ?? 0)
    const shown = Math.min(top + wide.height, innerHeight) - Math.max(top, 0)
    return shown >= wide.height * 0.25
  }

  /** A swipe takes the view from the spring and aims it at the card's full-size place. */
  hold() {
    this.stop()
    this.textFollows = true
    if (this.card?.isConnected) this.measureCard(this.card)
  }

  /** A swipe lets go at `velocity`, in progress a second: the close it asks for starts there. */
  release(velocity: number) {
    this.releaseVelocity = velocity
  }

  stop() {
    this.motion?.stop()
    this.motion = null
  }

  /**
   * Leaving the page: back to closed, so a remount (StrictMode does one in development) opens it
   * again as if for the first time, a direct visit's included.
   */
  reset() {
    this.stop()
    this.endTakeoff()
    this.phase = 'closed'
    this.everOpened = false
    holdPage(false)
    cancelInert()
    coverPage(false)
    document.querySelector('[data-sunlit-anchor]')?.removeAttribute('inert')
    document.documentElement.removeAttribute('data-doohickey-layer')
    this.onScreen = null
    lift(null)
    this.unlight()
  }

  /**
   * Taking off, the mirror of `relight`: the flying card, unlit above the Sunlit light, fades in
   * over `takeoff` as the card fades out under it (`data-relighting`), at the opacity that keeps the
   * two covering the wall as one (`underneath`). Lifted at once, the card's light, its leaves'
   * dapple, would go in one frame. The card shows only where the flying card covers it
   * (`clipTakeoff`), so it never
   * lingers behind as the flying card leaves; the picture of a shared element on it hides at once,
   * since the shared element itself flies from there.
   */
  private takeOff(card: HTMLElement) {
    // Only the flying card fades: the shared elements fly whole from their places on the card.
    const frame = this.root?.querySelector<HTMLElement>('[data-flight="frame"]')
    const face = faceOf(card)
    if (!frame || face === card || !face.offsetWidth) return
    const coverage = coverageOf(face)
    // Lifted, the card hides (data-lifted); it shows until its light has gone.
    face.style.visibility = 'visible'
    for (const shared of face.querySelectorAll<HTMLElement>('[data-doohickey-shared]'))
      shared.style.visibility = 'hidden'
    grainOn(face, true)
    const dim = (over: number) => {
      const under = underneath(over, coverage)
      face.dataset.relighting = ''
      face.style.opacity = String(under)
      frame.style.opacity = String(over)
    }
    dim(0)
    this.takeoff = {
      face,
      width: face.offsetWidth,
      motion: animate(0, 1, {
        duration: tuning.takeoff,
        ease: 'easeInOut',
        onUpdate: dim,
        onComplete: () => this.endTakeoff(),
      }),
    }
  }

  /** Clips the card, while it takes off, to where the flying card (`frame`) covers it. */
  private clipTakeoff(frame: Rect) {
    const takeoff = this.takeoff
    const rect = this.rect
    if (!takeoff || !rect) return
    const { face } = takeoff
    // In the card's own pixels, which the receding page scales.
    const scale = rect.width / takeoff.width
    const inset = (px: number) => `${Math.max(px, 0) / scale}px`
    face.style.clipPath = `inset(${inset(frame.y - rect.y)} ${inset(rect.x + rect.width - frame.x - frame.width)} ${inset(rect.y + rect.height - frame.y - frame.height)} ${inset(frame.x - rect.x)} round ${cardRadius / scale}px)`
  }

  /** The takeoff's light has gone, or is cut short: the card hides as lifted. */
  private endTakeoff() {
    const takeoff = this.takeoff
    if (!takeoff) return
    this.takeoff = null
    takeoff.motion.stop()
    const { face } = takeoff
    delete face.dataset.relighting
    for (const property of ['opacity', 'visibility', 'clip-path'])
      face.style.removeProperty(property)
    grainOn(face, false)
    for (const shared of face.querySelectorAll<HTMLElement>('[data-doohickey-shared]'))
      shared.style.removeProperty('visibility')
    const frame = this.root?.querySelector<HTMLElement>('[data-flight="frame"]')
    frame?.style.removeProperty('opacity')
  }

  /**
   * Landed: the flying card sits above the Sunlit light, so it is unlit, and the card is under the
   * light, lit as the wall is. The flying card fades out as the card fades in under it
   * (`data-relighting`), so it relights from just how the flying card looked, as the Gallery's photos
   * do (`expand.relight`). The two are the same translucent fill: crossfaded at plain opacities they
   * would cover the wall more than one does at first, or less midway (a dip), so the card comes in
   * at the opacity that keeps the two covering as one (`underneath`). Swapped at once, the card
   * would jump from the flying card's look to a lit one.
   */
  private relight() {
    const root = this.root
    const face = this.card?.isConnected ? faceOf(this.card) : null
    this.endTakeoff()
    if (!root || !face) {
      lift(null)
      this.finishClose()
      return
    }
    const coverage = coverageOf(face)
    const shine = (light: number) => {
      const under = underneath(1 - light, coverage)
      face.dataset.relighting = ''
      face.style.opacity = String(under)
      root.style.opacity = String(1 - light)
    }
    grainOn(face, true)
    shine(0)
    lift(null)
    this.motion = animate(0, 1, {
      duration: tuning.relight,
      ease: 'easeInOut',
      onUpdate: shine,
      onComplete: () => {
        this.motion = null
        delete face.dataset.relighting
        face.style.removeProperty('opacity')
        grainOn(face, false)
        this.finishClose()
      },
    })
  }

  /** Undoes a relight cut short (a reopen during it): the view shows whole, every card lit. */
  private unlight() {
    this.root?.style.removeProperty('opacity')
    for (const lit of document.querySelectorAll<HTMLElement>('[data-relighting]')) {
      delete lit.dataset.relighting
      lit.style.removeProperty('opacity')
      grainOn(lit, false)
    }
  }

  private finishClose() {
    this.phase = 'closed'
    if (this.root) layered(this.root, false)
    this.onScreen = null
    lift(null)
    document.documentElement.removeAttribute('data-doohickey-layer')
    const { card, keyboard } = this
    // Focus goes back to the card, as keyboard focus only if a key opened it, once the column is
    // out of inert, which wouldn't take it; unless focus has gone elsewhere since.
    inertPage(false, () => {
      const unfocused = !document.activeElement || document.activeElement === document.body
      if (card?.isConnected && unfocused)
        card.focus({ preventScroll: true, focusVisible: keyboard })
    })
    this.events.closed()
  }
}

/**
 * How opaque the card shows under the flying card, at `over` opacity, for the two to cover the wall
 * as one card does: `coverage` is how much of the wall one card covers. A plain crossfade dims a
 * translucent fill midway; this keeps the two at one card's cover throughout.
 */
function underneath(over: number, coverage: number) {
  if (coverage <= 0) return 1
  return (1 - (1 - coverage) / (1 - coverage * over)) / coverage
}

/**
 * Gives the page-colour cover and the flying card compositor layers of their own while they fade
 * (`will-change: opacity`), and takes them away once landed or closed. Painted into the page, the
 * cover's even fade flipped most of the dark wall under it a level down and back up from frame to
 * frame, a flicker through the whole open and close.
 */
function layered(root: HTMLElement, on: boolean) {
  for (const part of root.querySelectorAll<HTMLElement>(
    '[data-flight="backdrop"], [data-flight="frame"]',
  ))
    part.style.willChange = on ? 'opacity' : ''
}

/** How much of the wall a card covers: its fill's alpha, from its computed background colour. */
function coverageOf(card: HTMLElement) {
  const fill = /\/\s*([\d.]+)(%?)\s*\)$|,\s*([\d.]+)\s*\)$/.exec(
    getComputedStyle(card).backgroundColor,
  )
  if (!fill) return 1
  const alpha = Number(fill[1] ?? fill[3])
  return fill[2] ? alpha / 100 : alpha
}

/** Sets a fixed element's box on screen. */
function place(element: HTMLElement, rect: Rect, radius: number) {
  element.style.left = `${rect.x}px`
  element.style.top = `${rect.y}px`
  element.style.width = `${rect.width}px`
  element.style.height = `${rect.height}px`
  element.style.borderRadius = `${radius}px`
}
