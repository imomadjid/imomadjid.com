import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

// How far a mouse moves before a press becomes a drag, in px.
const dragSlop = 4

type Drag = {
  id: number
  startX: number
  startScroll: number
  moved: boolean
  samples: { t: number; x: number }[]
}

type Options = {
  /** Called as a press goes down, to stop a glide. */
  onPress: () => void
  /** Called as a drag lets go, with the row's speed at release in px/s (against the pointer). */
  onRelease: (scroller: HTMLElement, velocity: number) => void
}

/**
 * Lets a mouse drag a horizontal row (touch and pens scroll it natively). A press becomes a drag
 * only once it has moved `dragSlop`, so a plain click still reaches what's under it; a drag holds
 * snapping off, and the click it ends in doesn't open what it let go over.
 *
 * Returns the pointer handlers for the row, and whether a drag is moving it now.
 */
export function useRowDrag(scrollerRef: RefObject<HTMLElement | null>, options: Options) {
  const { onPress, onRelease } = options
  const drag = useRef<Drag | null>(null)
  // True from a mouse drag's release until the click it ends in.
  const draggedRef = useRef(false)

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    // A drag ends in a click on whatever it let go over; it shouldn't open it.
    const swallowDragClick = (event: MouseEvent) => {
      if (!draggedRef.current) return
      draggedRef.current = false
      event.preventDefault()
      event.stopPropagation()
    }
    scroller.addEventListener('click', swallowDragClick, true)
    return () => scroller.removeEventListener('click', swallowDragClick, true)
  }, [scrollerRef])

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    const scroller = event.currentTarget
    onPress()
    draggedRef.current = false
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startScroll: scroller.scrollLeft,
      moved: false,
      samples: [{ t: event.timeStamp, x: event.clientX }],
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    const scroller = event.currentTarget
    const dx = event.clientX - state.startX
    if (!state.moved) {
      if (Math.abs(dx) < dragSlop) return
      // Captured only once it's a drag, so a plain click still reaches what's under it.
      state.moved = true
      scroller.setPointerCapture(event.pointerId)
      scroller.style.scrollSnapType = 'none'
      scroller.dataset.dragging = ''
      window.getSelection()?.removeAllRanges()
    }
    scroller.scrollLeft = state.startScroll - dx
    state.samples.push({ t: event.timeStamp, x: event.clientX })
    // The last 100 ms is enough to read the release speed from.
    while (state.samples.length > 2 && event.timeStamp - state.samples[0].t > 100)
      state.samples.shift()
  }

  const release = (event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    drag.current = null
    if (!state.moved) return
    draggedRef.current = true
    const scroller = event.currentTarget
    delete scroller.dataset.dragging
    const first = state.samples[0]
    const last = state.samples.at(-1) ?? first
    const elapsed = (last.t - first.t) / 1000
    // The row scrolls against the pointer, in px/s.
    const velocity =
      event.type === 'pointerup' && elapsed > 0 && event.timeStamp - last.t < 80
        ? -(last.x - first.x) / elapsed
        : 0
    onRelease(scroller, velocity)
  }

  return {
    handlers: { onPointerDown, onPointerMove, onPointerUp: release, onPointerCancel: release },
    dragging: drag,
  }
}
