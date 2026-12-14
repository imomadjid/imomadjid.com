import { useEffect } from 'react'
import type { RefObject } from 'react'

import { glassPanes } from '#/lib/sunlit-scene'
import type { GlassPane, GlassPanes } from '#/lib/sunlit-scene'

// The material shader has four pane slots.
const MAX_PANES = 4

/** How much of a pane's light shows: `data-glass-light` while it relights, else all of it. */
function lightOf(element: Element) {
  const light = element instanceof HTMLElement ? element.dataset.glassLight : undefined
  return light === undefined ? 1 : Number(light)
}

type Options = {
  /** The client x's between which the panes fade out to the left, or null where they don't. */
  fade?: (scroller: HTMLElement) => [number, number] | null
  /** Whether the page itself is moving the panes this frame (a glide or a drag), not a scroll. */
  driven?: () => boolean
}

const inViewport = (rect: DOMRect) =>
  rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight

/**
 * Stands the elements marked `data-glass-pane` inside `scrollerRef` off the wall in the Sunlit
 * light while it's in view: the renderer reads where they are as it draws each frame
 * (`glassPanes` in src/lib/sunlit-scene.ts) and lights them as glass (`glass` in
 * src/lib/ambient-settings.ts). Their own scrolling and the page's wake it.
 *
 * Scrolled off the main thread, the screen is a frame past the rects read here, so while they
 * keep scrolling the panes lead by their last step, as live glass's photos do: at a steady speed
 * that matches it; when they stop, they are a step past for one frame, as they were a step behind
 * before. Motion the page drives itself (`driven`) is in step and leads by nothing.
 */
export function useGlassPanes(scrollerRef: RefObject<HTMLElement | null>, options: Options = {}) {
  const { fade, driven } = options
  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const radii = new WeakMap<Element, number>()
    const radiusOf = (element: Element) => {
      let radius = radii.get(element)
      if (radius === undefined) {
        radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0
        radii.set(element, radius)
      }
      return radius
    }
    let inView = false
    let scrolled = false
    let stepped = false
    let last: DOMRect | null = null

    const source: GlassPanes = {
      read() {
        const elements = [...scroller.querySelectorAll('[data-glass-pane]')]
        const rects = elements.map((element) => element.getBoundingClientRect())
        // Every pane moves together, so the first one's step is theirs.
        const anchor = rects[0]
        const step = anchor && last ? [anchor.x - last.x, anchor.y - last.y] : [0, 0]
        const moving = step[0] !== 0 || step[1] !== 0
        const [leadX, leadY] = scrolled && stepped && moving ? step : [0, 0]
        // A led frame is followed by one more, so the light never rests a step past the panes,
        // even where the renderer stops drawing between changes (reduced motion).
        if (leadX !== 0 || leadY !== 0) requestAnimationFrame(show)
        stepped = moving
        scrolled = false
        last = anchor ?? null
        const panes: GlassPane[] = []
        for (const [index, rect] of rects.entries()) {
          // A card lifted out to open full screen hides its glass (`data-lifted`) until it lands,
          // but goes to the light as it relights, unlit at first under the card flying home.
          const relighting = lightOf(elements[index]) < 1
          if (
            !inViewport(rect) ||
            (!relighting && !elements[index].checkVisibility({ visibilityProperty: true }))
          )
            continue
          panes.push({
            x: rect.x + leadX,
            y: rect.y + leadY,
            width: rect.width,
            height: rect.height,
            radius: radiusOf(elements[index]),
            // A card landing from full screen relights over a moment (src/lib/doohickey-flight.ts).
            strength: lightOf(elements[index]),
          })
          if (panes.length === MAX_PANES) break
        }
        return { panes, fade: fade?.(scroller) ?? null }
      },
    }

    const show = () => {
      if (inView) glassPanes.set(source)
    }
    const hide = () => {
      if (glassPanes.get() === source) glassPanes.set(null)
    }
    const onScroll = () => {
      if (!driven?.()) scrolled = true
      show()
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? false
      last = null
      if (inView) show()
      else hide()
    })
    observer.observe(scroller)
    const listen = { passive: true }
    window.addEventListener('scroll', onScroll, listen)
    window.addEventListener('resize', show, listen)
    scroller.addEventListener('scroll', onScroll, listen)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', show)
      scroller.removeEventListener('scroll', onScroll)
      hide()
    }
  }, [scrollerRef, fade, driven])
}
