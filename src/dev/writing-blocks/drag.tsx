import type { KeyboardEvent, PointerEvent } from 'react'
import { useRef, useState } from 'react'

// Dragging the subject itself, for the blocks whose control is the thing they show: a sideways
// drag for a pointer or a finger, and a range input, unseen, for the keyboard and a screen reader.

type Bounds = {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Handlers that move a value a whole px for each px dragged sideways, from where it was grabbed,
 * so it never jumps to the pointer. Give the element `touch-pan-y`, so a vertical swipe on it
 * still scrolls the page.
 */
export function useSidewaysDrag({ value, min, max, onChange }: Bounds) {
  const grab = useRef<{ pointer: number; x: number; from: number } | null>(null)
  const [held, setHeld] = useState(false)
  const end = (event: PointerEvent<HTMLElement>) => {
    if (grab.current?.pointer !== event.pointerId) return
    grab.current = null
    setHeld(false)
  }
  return {
    held,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0 || grab.current) return
        event.currentTarget.setPointerCapture(event.pointerId)
        grab.current = { pointer: event.pointerId, x: event.clientX, from: value }
        setHeld(true)
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (grab.current?.pointer !== event.pointerId) return
        const moved = grab.current.from + event.clientX - grab.current.x
        onChange(Math.round(clamp(moved, min, max)))
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  }
}

/** The same value for the keyboard: 4 px an arrow key, 20 with Shift. Put it before the handle
 *  with a shared parent, so the handle can show its focus with `peer-focus-visible`. */
export function PxRange({ label, value, min, max, onChange }: Bounds & { label: string }) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction =
      event.key === 'ArrowRight' || event.key === 'ArrowUp'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
          ? -1
          : 0
    if (direction === 0) return
    // Handled here, so an open doohickey doesn't step on the same key.
    event.preventDefault()
    onChange(clamp(value + direction * (event.shiftKey ? 20 : 4), min, max))
  }
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={`${value} pixels`}
      min={min}
      max={max}
      step={1}
      value={value}
      onKeyDown={onKeyDown}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
      className="peer sr-only"
    />
  )
}
