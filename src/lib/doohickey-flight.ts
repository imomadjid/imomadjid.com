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
 * While a doohickey is open: the homepage behind goes inert (its column, where the cards, the
 * wand and the links are; not its contents, which stay in reach above the view), its scroll is
 * locked, and the document carries `data-doohickey-layer` until the view has gone, which keeps
 * the contents raised above it (src/components/table-of-contents.tsx). The scrollbar's width,
 * where there is one, pads the page as it goes, so nothing shifts.
 */
function holdPage(held: boolean) {
  const root = document.documentElement
  const column = document.querySelector('[data-sunlit-anchor]')
  if (held) {
    column?.setAttribute('inert', '')
    const scrollbar = window.innerWidth - root.clientWidth
    root.style.overflow = 'hidden'
    if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`
    root.setAttribute('data-doohickey-layer', '')
  } else {
    column?.removeAttribute('inert')
    root.style.removeProperty('overflow')
    root.style.removeProperty('padding-right')
  }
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
    y: matchMedia('(pointer: coarse)').matches ? Math.max(pad, tuning.swipe.edge) : pad,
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
    const frame = mixRect(this.rect ?? middleRect(), to, p)
    const backdrop = root.querySelector<HTMLElement>('[data-flight="backdrop"]')
    if (backdrop) backdrop.style.opacity = String(p)
    const glass = root.querySelector<HTMLElement>('[data-flight="frame"]')
    if (glass) place(glass, frame, cardRadius)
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
    for (const shared of root.querySelectorAll<HTMLElement>('[data-doohickey-shared]'))
      this.paintShared(shared, p)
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

  /** Moves a shared element from its place in the card toward its own in the open card. */
  private paintShared(element: HTMLElement, p: number) {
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
    element.style.transformOrigin = '0 0'
    element.style.transform = `translate(${(from.x - to.x) * (1 - p)}px, ${(from.y - to.y) * (1 - p)}px) scale(${mix(from.width / to.width, 1, p)}, ${mix(from.height / to.height, 1, p)})`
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
    // Turned round mid-close, the text comes back with the card rather than all at once.
    this.textFollows = reopening
    this.unlight()
    this.onScreen = id
    holdPage(true)
    this.card = card
    lift(card)
    if (card) recedePage(card, true, tuning.recede)
    if (atOnce || reduceMotion) {
      this.stop()
      // A reduced-motion close fading out, turned round.
      this.root?.style.removeProperty('opacity')
      this.progress.jump(1)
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
    const card = cardOf(id)
    this.onScreen = id
    this.card = card
    lift(card)
    if (card) restRowOn(card)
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
    // The page is back in reach as the card flies home to it.
    holdPage(false)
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
    this.phase = 'closed'
    this.everOpened = false
    holdPage(false)
    document.documentElement.removeAttribute('data-doohickey-layer')
    this.onScreen = null
    lift(null)
    this.unlight()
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
    if (!root || !glass) {
      lift(null)
      this.finishClose()
      return
    }
    const wake = () => {
      const panes = glassPanes.get()
      if (panes) glassPanes.set(panes)
    }
    const shine = (light: number) => {
      const under = underneath(1 - light)
      glass.dataset.glassLight = String(under)
      glass.style.opacity = String(under)
      root.style.opacity = String(1 - light)
      wake()
    }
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
        wake()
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
    }
  }

  private finishClose() {
    this.phase = 'closed'
    this.onScreen = null
    lift(null)
    document.documentElement.removeAttribute('data-doohickey-layer')
    // Focus goes back to the card, as keyboard focus only if a key opened it.
    if (this.card?.isConnected)
      this.card.focus({ preventScroll: true, focusVisible: this.keyboard })
    this.events.closed()
  }
}

/**
 * How opaque the card's glass shows under the flying card, at `over` opacity, for the two to cover
 * the wall as one glass does: `coverage` is how much of the wall one glass covers, about 0.7 as
 * measured. A plain crossfade dimmed dark glass by 3 levels of 255 midway; this keeps it within 1,
 * and light glass, which dims by 1 whichever way, as it was.
 */
const coverage = 0.7
function underneath(over: number) {
  return (1 - (1 - coverage) / (1 - coverage * over)) / coverage
}

/** Sets a fixed element's box on screen. */
function place(element: HTMLElement, rect: Rect, radius: number) {
  element.style.left = `${rect.x}px`
  element.style.top = `${rect.y}px`
  element.style.width = `${rect.width}px`
  element.style.height = `${rect.height}px`
  element.style.borderRadius = `${radius}px`
}
