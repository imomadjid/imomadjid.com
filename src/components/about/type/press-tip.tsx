import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'

import { BodyLayer } from '#/components/about/shared/body-layer'
import { timerSlot } from '#/components/about/shared/timer'
import { glassSurface } from '#/lib/glass'

// The site's glass tooltip (src/components/cursor-tooltip.tsx, the one on the blind wand), for a
// phrase in running text that is a button. Over a mouse it is the same card with the same
// timing: it opens after a short rest, trails the pointer below and to its right, hides while the
// button is down and comes back with what the press changed. Reached with the keyboard, or tapped
// on a touch screen, it sits centred over the line above the phrase instead, since there is no
// pointer to follow. It lies in the body, over the Sunlit light, fixed to the viewport, so
// nothing in the paragraph moves for it.
const openDelay = 350
const gapX = 14
const gapY = 18
const edge = 8
const followRate = 22
const closeDuration = 150
// A tapped card goes by itself after this long.
const touchStays = 4000

type Point = { x: number; y: number }
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * The card for `target`, and the press itself: `onPress` runs on a click, Enter or Space. On a
 * touch screen the first tap only opens the card, so the visitor reads what a press does before it
 * happens, and a tap while it is open presses. `onOpen` says when the card is up.
 */
export function PressTip({
  target,
  onPress,
  onOpen,
  children,
}: {
  target: RefObject<HTMLElement | null>
  onPress: () => void
  onOpen: (open: boolean) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const pointer = useRef<Point>({ x: 0, y: 0 })
  // Whether the card sits above the phrase (keyboard, touch) and not by the pointer.
  const anchored = useRef(false)
  const press = useRef(onPress)
  const opened = useRef(onOpen)
  useLayoutEffect(() => {
    press.current = onPress
    opened.current = onOpen
  })

  useEffect(() => {
    const element = target.current
    if (!element) return
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    // The card's three timers: opening on a hover, unmounting after the fade, and a tapped
    // card's stay.
    const timer = timerSlot()
    const unmount = timerSlot()
    const leave = timerSlot()
    let inside = false
    let pressed = false
    let shown = false
    // A tap that opened the card is not also a press.
    let swallow = false
    const track = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY }
    }
    const show = () => {
      unmount.stop()
      shown = true
      setMounted(true)
      setOpen(true)
      opened.current(true)
    }
    const arm = () => {
      timer.start(() => {
        if (!inside || pressed || anchored.current) return
        show()
      }, openDelay)
    }
    const close = () => {
      timer.stop()
      leave.stop()
      anchored.current = false
      if (!shown) return
      shown = false
      setOpen(false)
      opened.current(false)
      // Unmounts once the fade out has finished.
      unmount.start(() => setMounted(false), closeDuration)
    }
    const stayAwhile = () => {
      leave.start(close, touchStays)
    }
    element.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType !== 'mouse') return
        inside = true
        track(event)
        arm()
      },
      options,
    )
    element.addEventListener('pointermove', track, options)
    element.addEventListener(
      'pointerleave',
      () => {
        inside = false
        // A card the keyboard or a tap opened stays with the phrase.
        if (!anchored.current) close()
      },
      options,
    )
    element.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType === 'mouse') {
          pressed = true
          close()
          return
        }
        swallow = !shown
        if (shown) return
        anchored.current = true
        show()
      },
      options,
    )
    element.addEventListener(
      'pointercancel',
      () => {
        swallow = false
      },
      options,
    )
    // Released over the phrase, the card comes back with what the press changed.
    window.addEventListener(
      'pointerup',
      () => {
        pressed = false
        if (inside) arm()
      },
      options,
    )
    // A tap anywhere else puts a tapped card away.
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!anchored.current || !(event.target instanceof Node)) return
        if (!element.contains(event.target)) close()
      },
      options,
    )
    element.addEventListener(
      'focus',
      () => {
        // A click focuses a button too; only keyboard focus shows the card.
        if (!element.matches(':focus-visible')) return
        timer.stop()
        anchored.current = true
        show()
      },
      options,
    )
    element.addEventListener('blur', close, options)
    element.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && shown) close()
      },
      options,
    )
    element.addEventListener(
      'click',
      () => {
        if (swallow) {
          swallow = false
          stayAwhile()
          return
        }
        press.current()
        if (anchored.current && !element.matches(':focus-visible')) stayAwhile()
      },
      options,
    )
    return () => {
      listeners.abort()
      timer.stop()
      unmount.stop()
      leave.stop()
    }
  }, [target])

  // Placement runs per frame, outside React, and only while the card is up. The first placement
  // happens before paint, so the card never shows at the window's corner.
  useLayoutEffect(() => {
    const element = card.current
    if (!mounted || !element) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let last = 0
    let current: Point | null = null
    const place = (now: number) => {
      const width = element.offsetWidth
      const height = element.offsetHeight
      // The phrase's first line, should it wrap.
      const line = anchored.current ? target.current?.getClientRects()[0] : undefined
      let goal: Point
      let origin: string
      if (line && target.current) {
        // One line up, centred on that line's text, so the card covers a few words whole and
        // never straddles the gap between two lines; one line down where there is no room.
        const leading = parseFloat(getComputedStyle(target.current).lineHeight) || line.height
        const middle = line.top + line.height / 2
        const above = middle - leading - height / 2 >= edge
        goal = {
          x: clamp(line.left + (line.width - width) / 2, edge, window.innerWidth - edge - width),
          y: middle + (above ? -leading : leading) - height / 2,
        }
        origin = `center ${above ? 'bottom' : 'top'}`
      } else {
        const { x, y } = pointer.current
        const right = x + gapX + width <= window.innerWidth - edge
        const below = y + gapY + height <= window.innerHeight - edge
        goal = {
          x: clamp(right ? x + gapX : x - gapX - width, edge, window.innerWidth - edge - width),
          y: clamp(below ? y + gapY : y - gapY - height, edge, window.innerHeight - edge - height),
        }
        // The card grows out of the corner nearest the pointer.
        origin = `${right ? 'left' : 'right'} ${below ? 'top' : 'bottom'}`
      }
      const time = now || performance.now()
      const delta = last ? Math.min((time - last) / 1000, 0.05) : 0
      last = time
      // Above the phrase, the card moves with the page rather than easing after it.
      const ease = still || line ? 1 : 1 - Math.exp(-delta * followRate)
      current = current
        ? { x: current.x + (goal.x - current.x) * ease, y: current.y + (goal.y - current.y) * ease }
        : goal
      element.style.translate = `${current.x.toFixed(2)}px ${current.y.toFixed(2)}px`
      element.style.transformOrigin = origin
      frame = requestAnimationFrame(place)
    }
    place(0)
    return () => cancelAnimationFrame(frame)
  }, [mounted, target])

  if (!mounted) return null
  // The wand's card, plus a blur of what is behind it: this one lies over running text, which
  // shows through static glass sharp enough to tangle with the label. The blur is on the card
  // itself, since under an ancestor that is fading it could not see the page.
  return (
    <BodyLayer>
      <div
        ref={card}
        aria-hidden="true"
        data-open={open ? '' : undefined}
        className="pointer-events-none fixed top-0 left-0 isolate z-(--z-tooltip) h-6 scale-96 rounded-full px-2 py-1.5 text-micro leading-none whitespace-nowrap text-neutral-800 opacity-0 backdrop-blur-[6px] transition-[opacity,scale] duration-150 ease-out select-none data-open:scale-100 data-open:opacity-100 motion-reduce:transition-none dark:text-neutral-200 starting:data-open:scale-96 starting:data-open:opacity-0 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none"
      >
        <span
          aria-hidden="true"
          className={`absolute -z-10 rounded-[inherit] motion-reduce:transition-none ${glassSurface.loading}`}
        />
        {children}
      </div>
    </BodyLayer>
  )
}
