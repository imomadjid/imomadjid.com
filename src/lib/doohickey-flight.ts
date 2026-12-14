import { animate } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue, ValueAnimationTransition } from 'motion/react'

import { doohickeyTuning as tuning } from '#/lib/doohickey-settings'
import type { Rect } from '#/lib/gallery-flight-geometry'
import { fullScaleRect, recedePage, revealReceded } from '#/lib/page-recede'
import { toMotion } from '#/lib/transition'

// A doohickey's open view flying out of its card and back (src/components/doohickey-view.tsx).

// The card's corner radius (rounded-2xl), which the open view's corners start from.
const cardRadius = 16

const cardOf = (id: string) =>
  document.querySelector<HTMLElement>(`[data-doohickey-id="${CSS.escape(id)}"]`)

/** The card's glass square, the part that flies; the link also holds its caption. */
const glassOf = (card: HTMLElement) => card.querySelector<HTMLElement>(':scope > div') ?? card

/** Hides `card`'s glass while the view is out of it (data-lifted), and shows every other's. */
function lift(card: HTMLElement | null) {
  for (const lifted of document.querySelectorAll('[data-doohickey-id][data-lifted]')) {
    if (lifted !== card) lifted.removeAttribute('data-lifted')
  }
  card?.setAttribute('data-lifted', '')
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount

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
 * The open view at `progress` of the way from the card (0) to full screen (1), as SpringBoard
 * opens an app (DESIGN.md, "Opening out of something"): the full-size view is scaled down to
 * cover the card and cropped to it, never laid out again, and its scale, crop and centre ride one
 * spring. The corners shrink from the card's to none with it, our simplification of Apple's own
 * corner spring: the screen has no corners to land on.
 */
export function pose(card: Rect, progress: number) {
  const width = window.innerWidth
  const height = window.innerHeight
  const p = clamp01(progress)
  const cover = Math.max(card.width / width, card.height / height)
  const scale = mix(cover, 1, p)
  // The crop, in the view's own (unscaled) pixels, and where its middle sits on screen.
  const cropWidth = mix(card.width / cover, width, p)
  const cropHeight = mix(card.height / cover, height, p)
  const middleX = mix(card.x + card.width / 2, width / 2, p)
  const middleY = mix(card.y + card.height / 2, height / 2, p)
  const radius = (cardRadius / cover) * (1 - p)
  return {
    transform: `translate(${middleX - (scale * width) / 2}px, ${middleY - (scale * height) / 2}px) scale(${scale})`,
    clipPath: `inset(${(height - cropHeight) / 2}px ${(width - cropWidth) / 2}px round ${radius}px)`,
    // The crop on screen, where the card's glass fades out over it.
    face: {
      left: middleX - (cropWidth * scale) / 2,
      top: middleY - (cropHeight * scale) / 2,
      width: cropWidth * scale,
      height: cropHeight * scale,
      radius: radius * scale,
      opacity: 1 - clamp01(p / tuning.face),
      // The card's rim and shadow stay with it until it lands: the view is the page's colour, so
      // without them its edge would vanish against the page behind it.
      edge: 1 - clamp01((p - tuning.edge) / (1 - tuning.edge)),
    },
  }
}

type Phase = 'closed' | 'open' | 'closing'

/**
 * The flight's own state, which the view's layout effect and gestures drive and React doesn't
 * render: whether the view is open, closing or closed, the card it flies from and to, and the
 * spring under way. `progress` runs from the card (0) to full screen (1), and `paint` poses the
 * view and the card's glass from it.
 */
export class DoohickeyFlight {
  phase: Phase = 'closed'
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
  private rect: Rect | null = null
  private motion: AnimationPlaybackControls | null = null
  private panel: HTMLElement | null = null
  private face: HTMLElement | null = null

  constructor(
    readonly progress: MotionValue<number>,
    private readonly events: { landed: () => void; closed: () => void },
  ) {}

  paint = () => {
    const next = pose(this.rect ?? middleRect(), this.progress.get())
    if (this.panel) {
      this.panel.style.transform = next.transform
      this.panel.style.clipPath = next.clipPath
    }
    const face = this.face
    if (!face) return
    face.style.left = `${next.face.left}px`
    face.style.top = `${next.face.top}px`
    face.style.width = `${next.face.width}px`
    face.style.height = `${next.face.height}px`
    face.style.borderRadius = `${next.face.radius}px`
    face.style.opacity = String(next.face.edge)
    const fill = face.firstElementChild
    if (fill instanceof HTMLElement) fill.style.opacity = String(next.face.opacity)
  }

  /** The panel and the face mount with the popup: each is posed before its first paint. */
  setPanel = (panel: HTMLElement | null) => {
    this.panel = panel
    if (panel) this.paint()
  }

  setFace = (face: HTMLElement | null) => {
    this.face = face
    if (face) this.paint()
  }

  /** Springs the view open (1) or home (0), from `velocity` in progress a second. */
  run(target: 0 | 1, velocity?: number) {
    this.motion?.stop()
    const options: ValueAnimationTransition<number> = {
      ...toMotion(target === 1 ? tuning.open : tuning.close),
      onComplete: () => {
        this.motion = null
        if (target === 1) this.events.landed()
        else this.finishClose()
      },
    }
    if (velocity !== undefined) options.velocity = velocity
    this.motion = animate(this.progress, target, options)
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
      this.rect = card ? glassOf(card).getBoundingClientRect() : middleRect()
    }
    this.phase = 'open'
    this.onScreen = id
    this.card = card
    lift(card)
    if (card) recedePage(card, true, tuning.recede)
    if (atOnce || reduceMotion) {
      this.stop()
      this.progress.jump(1)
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
    card?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
  }

  /**
   * Closing: the card comes into view at full size behind the view, and the view flies to it as
   * the page grows back round it.
   */
  close({ reduceMotion }: { reduceMotion: boolean }) {
    if (this.phase !== 'open') return
    this.phase = 'closing'
    const id = this.onScreen
    const card = this.card?.isConnected ? this.card : id ? cardOf(id) : null
    this.card = card
    if (card) {
      revealReceded(glassOf(card), 'instant')
      this.rect = fullScaleRect(glassOf(card))
      recedePage(card, false, tuning.recede)
    } else {
      this.rect = middleRect()
    }
    const velocity = this.releaseVelocity
    this.releaseVelocity = undefined
    if (reduceMotion) {
      // Base UI fades the popup out (data-ending-style) as it closes.
      this.stop()
      this.finishClose(false)
      return
    }
    this.run(0, velocity)
  }

  /** A swipe takes the view from the spring and aims it at the card's full-size place. */
  hold() {
    this.stop()
    if (this.card?.isConnected) this.rect = fullScaleRect(glassOf(this.card))
  }

  /** A swipe lets go at `velocity`, in progress a second: the close it asks for starts there. */
  release(velocity: number) {
    this.releaseVelocity = velocity
  }

  stop() {
    this.motion?.stop()
    this.motion = null
  }

  /** Leaving the page: back to closed, so a remount (StrictMode does one) opens it again. */
  reset() {
    this.stop()
    this.phase = 'closed'
    this.onScreen = null
    lift(null)
  }

  private finishClose(notify = true) {
    this.phase = 'closed'
    this.onScreen = null
    lift(null)
    if (notify) this.events.closed()
  }
}
