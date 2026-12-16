import { play } from 'cuelume'
import { animate, AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { aboutCopy, Lead } from '../kit'
import { jakartaPlace } from '../live/earth-data'
import { useIsDark } from '../live/shared'
import { useLive } from './ambient'
import { createEarth, earthSpot, warmEarth, warmWorld } from './earth-globe'
import type { Earth, EarthPose } from './earth-globe'
import { floatingPill, jakartaTime, useCanHover } from './shared'

import './globe.css'

// A small Earth before "Jakarta", drawn as Apple Maps draws its globe, the city marked and facing
// the reader, swaying a little by itself. A press lifts it out of the line into a round window
// and dives in, in one motion: the whole globe, Indonesia, Java, then the bay Jakarta sits on, all
// one sphere.

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const smoothstep = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Whether the sun is down over Jakarta now, for the label. */
function nightInJakarta(now: Date) {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((now.getTime() - start) / 86_400_000)
  const sunLat = 23.44 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365)
  const sunLon = (12 - now.getUTCHours() - now.getUTCMinutes() / 60) * 15
  const r = Math.PI / 180
  const height =
    Math.sin(jakartaPlace.lat * r) * Math.sin(sunLat * r) +
    Math.cos(jakartaPlace.lat * r) *
      Math.cos(sunLat * r) *
      Math.cos((jakartaPlace.lon - sunLon) * r)
  return height < 0
}

// The minute now, for Jakarta's clock.
const minuteNow = () => Math.floor(Date.now() / 60_000)
const subscribeMinute = (change: () => void) => {
  const timer = setInterval(change, 10_000)
  return () => clearInterval(timer)
}

/** How far the globe in the line sways either side of Jakarta, in degrees, and how often. */
const sway = { reach: 16, every: 14_000 }
/** Jakarta's dot's radius, in CSS pixels: in the line, and in the window. */
const pinSize = { small: 1.1, large: 4 }
/** The widest the window opens, in CSS pixels. */
const windowSize = 280
/**
 * Where the dive lands: the ground the window shows across, in kilometres, and how far north
 * of Jakarta's dot its middle sits, in degrees, so the bay's shore fills the top of the window.
 */
const landed = { span: 44, north: 0.044 }
const earthRadius = 6371
/** How far past Jakarta's landing a hand can pull in, as a log of the scale. */
const closest = Math.log(1.6)
/** How far an arrow key moves the map, as a share of the window. */
const arrowStep = 0.22
const arrowMoves = new Map<string, [number, number]>([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, 1]],
  ['ArrowDown', [0, -1]],
])

/**
 * The motion's springs, as Apple's response in seconds, all without bounce (DESIGN.md).
 * `lift` carries the globe out of the line into its window (SwiftUI's `.smooth`); `dive` pulls
 * the camera in, through two springs in a chain, so the zoom gathers speed gently, runs evenly
 * through the middle of its range and settles on the bay, instead of a single spring's rush at
 * the start and long crawl at the end. Closing is quicker than opening: our choice, as the
 * Gallery's close is, since the way back is only the way out. `glide` is a + or − press.
 */
const motionOf = {
  lift: { open: 0.5, close: 0.42 },
  dive: { open: 0.62, close: 0.42 },
  glide: 0.3,
  hold: 0.6,
}
/**
 * Where the two overlap: the dive sets off once the lift is this far along, and the lift back
 * into the line once the camera is this close to the whole globe (a log of the scale).
 */
const overlap = { open: 0.35, close: 1.4 }

/** A critically damped spring on one number (Apple's response, a damping ratio of 1). */
type Spring = { value: number; velocity: number; target: number; response: number }
const spring = (value: number, response: number): Spring => ({
  value,
  velocity: 0,
  target: value,
  response,
})
/** Steps a spring `dt` seconds towards `target` (its own unless given), in small sub-steps. */
function step(spring: Spring, dt: number, target = spring.target) {
  const stiffness = ((2 * Math.PI) / spring.response) ** 2
  const damping = (4 * Math.PI) / spring.response
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    spring.velocity += (stiffness * (target - spring.value) - damping * spring.velocity) * h
    spring.value += spring.velocity * h
  }
}
const resting = (spring: Spring, target = spring.target, scale = 1) =>
  Math.abs(spring.value - target) < 0.0005 * scale && Math.abs(spring.velocity) < 0.002 * scale

type Place = {
  /** The window's box on the page. */
  left: number
  top: number
  size: number
  /** From the window's middle back to the globe in the line. */
  dx: number
  dy: number
  /** The globe's radius in the line. */
  from: number
}

/** Where the window lands: under the line, or over it where the screen has no room below. */
function placeFor(inline: DOMRect): Place {
  const size = Math.min(windowSize, innerWidth - 24)
  const centreX = inline.left + inline.width / 2
  const left = clamp(centreX - size / 2, 12, innerWidth - size - 12)
  const below = inline.bottom + 14
  const above = inline.top - 14 - size
  const top = below + size > innerHeight - 8 && above > 8 ? above : below
  return {
    left: left + scrollX,
    top: top + scrollY,
    size,
    dx: centreX - (left + size / 2),
    dy: inline.top + inline.height / 2 - (top + size / 2),
    from: inline.width / 2,
  }
}

function BigGlobe({
  open,
  inline,
  startLon,
  theme,
  time,
  onClose,
  onClosed,
}: {
  open: boolean
  inline: HTMLElement
  /** How far from Jakarta the globe in the line had swayed when pressed, in degrees. */
  startLon: number
  theme: EarthPose['theme']
  time: string
  onClose: () => void
  onClosed: () => void
}) {
  const reduce = useReducedMotion()
  const [place] = useState(() => placeFor(inline.getBoundingClientRect()))
  const panel = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLButtonElement>(null)
  const earth = useRef<Earth | null>(null)
  const themeNow = useRef(theme)
  const half = place.size / 2
  /** The dive's landing: the log of the planet's radius over the window's, full of the bay. */
  const landedLevel = Math.log((2 * earthRadius) / landed.span)
  // The motion: the lift out of the line (0 to 1), the camera's lead and the camera itself (the
  // log of the planet's radius over the window's: 0 the whole globe, `landedLevel` the bay), and
  // how much of what a hand moved still holds (eased home as it closes).
  const springs = useRef({
    lift: spring(0, motionOf.lift.open),
    lead: spring(0, motionOf.dive.open),
    level: spring(0, motionOf.dive.open),
    hold: spring(1, motionOf.hold),
  })
  // How far a hand has moved the map from Jakarta, in degrees.
  const moved = useRef({ lon: 0, lat: 0 })
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const glides = useRef<{ stop: () => void }[]>([])
  // Whether it is open, whether a hand has moved or zoomed the map since it opened, and the
  // frame loop that steps the springs.
  const opened = useRef(open)
  const taken = useRef(false)
  const frame = useRef(0)
  const closedRef = useRef(onClosed)
  closedRef.current = onClosed

  const paint = () => {
    const box = panel.current
    if (!box) return
    const { lift, level, hold } = springs.current
    const grown = clamp(lift.value, 0, 1.2)
    // The window grows by ratio from the globe in the line to its full size.
    const shown = place.from * (half / place.from) ** grown
    const radius = shown * Math.exp(level.value)
    const rest = 1 - grown
    // Over the last of the way in, the middle moves up from Jakarta's dot to the bay's shore.
    const near = smoothstep(landedLevel - 3, landedLevel, level.value)
    const pose: EarthPose = {
      lon: jakartaPlace.lon + startLon * rest + moved.current.lon * hold.value,
      lat: jakartaPlace.lat + landed.north * near + moved.current.lat * hold.value,
      radius,
      window: shown,
      pin: pinSize.small + (pinSize.large - pinSize.small) * clamp(grown),
      theme: themeNow.current,
    }
    earth.current?.draw(pose)
    box.style.transform = reduce ? '' : `translate(${place.dx * rest}px, ${place.dy * rest}px)`
    box.style.setProperty('--shown', (shown / half).toFixed(4))
    box.style.setProperty('--grown', clamp(grown).toFixed(3))
    // The globe in the line shows until this one covers it, and again once it is back.
    inline.style.opacity = grown > 0.004 ? '0' : ''
    // Jakarta's ring and label ride its dot while it is in the window.
    const spot = earthSpot(pose, jakartaPlace)
    const inside = spot.facing && Math.hypot(spot.x, spot.y) < shown - 10
    box.style.setProperty('--pin-x', `${spot.x.toFixed(2)}px`)
    box.style.setProperty('--pin-y', `${spot.y.toFixed(2)}px`)
    box.style.setProperty('--pinned', inside ? '1' : '0')
    // The label waits for the dive to land, or for a hand to take the map over.
    const there = taken.current || level.value > landedLevel - 0.1
    box.toggleAttribute('data-still', opened.current && grown > 0.9 && there)
  }

  /** Steps the springs each frame until they rest; the open and close hand over between them. */
  const run = () => {
    if (frame.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const { lift, lead, level, hold } = springs.current
      if (opened.current) {
        // The dive sets off once the globe is well on its way out of the line.
        if (!taken.current && lift.value > overlap.open) lead.target = landedLevel
      } else if (level.value < overlap.close && lead.target === 0) {
        // The globe goes back into the line once the camera is nearly out again.
        lift.target = 0
      }
      step(lift, dt)
      step(lead, dt)
      step(level, dt, lead.value)
      step(hold, dt)
      paint()
      const still =
        resting(lift) && resting(lead) && resting(level, lead.value) && resting(hold, hold.target)
      if (!opened.current && lift.target === 0 && resting(lift, 0, 4)) {
        frame.current = 0
        closedRef.current()
        return
      }
      if (still) {
        frame.current = 0
        return
      }
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  useEffect(() => {
    const element = host.current
    if (!element) return
    earth.current = createEarth(element, {
      size: place.size,
      ratio: Math.min(window.devicePixelRatio || 1, 2),
      closer: true,
      onChange: paint,
    })
    paint()
    surface.current?.focus({ preventScroll: true })
    return () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      earth.current?.destroy()
      earth.current = null
      inline.style.opacity = ''
    }
    // Made once, where the press found the line.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  useEffect(() => {
    themeNow.current = theme
    paint()
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [theme])

  // Opening lifts the globe out and dives; closing comes back out the same way, from wherever
  // it is and with the speed it has, and whatever a hand moved eases home with it.
  useEffect(() => {
    for (const glide of glides.current) glide.stop()
    glides.current = []
    opened.current = open
    taken.current = false
    const { lift, lead, level, hold } = springs.current
    if (reduce) {
      // Nothing flies: the window fades in already on Jakarta, and out.
      lift.value = lift.target = 1
      lead.value = lead.target = level.value = level.target = landedLevel
      paint()
      const box = panel.current
      if (box && open) {
        // From nothing: read back so the fade has somewhere to start.
        box.style.opacity = '0'
        void box.offsetWidth
      }
      if (box) box.style.opacity = open ? '1' : '0'
      if (open) return
      const timer = setTimeout(() => closedRef.current(), 200)
      return () => clearTimeout(timer)
    }
    if (open) {
      lift.response = motionOf.lift.open
      lead.response = level.response = motionOf.dive.open
      lift.target = 1
      // Reopened mid-way: what was moved stays where the close had brought it.
      moved.current = {
        lon: moved.current.lon * hold.value,
        lat: moved.current.lat * hold.value,
      }
      hold.value = hold.target = 1
      hold.velocity = 0
      if (lift.value > overlap.open) lead.target = landedLevel
    } else {
      lift.response = motionOf.lift.close
      lead.response = level.response = motionOf.dive.close
      lead.target = 0
      hold.target = 0
      // Barely out of the line: there is no dive to come back from.
      if (level.value < 0.1) lift.target = 0
    }
    paint()
    run()
    // Runs as it opens and as it closes.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [open, reduce])

  useEffect(() => {
    if (!open) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const onDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      if (panel.current?.contains(event.target) || inline.contains(event.target)) return
      onClose()
    }
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onDown)
    addEventListener('resize', onClose)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onDown)
      removeEventListener('resize', onClose)
    }
  }, [open, onClose, inline])

  /** The planet's radius on screen now, in CSS pixels. */
  const radiusNow = () => {
    const { lift, level } = springs.current
    return place.from * (half / place.from) ** clamp(lift.value, 0, 1.2) * Math.exp(level.value)
  }
  /** Moves the map by a distance on screen, in CSS pixels: the ground follows the hand. */
  const moveBy = (dx: number, dy: number) => {
    const degrees = 180 / Math.PI / radiusNow()
    const lat = clamp(
      moved.current.lat + dy * degrees,
      -70 - jakartaPlace.lat,
      70 - jakartaPlace.lat,
    )
    const around = Math.cos(((jakartaPlace.lat + lat) * Math.PI) / 180)
    moved.current = { lon: moved.current.lon - (dx * degrees) / around, lat }
    taken.current = true
    paint()
  }
  /** Pulls the camera in or out, between the whole globe and a little past Jakarta. */
  const zoomTo = (target: number, glide: boolean) => {
    const { lead, level } = springs.current
    const next = clamp(target, 0, landedLevel + closest)
    taken.current = true
    if (!glide || reduce) {
      lead.value = lead.target = level.value = next
      lead.velocity = level.velocity = 0
      paint()
      return
    }
    lead.response = level.response = motionOf.glide
    lead.target = next
    run()
  }

  // The wheel (or a pinch on a trackpad) pulls in and out while the window is open. React's
  // wheel listener is passive, and this one has to keep the page still.
  useEffect(() => {
    const element = surface.current
    if (!element || !open) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const { level } = springs.current
      zoomTo(level.value - event.deltaY * (event.ctrlKey ? 0.012 : 0.003), false)
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
    // oxlint-disable-next-line react/exhaustive-deps -- reads refs
  }, [open])

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!open) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, moved: false }
    dragged.current = false
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const held = drag.current
    if (!held) return
    const dx = event.clientX - held.x
    const dy = event.clientY - held.y
    if (!held.moved && Math.hypot(dx, dy) < 4) return
    if (!held.moved) {
      // A hand on the map stops a dive still on its way, where it is.
      for (const glide of glides.current) glide.stop()
      glides.current = []
      const { lead, level } = springs.current
      lead.value = lead.target = level.value
      lead.velocity = level.velocity = 0
    }
    held.moved = true
    dragged.current = true
    held.x = event.clientX
    held.y = event.clientY
    moveBy(dx, dy)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return
    if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault()
      const { lead } = springs.current
      zoomTo(lead.target + (event.key === '-' ? -1 : 1) * Math.log(3), true)
      return
    }
    const move = arrowMoves.get(event.key)
    if (!move) return
    event.preventDefault()
    const distance = place.size * arrowStep
    let last = 0
    const glide = animate(0, 1, {
      ...(reduce ? { duration: 0 } : toMotion(swiftui.smooth)),
      onUpdate: (value) => {
        moveBy(-move[0] * distance * (value - last), move[1] * distance * (value - last))
        last = value
      },
    })
    glides.current.push(glide)
  }

  return createPortal(
    <div
      ref={panel}
      className="objects-earth-panel pointer-events-none absolute z-50"
      style={{ left: place.left, top: place.top, width: place.size, height: place.size }}
    >
      <span aria-hidden="true" className="objects-earth-rim" />
      <div ref={host} aria-hidden="true" className="absolute inset-0" />
      <button
        ref={surface}
        type="button"
        aria-label={`Jakarta, Indonesia, on the map. ${time} there now. Arrow keys move the map, plus and minus pull in and out, press to close.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onClick={() => {
          // A press closes it; letting go of a drag doesn't.
          if (dragged.current) dragged.current = false
          else onClose()
        }}
        onKeyDown={onKeyDown}
        className={cn(
          'absolute inset-0 block cursor-grab touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring active:cursor-grabbing',
          open ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      />
      <span aria-hidden="true" className="objects-earth-pulse" />
      <span aria-hidden="true" className={cn(floatingPill, 'objects-earth-label tabular-nums')}>
        Jakarta <span className="text-neutral-500 dark:text-neutral-400">{time}</span>
      </span>
    </div>,
    document.body,
  )
}

export function JakartaGlobe() {
  const canHover = useCanHover()
  const dark = useIsDark()
  const theme = dark ? 'dark' : 'light'
  const themeNow = useRef<EarthPose['theme']>(theme)
  const button = useRef<HTMLButtonElement>(null)
  const host = useRef<HTMLSpanElement>(null)
  const earth = useRef<Earth | null>(null)
  const [drawn, setDrawn] = useState(false)
  const turned = useRef(0)
  const swayed = useRef(0)
  // Its WebGL context lives only while the line is near the screen.
  const near = useInView(button, { margin: '480px' })
  const live = useLive(button)
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed')
  const stateNow = useRef(state)
  const go = (next: typeof state) => {
    stateNow.current = next
    setState(next)
  }
  const [hovered, setHovered] = useState(false)
  // What the window grows out of: the globe in the line and how far it had swayed when pressed.
  const [launch, setLaunch] = useState<{ inline: HTMLElement; lon: number } | null>(null)

  const minute = useSyncExternalStore(subscribeMinute, minuteNow, () => null)
  const now = minute === null ? null : new Date(minute * 60_000)
  const night = now ? nightInJakarta(now) : false
  const time = now ? jakartaTime(now).label : '12:00'

  const paint = () => {
    const element = host.current
    if (!element) return
    const radius = element.clientWidth / 2
    earth.current?.draw({
      lon: jakartaPlace.lon + turned.current,
      lat: jakartaPlace.lat,
      radius,
      window: radius,
      pin: pinSize.small,
      theme: themeNow.current,
    })
  }

  // The small world loads with the page, so the globe has its land the moment it is made.
  useEffect(warmWorld, [])

  useEffect(() => {
    const element = host.current
    if (!element || !near) return
    const made = createEarth(element, {
      size: element.clientWidth,
      // Drawn at three times its size at least: the planet is a few dozen pixels across.
      ratio: Math.max(3, window.devicePixelRatio || 1),
      closer: false,
      onChange: paint,
    })
    earth.current = made
    setDrawn(made !== null)
    paint()
    return () => {
      earth.current = null
      made?.destroy()
      setDrawn(false)
    }
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [near])

  useEffect(() => {
    themeNow.current = theme
    paint()
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [theme])

  // It sways either side of Jakarta, slowly, so the city never leaves its face.
  useEffect(() => {
    if (!live || state !== 'closed') return
    let frame = 0
    const start = performance.now() - swayed.current
    const tick = (at: number) => {
      swayed.current = at - start
      turned.current = Math.sin((swayed.current / sway.every) * Math.PI * 2) * sway.reach
      paint()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [live, state])

  const close = () => {
    if (stateNow.current !== 'open') return
    play('close')
    go('closing')
  }

  return (
    <>
      <motion.button
        ref={button}
        type="button"
        aria-expanded={state === 'open'}
        aria-label={`Jakarta on the globe, ${time} there now. Press to fly in to it.`}
        onPointerEnter={(event) => {
          warmEarth()
          if (event.pointerType === 'mouse' && canHover) setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          warmEarth()
          setHovered(event.currentTarget.matches(':focus-visible'))
        }}
        onBlur={() => setHovered(false)}
        onClick={() => {
          setHovered(false)
          if (stateNow.current === 'open') return close()
          if (!button.current || !drawn) return
          play('open')
          // A press while it is still flying home turns it round from where it is.
          if (stateNow.current === 'closing') return go('open')
          setLaunch({ inline: button.current, lon: turned.current })
          go('open')
        }}
        animate={{ scale: hovered && state === 'closed' ? 1.16 : 1 }}
        transition={toMotion(swiftui.snappy)}
        className="objects-earth relative -my-2 mr-[0.16em] inline-block size-[1.3em] cursor-pointer touch-manipulation rounded-full p-0 align-[-0.26em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span aria-hidden="true" className={cn('objects-earth-still', drawn && 'opacity-0')} />
        <span ref={host} aria-hidden="true" className="relative block size-full" />
        <AnimatePresence>
          {hovered && state === 'closed' && (
            <motion.span
              aria-hidden="true"
              className={cn(floatingPill, 'bottom-full mb-1.5 tabular-nums')}
              style={{ x: '-50%' }}
              initial={{ opacity: 0, y: 4, scale: 0.92, filter: 'blur(3px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 2, scale: 0.96, filter: 'blur(2px)' }}
              transition={toMotion(swiftui.snappy)}
            >
              {time} · {night ? 'night' : 'day'} in Jakarta
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      {state !== 'closed' && launch && (
        <BigGlobe
          open={state === 'open'}
          inline={launch.inline}
          startLon={launch.lon}
          theme={theme}
          time={time}
          onClose={close}
          onClosed={() => {
            // Focus goes back to the globe in the line, unless it has moved on elsewhere.
            const focused = document.activeElement
            const lost = !focused || focused === document.body || !focused.isConnected
            const inPanel = focused?.closest('.objects-earth-panel')
            go('closed')
            if (lost || inPanel) button.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </>
  )
}

const [before, after] = aboutCopy.intro.split('Jakarta')

function GlobeDemo() {
  return (
    <Lead>
      {before}
      <span className="whitespace-nowrap">
        <JakartaGlobe />
        Jakarta
      </span>
      {after}
    </Lead>
  )
}

export const globeDemo = GlobeDemo
