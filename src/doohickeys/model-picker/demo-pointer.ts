import type { PickerWheels, WheelKey } from '#/doohickeys/model-picker/picker-wheels'
import { movePoint } from '#/doohickeys/model-picker/pointer-path'
import type { Point } from '#/doohickeys/model-picker/pointer-path'
import { fitted } from '#/doohickeys/model-picker/scene'
import { randomBetween } from '#/lib/seeded-random'
import type { Random } from '#/lib/seeded-random'

/**
 * macOS 27's arrow pointer, taken from `NSCursor.arrow` on macOS 27.4 (its 10x bitmap, scaled to
 * 4x): 28 by 40 points with its white outline and shadow, its tip 5 points in from its top left
 * (its `hotSpot`). Imo asked for the real one ("make sure they are actual macos 27 cursors").
 */
export const macArrow = { src: '/images/cursors/macos-arrow.png', width: 28, height: 40, hot: 5 }

/** Where the card's demo pointer goes: where it rests, the closed pill, or a wheel's row. */
export type PointerTarget = 'home' | 'pill' | WheelKey

/** The card's demo pointer: `move` resolves once it's there, or at once once stopped. */
export type DemoPointer = {
  move: (to: PointerTarget, random: Random) => Promise<void>
  stop: () => void
}

/**
 * Moves `image`, the drawn arrow in the card's box, as a hand moves a pointer (`movePoint`): to
 * the pill to open it, to each wheel's middle to turn it (where `PickerWheels.point` puts its
 * pointer), and home to the box's lower right as it closes. It fades in as it first moves, out
 * once stopped, and out while a mouse is over the card, so a visitor's own pointer isn't joined by
 * a second.
 */
export function demoPointer({
  image,
  pill,
  wheels,
}: {
  image: HTMLElement
  pill: HTMLElement
  wheels: PickerWheels
}): DemoPointer {
  const box = image.parentElement
  const link = image.closest('a')
  let live = true
  let frame = 0
  let hovered = false
  let shown = false
  const size = () => {
    const rect = box?.getBoundingClientRect()
    return { rect, pt: rect ? Math.min(rect.width / fitted.width, rect.height / fitted.height) : 1 }
  }
  const home = (): Point => {
    const { rect } = size()
    return rect ? { x: rect.width * 0.8, y: rect.height * 0.84 } : { x: 0, y: 0 }
  }
  let at = home()
  const place = () => {
    const { pt } = size()
    image.style.transform = `translate(${at.x - macArrow.hot * pt}px, ${at.y - macArrow.hot * pt}px)`
    image.style.opacity = shown && !hovered ? '1' : '0'
  }
  place()

  // Where a target is in the box now.
  const locate = (to: PointerTarget): Point => {
    if (to === 'home') return home()
    const origin = box?.getBoundingClientRect()
    const rect = to === 'pill' ? pill.getBoundingClientRect() : wheels.rectOf(to)
    if (!origin || !rect) return at
    const across = to === 'pill' ? 0.62 : 0.5
    return {
      x: rect.left - origin.left + rect.width * across,
      y: rect.top - origin.top + rect.height * 0.62,
    }
  }

  const onEnter = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    hovered = true
    place()
  }
  const onLeave = () => {
    hovered = false
    place()
  }
  link?.addEventListener('pointerenter', onEnter)
  link?.addEventListener('pointerleave', onLeave)

  let arrive: (() => void) | null = null
  const move = (to: PointerTarget, random: Random) =>
    new Promise<void>((done) => {
      if (!live) return done()
      cancelAnimationFrame(frame)
      arrive?.()
      arrive = done
      shown = true
      const from = at
      const target = locate(to)
      const { pt } = size()
      const length = Math.hypot(target.x - from.x, target.y - from.y) / pt
      // A longer reach takes longer, as a hand's does: about 0.45 s to a second.
      const ms = Math.min(Math.max(380 + length * 2.4, 450), 1000) * randomBetween(0.9, 1.1, random)
      const reach = {
        bow: randomBetween(0.05, 0.16, random) * (random() < 0.5 ? -1 : 1),
        overshoot: length > 40 ? randomBetween(1.5, 3.5, random) * pt : 0,
      }
      const start = performance.now()
      const step = (now: number) => {
        const u = Math.min((now - start) / ms, 1)
        at = movePoint(from, target, u, reach)
        place()
        if (u < 1 && live) frame = requestAnimationFrame(step)
        else if (arrive === done) {
          arrive = null
          done()
        }
      }
      frame = requestAnimationFrame(step)
    })

  return {
    move,
    stop: () => {
      live = false
      cancelAnimationFrame(frame)
      arrive?.()
      arrive = null
      // It fades out where it is; the next run starts home.
      shown = false
      place()
      link?.removeEventListener('pointerenter', onEnter)
      link?.removeEventListener('pointerleave', onLeave)
    },
  }
}
