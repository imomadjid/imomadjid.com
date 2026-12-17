import { springOf, stepSprings } from '#/lib/flight-springs'
import type { SpringState } from '#/lib/flight-springs'
import { spring } from '#/lib/transition'

import type { Company } from './companies'

// The one browser window the company pills share. Resting the pointer on a pill opens a small
// Safari window of the company's site by the cursor, and the window follows the cursor over the
// pill on a spring with a little give, leaning into its move as something carried does. From the
// keyboard it stands over the pill. Touch screens get none of it: a tap follows the link.
//
// The window lives in document.body, out of the Sunlit light (BodyLayer), absolutely placed so it
// scrolls with the page. It loads with its first use, so until a pill is first hovered or focused
// this is all there is; `wanted` says when to mount it.

/** The window's box, toolbar included, in CSS px. work.css sets the same numbers. */
const WINDOW = { w: 304, h: 222 }

// How long the pointer rests on a pill before its window opens, and how long after leaving it
// goes: long enough that crossing a pill on the way elsewhere opens nothing.
const OPEN_AFTER = 110
const CLOSE_AFTER = 90
// The window's foot stands this far above the pill, or below it where there is no room above.
// By the pointer it rides between NEAR and FAR as the pointer goes from the pill's foot to its
// top, a part of the pointer's own rise.
const GAP = 10
const NEAR = 6
const FAR = 16
/** Kept clear of the viewport's edges. */
const EDGE = 8
/** Under the pointer the window clears the cursor's arrow as well. */
const CURSOR = 22
// Following: a spring with a little bounce, so the window trails the pointer and gives as it
// stops. Arriving and leaving: no bounce, as anything that lands in place (DESIGN.md).
const follow = springOf(spring(0.4, 0.3))
const arrive = springOf(spring(0.26))
const leave = springOf(spring(0.2))
/** Degrees the window leans per px/s it is carried at, and the most it leans. */
const LEAN = 0.0042
const MOST_LEAN = 3.5
/** The size it grows from. */
const FROM = 0.9

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

type Point = { x: number; y: number }
type Aim = Point & { originX: number; originY: number }
/** What a pill's pointer handlers pass on. */
type PointerLike = { pointerType: string; clientX: number; clientY: number }

export type Previews = ReturnType<typeof createPreviews>

export function createPreviews() {
  const pills = new Map<Company, { link: HTMLElement; below: boolean }>()
  const listeners = new Set<() => void>()
  let current: Company | null = null
  let wanted = false
  let win: HTMLElement | null = null
  // A zero-size box at the window's containing block's origin, to place it from.
  let origin: HTMLElement | null = null
  let calm = false
  let place: SpringState = { values: [0, 0], velocities: [0, 0] }
  let presence: SpringState = { values: [0], velocities: [0] }
  let aim: Aim = { x: 0, y: 0, originX: WINDOW.w / 2, originY: WINDOW.h }
  let open = false
  let raf = 0
  let last = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  // Where the pointer has got to while a window waits to open, and where it was when it opened.
  let waiting: Point | null = null
  let openedAt: Point | null = null

  const notify = () => {
    for (const listener of listeners) listener()
  }
  const want = () => {
    if (wanted) return
    wanted = true
    notify()
  }

  /** Where the window goes for `company`'s pill: by `pointer`, or over the pill's middle. */
  function aimAt(company: Company, pointer: Point | null): Aim {
    const pill = pills.get(company)
    if (!origin || !pill) return aim
    const box = origin.getBoundingClientRect()
    const at = pill.link.getBoundingClientRect()
    const middle = pointer ? pointer.x : at.left + at.width / 2
    const lift = pointer
      ? NEAR + (FAR - NEAR) * clamp(1 - (pointer.y - at.top) / at.height, 0, 1)
      : GAP
    const above = !pill.below && at.top - FAR - WINDOW.h >= EDGE
    const left = clamp(
      middle - WINDOW.w / 2,
      EDGE,
      Math.max(EDGE, document.documentElement.clientWidth - EDGE - WINDOW.w),
    )
    const top = above
      ? at.top - lift - WINDOW.h
      : Math.max(at.bottom + lift, pointer ? pointer.y + CURSOR : 0)
    return {
      // Whole pixels, so it rests sharp.
      x: Math.round(left - box.left),
      y: Math.round(top - box.top),
      // It grows out of, and leans about, the point it hangs by.
      originX: clamp(middle - left, 24, WINDOW.w - 24),
      originY: above ? WINDOW.h + lift : -lift,
    }
  }

  function paint() {
    if (!win) return
    const there = clamp(presence.values[0], 0, 1)
    const lean =
      clamp(-place.velocities[0] * LEAN, -MOST_LEAN, MOST_LEAN) * (aim.originY > 0 ? 1 : -1)
    win.style.transformOrigin = `${aim.originX}px ${aim.originY}px`
    win.style.transform = `translate3d(${place.values[0]}px, ${place.values[1]}px, 0) rotate(${lean}deg) scale(${FROM + (1 - FROM) * presence.values[0]})`
    win.style.opacity = String(clamp(there / 0.6, 0, 1))
    win.toggleAttribute('data-shown', there > 0)
  }

  function run() {
    if (raf || !win) return
    last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const placed = stepSprings(place, [aim.x, aim.y], [follow, follow], [0.05, 0.05], dt)
      const settled = stepSprings(presence, [open ? 1 : 0], [open ? arrive : leave], [0.002], dt)
      paint()
      // Gone, it has nowhere to be: it starts from wherever it is next wanted.
      raf = (open ? placed && settled : settled) ? 0 : requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }

  // Escape shuts an open window, wherever focus is.
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) hide()
  }

  /** Puts the window where it is wanted: by now, it has been asked for and may have mounted. */
  function appear() {
    if (!win) return
    if (calm) {
      // Without motion it stands over its pill and only fades.
      win.style.transform = `translate3d(${aim.x}px, ${aim.y}px, 0)`
      win.toggleAttribute('data-open', true)
      return
    }
    // Out of sight, it opens where it is wanted rather than flying there.
    if (presence.values[0] <= 0) place = { values: [aim.x, aim.y], velocities: [0, 0] }
    run()
  }

  function show(company: Company, pointer: Point | null) {
    clearTimeout(timer)
    openedAt = calm ? null : pointer
    aim = aimAt(company, openedAt)
    if (!open) document.addEventListener('keydown', onKey)
    open = true
    if (current !== company) {
      current = company
      notify()
    }
    appear()
  }

  function hide() {
    clearTimeout(timer)
    if (!open) return
    open = false
    document.removeEventListener('keydown', onKey)
    if (calm) win?.toggleAttribute('data-open', false)
    else run()
  }

  const later = (act: () => void, ms: number) => {
    clearTimeout(timer)
    timer = setTimeout(act, ms)
  }

  /** Shuts the window at once, with nothing moving: on a change of reduced motion, or unmounting. */
  function reset() {
    clearTimeout(timer)
    cancelAnimationFrame(raf)
    raf = 0
    open = false
    document.removeEventListener('keydown', onKey)
    presence = { values: [0], velocities: [0] }
    if (!win) return
    win.toggleAttribute('data-calm', calm)
    win.removeAttribute('data-open')
    win.removeAttribute('data-shown')
    win.style.opacity = ''
    win.style.transformOrigin = ''
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    current: () => current,
    wanted: () => wanted,

    /** Registers `company`'s pill; `below` opens its window under it. Returns the unregister. */
    pill: (company: Company, link: HTMLElement, below: boolean) => {
      pills.set(company, { link, below })
      return () => {
        if (pills.get(company)?.link === link) pills.delete(company)
      }
    },

    enter: (company: Company, event: PointerLike) => {
      if (event.pointerType !== 'mouse') return
      want()
      const pointer = { x: event.clientX, y: event.clientY }
      if (open) show(company, pointer)
      else {
        // It opens where the pointer has got to by then.
        waiting = pointer
        later(() => show(company, waiting), OPEN_AFTER)
      }
    },
    move: (company: Company, event: PointerLike) => {
      if (event.pointerType !== 'mouse') return
      const pointer = { x: event.clientX, y: event.clientY }
      waiting = pointer
      if (!open || current !== company || calm) return
      aim = aimAt(company, pointer)
      run()
    },
    leave: (event: PointerLike) => {
      if (event.pointerType !== 'mouse') return
      if (open) later(hide, CLOSE_AFTER)
      else clearTimeout(timer)
    },
    /** From the keyboard only: a click's focus leaves the pointer's window to the pointer. */
    focus: (company: Company, link: Element) => {
      if (!link.matches(':focus-visible')) return
      want()
      show(company, null)
    },
    blur: () => later(hide, CLOSE_AFTER),

    /** The window mounted (or went): `win` is placed from `box`, its containing block's origin. */
    attach: (element: HTMLElement | null, box: HTMLElement | null) => {
      win = element
      origin = box
      if (!win) return
      win.toggleAttribute('data-calm', calm)
      if (open && current) {
        aim = aimAt(current, openedAt)
        appear()
      }
    },
    /** Reduced motion turned on or off: the window starts afresh, shut. */
    setCalm: (value: boolean) => {
      if (value === calm) return
      calm = value
      reset()
    },
    dispose: reset,
  }
}
