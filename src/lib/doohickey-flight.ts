import { animate } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue, ValueAnimationTransition } from 'motion/react'

import { doohickeyTuning as tuning } from '#/lib/doohickey-settings'
import type { Rect } from '#/lib/gallery-flight-geometry'
import { fullScaleRect, recedePage } from '#/lib/page-recede'
import { glassPanes } from '#/lib/sunlit-scene'
import { toMotion } from '#/lib/transition'

// A doohickey's open view flying out of its card and back (src/components/doohickey-view.tsx).

// The card's corner radius (rounded-2xl), which its glass keeps as it grows into the open card.
const cardRadius = 16

/** How far a card's glass draws past its box: its outer shadow, which its clip must keep. */
const glassReach = 24

/**
 * A fine grain for a card's glass while it fades: a tile of noise, from 1 - `grain` to 1 in alpha.
 * Translucent dark glass hides about 60% of the wall and adds back nearly as much light, and
 * Chromium rounds the two apart at a partial opacity: faded evenly, a card moved in whole levels of
 * 255 back and forth (0, -1, 0, -1, -2, -1, -2 from opacity 1 to 0, as measured), a shimmer, where
 * its whole change is 2. Varying the alpha a little from pixel to pixel scatters that rounding, so
 * it fades nearly evenly (reversals within a tenth of a level) with no grain to see. Light glass
 * rounds the same way, by up to a level, over a larger change.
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
 * Lays the grain over a card's glass as it fades (`grainMask`), or takes it off. Not the flying
 * glass: laid over it at full opacity, as the relight starts, the grain let 1 level of the page
 * through, more than it saved.
 */
function grainOn(glass: HTMLElement, on: boolean) {
  const style = glass.style
  if (!on) {
    for (const property of ['mask-image', 'mask-size', 'mask-repeat', 'mask-clip'])
      style.removeProperty(property)
    return
  }
  style.maskImage = grainMask
  style.maskSize = `${grainTile}px ${grainTile}px`
  style.maskRepeat = 'repeat'
  // Over its shadow too, which a mask clipped to its box would cut.
  style.maskClip = 'no-clip'
}

const cardOf = (id: string) =>
  document.querySelector<HTMLElement>(`[data-doohickey-id="${CSS.escape(id)}"]`)

/** The card's glass square, the part that flies; the link also holds its caption. */
const glassOf = (card: HTMLElement) => card.querySelector<HTMLElement>('[data-glass-pane]') ?? card

/** Hides `card`'s glass while the view is out of it (data-lifted), and shows every other's. */
function lift(card: HTMLElement | null) {
  for (const lifted of document.querySelectorAll('[data-doohickey-id][data-lifted]')) {
    if (lifted !== card) lifted.removeAttribute('data-lifted')
  }
  card?.setAttribute('data-lifted', '')
  // The Sunlit renderer stops drawing between changes under reduced motion, so a card it lights
  // would keep its light and shadow after it hides, or come back without them.
  wakePanes()
}

/** Has the Sunlit renderer read the glass panes again in its next frame. */
function wakePanes() {
  const panes = glassPanes.get()
  if (panes) glassPanes.set(panes)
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
  const full = fullScaleRect(glassOf(card))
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
 * The card's glass grows from its square into the open card, wide and half the screen tall, as one
 * box (`frame`), its edges and corners riding one spring. What the open card holds is laid out
 * once, at the open card's size (`content`), and cropped to the glass as it grows, never laid out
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
  /** The card's glass on screen, where the flight starts and lands. */
  private rect: Rect | null = null
  /** Each shared element's place in the card, by name, where it starts and lands. */
  private sharedFrom = new Map<string, Rect>()
  /** Each shared element's place in the open card, measured once it's laid out. */
  private sharedTo = new Map<string, Rect>()
  private motion: AnimationPlaybackControls | null = null
  private root: HTMLElement | null = null
  /** Taking off, the card's glass, still lit under the flying card as its light fades (takeOff). */
  private takeoff: {
    glass: HTMLElement
    motion: AnimationPlaybackControls
    /** The glass's laid-out width, against which its width on screen gives the page's scale. */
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
    const to = wideRect()
    const card = this.rect ?? middleRect()
    const frame = mixRect(card, to, p)
    layered(root, p < 1)
    const backdrop = root.querySelector<HTMLElement>('[data-flight="backdrop"]')
    if (backdrop) backdrop.style.opacity = String(p)
    const glass = root.querySelector<HTMLElement>('[data-flight="frame"]')
    if (glass) place(glass, frame, cardRadius)
    this.clipTakeoff(frame)
    const content = root.querySelector<HTMLElement>('[data-flight="content"]')
    if (content) {
      place(content, to, cardRadius)
      // The open card's content, cropped to the glass where it has got to.
      content.style.clipPath = `inset(${frame.y - to.y}px ${to.x + to.width - frame.x - frame.width}px ${to.y + to.height - frame.y - frame.height}px ${frame.x - to.x}px round ${cardRadius}px)`
    }
    const caption = root.querySelector<HTMLElement>('[data-flight="caption"]')
    // In the homepage's column, under the open card.
    if (caption) caption.style.top = `${to.y + to.height}px`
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
    // How far the glass has grown, which its shared elements go by, so they ride on it: moved
    // straight by the spring, the title ran ahead of the glass, which grows by ratio.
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
    this.rect = glassOf(card).getBoundingClientRect()
    for (const shared of card.querySelectorAll<HTMLElement>('[data-doohickey-shared]')) {
      const name = shared.dataset.doohickeyShared
      if (name) this.sharedFrom.set(name, shared.getBoundingClientRect())
    }
  }

  /**
   * Moves a shared element from its place in the card toward its own in the open card, held where
   * it is on the glass: its offset from the glass's corner and its size go from the card's to the
   * open card's as the glass grows.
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
    let to = this.sharedTo.get(name)
    if (!to) {
      element.style.transform = ''
      to = element.getBoundingClientRect()
      this.sharedTo.set(name, to)
    }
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
    if (reduceMotion) {
      // Nothing moves: the view fades out where it is.
      this.stop()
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
    document.querySelector('[data-sunlit-anchor]')?.removeAttribute('inert')
    document.documentElement.removeAttribute('data-doohickey-layer')
    this.onScreen = null
    lift(null)
    this.unlight()
  }

  /**
   * Taking off, the mirror of `relight`: the flying card, unlit above the Sunlit light, fades in
   * over `takeoff` as the card's glass fades out under it, the card's pane leaving the light as its
   * glass does (`data-glass-light`), at the opacity that keeps the two covering the wall as one
   * (`underneath`). Lifted at once (as it was), the card's light, its leaves' dapple and the
   * shader's light on the glass, went in one frame: about 5 levels of 255 across the card in light
   * mode. The card's glass shows only where the flying card covers it (`clipTakeoff`), so it never
   * lingers behind as the flying card leaves; the picture of a shared element on it hides at once,
   * since the shared element itself flies from there.
   */
  private takeOff(card: HTMLElement) {
    // Only the flying glass fades: the shared elements fly whole from their places on the card.
    const frame = this.root?.querySelector<HTMLElement>('[data-flight="frame"]')
    const glass = glassOf(card)
    if (!frame || glass === card || !glass.offsetWidth) return
    const coverage = coverageOf(glass)
    // Lifted, the glass hides (data-lifted); it shows until the light has gone.
    glass.style.visibility = 'visible'
    for (const shared of glass.querySelectorAll<HTMLElement>('[data-doohickey-shared]'))
      shared.style.visibility = 'hidden'
    grainOn(glass, true)
    const dim = (over: number) => {
      const under = underneath(over, coverage)
      glass.dataset.glassLight = String(under)
      glass.style.opacity = String(under)
      frame.style.opacity = String(over)
      wakePanes()
    }
    dim(0)
    this.takeoff = {
      glass,
      width: glass.offsetWidth,
      motion: animate(0, 1, {
        duration: tuning.takeoff,
        ease: 'easeInOut',
        onUpdate: dim,
        onComplete: () => this.endTakeoff(),
      }),
    }
  }

  /** Clips the card's glass, while it takes off, to where the flying card (`frame`) covers it. */
  private clipTakeoff(frame: Rect) {
    const takeoff = this.takeoff
    const rect = this.rect
    if (!takeoff || !rect) return
    const { glass } = takeoff
    // In the glass's own pixels, which the receding page scales.
    const scale = rect.width / takeoff.width
    // An edge the flying card reaches past keeps the glass's shadow there.
    const inset = (px: number) => `${(px > 0 ? px : -glassReach) / scale}px`
    glass.style.clipPath = `inset(${inset(frame.y - rect.y)} ${inset(rect.x + rect.width - frame.x - frame.width)} ${inset(rect.y + rect.height - frame.y - frame.height)} ${inset(frame.x - rect.x)} round ${cardRadius / scale}px)`
  }

  /** The takeoff's light has gone, or is cut short: the card's glass hides as lifted. */
  private endTakeoff() {
    const takeoff = this.takeoff
    if (!takeoff) return
    this.takeoff = null
    takeoff.motion.stop()
    const { glass } = takeoff
    delete glass.dataset.glassLight
    for (const property of ['opacity', 'visibility', 'clip-path'])
      glass.style.removeProperty(property)
    grainOn(glass, false)
    for (const shared of glass.querySelectorAll<HTMLElement>('[data-doohickey-shared]'))
      shared.style.removeProperty('visibility')
    const frame = this.root?.querySelector<HTMLElement>('[data-flight="frame"]')
    frame?.style.removeProperty('opacity')
    wakePanes()
  }

  /**
   * Landed: the flying card sits above the Sunlit light, so it is unlit, over the lit wall, and the
   * card is glass under the light, lit and casting a shadow. The flying card fades out as the card
   * fades in under it, the card's pane coming to the light as its glass does (`data-glass-light`),
   * so it relights from just how the flying card looked, as the Gallery's photos do
   * (`expand.relight`). The two are the same translucent glass: crossfaded at plain opacities they
   * covered the wall more than one does at first (shown whole under the flying card, a flash in
   * dark mode, where glass is a white fill) or less midway (a dip), so the card comes in at the
   * opacity that keeps the two covering as one (`underneath`). Swapped at once instead (tried), the
   * card jumped from the flying card's look to an unlit one.
   */
  private relight() {
    const root = this.root
    const glass = this.card?.isConnected ? glassOf(this.card) : null
    this.endTakeoff()
    if (!root || !glass) {
      lift(null)
      this.finishClose()
      return
    }
    const coverage = coverageOf(glass)
    const shine = (light: number) => {
      const under = underneath(1 - light, coverage)
      glass.dataset.glassLight = String(under)
      glass.style.opacity = String(under)
      root.style.opacity = String(1 - light)
      wakePanes()
    }
    grainOn(glass, true)
    shine(0)
    lift(null)
    this.motion = animate(0, 1, {
      duration: tuning.relight,
      ease: 'easeInOut',
      onUpdate: shine,
      onComplete: () => {
        this.motion = null
        delete glass.dataset.glassLight
        glass.style.removeProperty('opacity')
        grainOn(glass, false)
        wakePanes()
        this.finishClose()
      },
    })
  }

  /** Undoes a relight cut short (a reopen during it): the view shows whole, every card lit. */
  private unlight() {
    this.root?.style.removeProperty('opacity')
    for (const lit of document.querySelectorAll<HTMLElement>('[data-glass-light]')) {
      delete lit.dataset.glassLight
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
 * How opaque the card's glass shows under the flying card, at `over` opacity, for the two to cover
 * the wall as one glass does: `coverage` is how much of the wall one glass covers. A plain
 * crossfade dimmed dark glass by 3 levels of 255 midway; this keeps it within 1, and light glass,
 * which dims by 1 whichever way, as it was.
 */
function underneath(over: number, coverage: number) {
  return (1 - (1 - coverage) / (1 - coverage * over)) / coverage
}

/**
 * How much of the wall a card's glass covers at its middle, as measured over black and white: 0.5
 * for light glass; 0.6 for dark, whose black shade (`--glass-shade`, glass-card) covers more.
 */
/**
 * Gives the page-colour cover and the flying glass compositor layers of their own while they fade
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

function coverageOf(glass: HTMLElement) {
  const shade = getComputedStyle(glass).getPropertyValue('--glass-shade').trim()
  const transparent = shade === '' || shade === 'transparent' || /,\s*0\)$/.test(shade)
  return transparent ? 0.5 : 0.6
}

/** Sets a fixed element's box on screen. */
function place(element: HTMLElement, rect: Rect, radius: number) {
  element.style.left = `${rect.x}px`
  element.style.top = `${rect.y}px`
  element.style.width = `${rect.width}px`
  element.style.height = `${rect.height}px`
  element.style.borderRadius = `${radius}px`
}
