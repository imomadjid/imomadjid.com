import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { SpringState } from '#/lib/flight-springs'
import { spring } from '#/lib/transition'

import { labAsset } from '../kit'
import { BrowserWindow } from './browser-window'
import { AcademyPara, WorkPara } from './copy'
import { useCalm } from './live'
import { WINDOW } from './safari-window'
import type { Site } from './safari-window'
import { Pill } from './shared'
import type { CompanyKey } from './shared'

// The pills are the homepage's own at rest. Resting the pointer on one opens a small Safari
// window of the company's site by the cursor, and the window follows the cursor over the pill on
// a spring with a little give, leaning into its move as something carried does. From the
// keyboard, or a tap, it stands over the pill.

export const sites: readonly (Site<CompanyKey> & { href?: string })[] = [
  { key: 'docdraft', host: 'docdraft.ai', shot: { light: labAsset('work/docdraft.webp') } },
  {
    key: 'meetingAi',
    host: 'meeting.ai',
    shot: {
      light: labAsset('work/meeting-ai.webp'),
      dark: labAsset('work/meeting-ai-dark.webp'),
    },
  },
  {
    key: 'apple',
    host: 'developeracademy.apps.binus.ac.id',
    href: 'https://developeracademy.apps.binus.ac.id/',
    shot: { light: labAsset('work/academy.webp') },
  },
]
export const hrefOf = (company: CompanyKey) => sites.find((site) => site.key === company)?.href

// How long the pointer rests on a pill before its window opens, and how long after leaving it
// goes: long enough that crossing a pill on the way elsewhere opens nothing.
export const OPEN_AFTER = 110
export const CLOSE_AFTER = 90
// The window's foot stands this far above the pill, or below it where there is no room above.
// By the pointer it rides between NEAR and FAR as the pointer goes from the pill's foot to its
// top, a part of the pointer's own rise.
export const GAP = 10
export const NEAR = 6
export const FAR = 16
/** Kept clear of the viewport's edges. */
export const EDGE = 8
// Under the pointer the window has to clear the cursor's arrow as well.
export const CURSOR = 22
// Following: a spring with a little bounce, so the window trails the pointer and gives as it
// stops. Arriving and leaving: no bounce, as anything that lands in place (DESIGN.md).
export const follow = springOf(spring(0.4, 0.3))
export const arrive = springOf(spring(0.26))
export const leave = springOf(spring(0.2))
/** Degrees the window leans per px/s it is carried at, and the most it leans. */
export const LEAN = 0.0042
export const MOST_LEAN = 3.5
/** The size it grows from. */
export const FROM = 0.9

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

type Point = { x: number; y: number }
type Aim = Point & { originX: number; originY: number }
type Motion = {
  place: SpringState
  presence: SpringState
  aim: Aim
  open: boolean
  key: CompanyKey | null
  raf: number
  last: number
}

export function BrowserPreview() {
  const calm = useCalm()
  const frame = useRef<HTMLDivElement>(null)
  const win = useRef<HTMLDivElement>(null)
  const pills = useRef(new Map<CompanyKey, HTMLElement>())
  const [current, setCurrent] = useState<CompanyKey | null>(null)

  // What the loop reads: where the window is and is going, and whether it is open.
  const motion = useRef<Motion>({
    place: { values: [0, 0], velocities: [0, 0] },
    presence: { values: [0], velocities: [0] },
    aim: { x: 0, y: 0, originX: WINDOW.w / 2, originY: WINDOW.h },
    open: false,
    key: null,
    raf: 0,
    last: 0,
  })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Where the pointer has got to while a window waits to open.
  const waiting = useRef<Point | null>(null)
  const lastPointer = useRef('mouse')
  const calmRef = useRef(calm)
  useLayoutEffect(() => {
    calmRef.current = calm
  })

  /** Where the window goes for `key`'s pill: by `pointer`, or over the pill's middle. */
  const aimAt = useCallback((key: CompanyKey, pointer: Point | null): Aim => {
    const frameEl = frame.current
    const pill = pills.current.get(key)
    if (!frameEl || !pill) return motion.current.aim
    const box = frameEl.getBoundingClientRect()
    const at = pill.getBoundingClientRect()
    const middle = pointer ? pointer.x : at.left + at.width / 2
    const lift = pointer
      ? NEAR + (FAR - NEAR) * clamp(1 - (pointer.y - at.top) / at.height, 0, 1)
      : GAP
    const above = at.top - FAR - WINDOW.h >= EDGE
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
  }, [])

  const paint = useCallback(() => {
    const el = win.current
    if (!el) return
    const { place, presence, aim } = motion.current
    const there = clamp(presence.values[0], 0, 1)
    const lean =
      clamp(-place.velocities[0] * LEAN, -MOST_LEAN, MOST_LEAN) * (aim.originY > 0 ? 1 : -1)
    el.style.transformOrigin = `${aim.originX}px ${aim.originY}px`
    el.style.transform = `translate3d(${place.values[0]}px, ${place.values[1]}px, 0) rotate(${lean}deg) scale(${FROM + (1 - FROM) * presence.values[0]})`
    el.style.opacity = String(clamp(there / 0.6, 0, 1))
    el.toggleAttribute('data-shown', there > 0)
  }, [])

  const run = useCallback(() => {
    const state = motion.current
    if (state.raf) return
    state.last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - state.last) / 1000)
      state.last = now
      const placed = stepSprings(
        state.place,
        [state.aim.x, state.aim.y],
        [follow, follow],
        [0.05, 0.05],
        dt,
      )
      const settled = stepSprings(
        state.presence,
        [state.open ? 1 : 0],
        [state.open ? arrive : leave],
        [0.002],
        dt,
      )
      paint()
      // Gone, it has nowhere to be: it will start from wherever it is next wanted.
      state.raf = (state.open ? placed && settled : settled) ? 0 : requestAnimationFrame(tick)
    }
    state.raf = requestAnimationFrame(tick)
  }, [paint])

  const show = useCallback(
    (key: CompanyKey, pointer: Point | null) => {
      clearTimeout(timer.current)
      const state = motion.current
      const el = win.current
      // Without motion it stands over the pill, wherever the pointer is.
      state.aim = aimAt(key, calmRef.current ? null : pointer)
      state.key = key
      state.open = true
      setCurrent(key)
      if (calmRef.current) {
        if (!el) return
        el.style.transform = `translate3d(${state.aim.x}px, ${state.aim.y}px, 0)`
        el.toggleAttribute('data-open', true)
        return
      }
      // Out of sight, it opens where it is wanted rather than flying there.
      if (state.presence.values[0] <= 0) {
        state.place.values = [state.aim.x, state.aim.y]
        state.place.velocities = [0, 0]
      }
      run()
    },
    [aimAt, run],
  )

  const hide = useCallback(() => {
    clearTimeout(timer.current)
    const state = motion.current
    state.open = false
    if (calmRef.current) win.current?.toggleAttribute('data-open', false)
    else run()
  }, [run])

  const later = (act: () => void, ms: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(act, ms)
  }

  useEffect(() => {
    const state = motion.current
    return () => {
      clearTimeout(timer.current)
      cancelAnimationFrame(state.raf)
      state.raf = 0
    }
  }, [])

  // Switching reduced motion on or off starts the window afresh, shut.
  useEffect(() => {
    const state = motion.current
    const el = win.current
    cancelAnimationFrame(state.raf)
    state.raf = 0
    state.open = false
    state.presence = { values: [0], velocities: [0] }
    if (!el) return
    el.toggleAttribute('data-calm', calm)
    el.removeAttribute('data-open')
    el.removeAttribute('data-shown')
    el.style.opacity = ''
    el.style.transformOrigin = ''
  }, [calm])

  // A tap anywhere but a pill shuts a window a tap opened.
  useEffect(() => {
    const away = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || !motion.current.open) return
      const target = event.target
      if (!(target instanceof Node)) return
      for (const pill of pills.current.values()) if (pill.contains(target)) return
      hide()
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [hide])

  const pill = (company: CompanyKey) => (
    <Pill
      company={company}
      href={hrefOf(company)}
      ref={(el) => {
        if (el) pills.current.set(company, el)
        else pills.current.delete(company)
      }}
      onPointerDown={(event: ReactPointerEvent) => {
        lastPointer.current = event.pointerType
      }}
      onPointerEnter={(event: ReactPointerEvent) => {
        if (event.pointerType !== 'mouse') return
        const pointer = { x: event.clientX, y: event.clientY }
        if (motion.current.open) show(company, pointer)
        else {
          // It opens where the pointer has got to by then.
          waiting.current = pointer
          later(() => show(company, waiting.current), OPEN_AFTER)
        }
      }}
      onPointerMove={(event: ReactPointerEvent) => {
        if (event.pointerType !== 'mouse') return
        const pointer = { x: event.clientX, y: event.clientY }
        const state = motion.current
        waiting.current = pointer
        if (!state.open || state.key !== company || calmRef.current) return
        state.aim = aimAt(company, pointer)
        run()
      }}
      onPointerLeave={(event: ReactPointerEvent) => {
        if (event.pointerType !== 'mouse') return
        if (motion.current.open) later(hide, CLOSE_AFTER)
        else clearTimeout(timer.current)
      }}
      onFocus={(event: FocusEvent<HTMLElement>) => {
        if (event.currentTarget.matches(':focus-visible')) show(company, null)
      }}
      onBlur={() => later(hide, CLOSE_AFTER)}
      onClick={(event: MouseEvent) => {
        // A touch's first tap opens the window; the second follows the link.
        if (lastPointer.current === 'mouse') return
        if (motion.current.open && motion.current.key === company) return
        event.preventDefault()
        show(company, null)
      }}
    />
  )

  return (
    <div ref={frame} className="relative">
      <div className="space-y-8">
        <WorkPara pill={pill} />
        <AcademyPara pill={pill} />
      </div>
      <BrowserWindow ref={win} sites={sites} current={current} />
    </div>
  )
}
