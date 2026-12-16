import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FocusEvent, MouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { SpringState } from '#/lib/flight-springs'
import { spring } from '#/lib/transition'

import { labAsset } from '../kit'
import { useCalm } from '../work/live'
import { SketchPill } from '../work/pen-sketch'
import { SafariWindow, WINDOW } from '../work/safari-window'
import type { Site } from '../work/safari-window'
import type { CompanyKey } from '../work/shared'

// The company pills of a composed About: each arrives as its pen sketch (work-pen-sketch-pill)
// and, at rest the homepage's pill, opens its Safari window under a resting pointer
// (work-browser-preview). The two concepts each hold their own paragraphs, so this joins them:
// the sketch is the concept's own pill, and the window's following is the concept's code with
// the paragraphs taken off it.

const sites: readonly (Site<CompanyKey> & { href?: string })[] = [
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
    shot: null,
  },
]
const hrefOf = (company: CompanyKey) => sites.find((site) => site.key === company)?.href

// When each pill's sketch starts once the work paragraph is in view (ms), and the hand it is
// drawn in: the sketch concept's own.
const starts = { docdraft: 100, meetingAi: 650, apple: 1200 }
const seeds = { docdraft: 3, meetingAi: 11, apple: 23 }
/** A sketch has given way to its glass pill about this long after it starts (ms). */
const SKETCH_FOR = 1500
/** The Academy's pill is the homepage's this long after the sketches begin (ms). */
export const ACADEMY_SHIPS = starts.apple + SKETCH_FOR

// The window's timing and reach, as the preview concept sets them.
const OPEN_AFTER = 110
const CLOSE_AFTER = 90
const GAP = 10
const NEAR = 6
const FAR = 16
const EDGE = 8
const CURSOR = 22
const follow = springOf(spring(0.4, 0.3))
const arrive = springOf(spring(0.26))
const leave = springOf(spring(0.2))
const LEAN = 0.0042
const MOST_LEAN = 3.5
const FROM = 0.9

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

type Pills = {
  /** Draws `company`'s pill. `below` opens its window under it, for a pill with things on top. */
  pill: (company: CompanyKey, below?: boolean) => ReactNode
  /** The one Safari window, to render last inside `frame`'s element. */
  window: ReactNode
  /** The sketches have begun: the work paragraph is in view and the fonts are in. */
  drawing: boolean
}

/**
 * The pills of one About section. `frame` is the positioned element the window is placed in,
 * and `watch` the paragraph whose coming into view starts the sketches.
 */
export function usePills(
  frame: React.RefObject<HTMLElement | null>,
  watch: React.RefObject<HTMLElement | null>,
): Pills {
  const calm = useCalm()
  const win = useRef<HTMLDivElement>(null)
  const pills = useRef(new Map<CompanyKey, HTMLElement>())
  const below = useRef(new Set<CompanyKey>())
  const [current, setCurrent] = useState<CompanyKey | null>(null)
  const [drawing, setDrawing] = useState(false)

  // Once, when the work paragraph is in view and the page's fonts have set the pills' widths.
  useEffect(() => {
    const el = watch.current
    if (!el) return
    let live = true
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        void document.fonts.ready.then(() => {
          if (live) setDrawing(true)
        })
      },
      { threshold: 0.6 },
    )
    observer.observe(el)
    return () => {
      live = false
      observer.disconnect()
    }
  }, [watch])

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
  const aimAt = useCallback(
    (key: CompanyKey, pointer: Point | null): Aim => {
      const frameEl = frame.current
      const pill = pills.current.get(key)
      if (!frameEl || !pill) return motion.current.aim
      const box = frameEl.getBoundingClientRect()
      const at = pill.getBoundingClientRect()
      const middle = pointer ? pointer.x : at.left + at.width / 2
      const lift = pointer
        ? NEAR + (FAR - NEAR) * clamp(1 - (pointer.y - at.top) / at.height, 0, 1)
        : GAP
      const above = !below.current.has(key) && at.top - FAR - WINDOW.h >= EDGE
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
    },
    [frame],
  )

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

  const pill = (company: CompanyKey, under = false) => (
    // The sketch's pill takes no handlers of its own, so the window's are on a span round it.
    <span
      role="presentation"
      ref={(el) => {
        const link = el?.querySelector('a')
        if (link) {
          pills.current.set(company, link)
          // The sketch's pill leads where the homepage's does; the window's shows where it says.
          const href = hrefOf(company)
          if (href) link.href = href
        } else pills.current.delete(company)
        if (under) below.current.add(company)
        else below.current.delete(company)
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
        if (event.target.matches(':focus-visible')) show(company, null)
      }}
      onBlur={() => later(hide, CLOSE_AFTER)}
      onClick={(event: MouseEvent) => {
        // A touch's first tap opens the window; the second follows the link.
        if (lastPointer.current === 'mouse') return
        if (motion.current.open && motion.current.key === company) return
        event.preventDefault()
        show(company, null)
      }}
    >
      <SketchPill company={company} at={starts[company]} seed={seeds[company]} go={drawing} />
    </span>
  )

  return {
    pill,
    window: <SafariWindow ref={win} sites={sites} current={current} />,
    drawing,
  }
}
