import { play } from 'cuelume'
import {
  animate,
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
} from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { jakartaPlace } from '../live/earth-data'
import { useLive } from './ambient'
import { createEarth, earthSpot, warmEarth, warmWorld } from './earth-globe'
import type { Earth, EarthPose } from './earth-globe'
import { Chip, Chips, floatingPill, jakartaTime, useCanHover } from './shared'

import './globe.css'

// The Earth after "Jakarta", the city marked and facing the reader, lit as the planet is now:
// daylight while the sun is up over Jakarta, its cities' lights by night. It sways a little by
// itself. A press lifts it out of the line and dives in: the globe grows into a round window,
// Indonesia fills it, then Java, then the bay Jakarta sits on, all one textured sphere.

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const smoothstep = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Where the sun is overhead now, in degrees. */
function subsolar(now: Date) {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((now.getTime() - start) / 86_400_000)
  const lat = 23.44 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365)
  const hours = now.getUTCHours() + now.getUTCMinutes() / 60
  return { lat, lon: (12 - hours) * 15 }
}

/** Whether the sun is down over Jakarta. */
function nightOverJakarta(sun: { lat: number; lon: number }) {
  const radians = Math.PI / 180
  const height =
    Math.sin(jakartaPlace.lat * radians) * Math.sin(sun.lat * radians) +
    Math.cos(jakartaPlace.lat * radians) *
      Math.cos(sun.lat * radians) *
      Math.cos((jakartaPlace.lon - sun.lon) * radians)
  return height < 0
}

// The minute now, for Jakarta's clock and its sun.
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
 * of Jakarta's dot its middle sits, in degrees, which is the middle of the closest view, so the
 * window is full of it.
 */
const landed = { span: 44, north: 0.044 }
const earthRadius = 6371
/** How far past Jakarta's landing a hand can pull in: the imagery softens beyond it. */
const closest = Math.log(1.2)
/** How far an arrow key moves the map, as a share of the window. */
const arrowStep = 0.22
const arrowMoves = new Map<string, [number, number]>([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, 1]],
  ['ArrowDown', [0, -1]],
])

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
  sun,
  time,
  onClose,
  onClosed,
}: {
  open: boolean
  inline: HTMLElement
  /** How far from Jakarta the globe in the line had swayed when pressed, in degrees. */
  startLon: number
  sun: { lon: number; lat: number }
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
  const sunNow = useRef(sun)
  // The camera: the log of the planet's radius on screen, from the globe in the line to the
  // window full of Jakarta's bay. One value, so the globe grows by ratio all the way in.
  const levels = {
    line: Math.log(place.from),
    globe: Math.log(place.size / 2),
    landed: Math.log((place.size * earthRadius) / landed.span),
  }
  const level = useMotionValue(levels.line)
  // How far a hand has moved the map from Jakarta, in degrees, and how much of that still holds.
  const moved = useRef({ lon: 0, lat: 0 })
  const hold = useRef(1)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const motions = useRef<{ stop: () => void }[]>([])
  // Whether it is open, and whether a hand has moved or zoomed the map since it opened.
  const opened = useRef(open)
  const taken = useRef(false)

  const paint = () => {
    const box = panel.current
    if (!box) return
    const radius = Math.exp(level.get())
    const half = place.size / 2
    // The window is the globe until the globe outgrows it, eased from one into the other.
    const shown = (radius ** -3 + half ** -3) ** (-1 / 3)
    const grown = clamp(Math.log(shown / place.from) / Math.log(half / place.from))
    const rest = 1 - grown
    // Over the last of the way in, the middle moves up from Jakarta's dot to the bay's shore.
    const near = smoothstep(levels.landed - 3, levels.landed, level.get())
    const pose: EarthPose = {
      lon: jakartaPlace.lon + startLon * rest + moved.current.lon * hold.current,
      lat: jakartaPlace.lat + landed.north * near + moved.current.lat * hold.current,
      radius,
      window: shown,
      pin: pinSize.small + (pinSize.large - pinSize.small) * grown,
      sun: sunNow.current,
    }
    earth.current?.draw(pose)
    box.style.transform = reduce ? '' : `translate(${place.dx * rest}px, ${place.dy * rest}px)`
    box.style.setProperty('--shown', (shown / half).toFixed(4))
    box.style.setProperty('--grown', grown.toFixed(3))
    // The globe in the line shows until this one covers it, and again once it is back.
    inline.style.opacity = level.get() > levels.line + 0.02 ? '0' : ''
    // Jakarta's ring and label ride its dot while it is in the window.
    const spot = earthSpot(pose, jakartaPlace)
    const inside = spot.facing && Math.hypot(spot.x, spot.y) < shown - 10
    box.style.setProperty('--pin-x', `${spot.x.toFixed(2)}px`)
    box.style.setProperty('--pin-y', `${spot.y.toFixed(2)}px`)
    box.style.setProperty('--pinned', inside ? '1' : '0')
    // The label waits for the dive to land, or for a hand to take the map over.
    const there = taken.current || level.get() > levels.landed - 0.1
    box.toggleAttribute('data-still', opened.current && grown > 0.9 && there)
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
    const stop = level.on('change', paint)
    return () => {
      stop()
      earth.current?.destroy()
      earth.current = null
      inline.style.opacity = ''
    }
    // Made once, where the press found the line.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  useEffect(() => {
    sunNow.current = sun
    paint()
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [sun.lon, sun.lat])

  // One spring on the camera dives in; closing runs it back out, quicker, from wherever it is
  // and with the speed it has, and whatever a hand moved eases home with it.
  useEffect(() => {
    for (const running of motions.current) running.stop()
    motions.current = []
    opened.current = open
    taken.current = false
    paint()
    if (reduce) {
      // Nothing flies: the window fades in already on Jakarta, and out.
      level.jump(levels.landed)
      const box = panel.current
      if (box && open) {
        // From nothing: read back so the fade has somewhere to start.
        box.style.opacity = '0'
        void box.offsetWidth
      }
      if (box) box.style.opacity = open ? '1' : '0'
      if (open) return
      const timer = setTimeout(onClosed, 200)
      return () => clearTimeout(timer)
    }
    // The dive starts a frame on, once the planet's textures are in: uploading them takes a
    // moment that would otherwise come out of the start of the move.
    let frame = requestAnimationFrame(() => {
      frame = 0
      motions.current.push(
        animate(level, open ? levels.landed : levels.line, {
          ...toMotion(spring(open ? 1.5 : 0.9)),
          onComplete: () => {
            if (!open) onClosed()
          },
        }),
      )
    })
    if (!open) {
      motions.current.push(
        animate(hold.current, 0, {
          ...toMotion(spring(0.6)),
          onUpdate: (value) => {
            hold.current = value
          },
        }),
      )
    } else {
      // Reopened mid-way: what was moved stays where the close had brought it.
      moved.current = {
        lon: moved.current.lon * hold.current,
        lat: moved.current.lat * hold.current,
      }
      hold.current = 1
    }
    return () => {
      if (frame) cancelAnimationFrame(frame)
      for (const running of motions.current) running.stop()
    }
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

  /** Moves the map by a distance on screen, in CSS pixels: the ground follows the hand. */
  const moveBy = (dx: number, dy: number) => {
    const degrees = 180 / Math.PI / Math.exp(level.get())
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
  /** Pulls the camera in or out to a level, between the whole globe and a little past Jakarta. */
  const zoomTo = (target: number, glide: boolean) => {
    const next = clamp(target, levels.globe, levels.landed + closest)
    taken.current = true
    for (const running of motions.current) running.stop()
    if (!glide || reduce) {
      motions.current = []
      level.set(next)
      return
    }
    motions.current = [animate(level, next, toMotion(swiftui.smooth))]
  }

  // The wheel (or a pinch on a trackpad) pulls in and out while the window is open. React's
  // wheel listener is passive, and this one has to keep the page still.
  useEffect(() => {
    const element = surface.current
    if (!element || !open) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomTo(level.get() - event.deltaY * (event.ctrlKey ? 0.012 : 0.003), false)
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
      // A hand on the map stops whatever was moving it.
      for (const running of motions.current) running.stop()
      motions.current = []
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
      zoomTo(level.get() + (event.key === '-' ? -1 : 1) * Math.log(3), true)
      return
    }
    const move = arrowMoves.get(event.key)
    if (!move) return
    event.preventDefault()
    const step = place.size * arrowStep
    let last = 0
    const glide = animate(0, 1, {
      ...(reduce ? { duration: 0 } : toMotion(swiftui.snappy)),
      onUpdate: (value) => {
        moveBy(-move[0] * step * (value - last), move[1] * step * (value - last))
        last = value
      },
    })
    motions.current.push(glide)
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
        aria-label={`Jakarta, Indonesia, from above. ${time} there now. Arrow keys move the map, plus and minus pull in and out, press to close.`}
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

function JakartaGlobe({ preview }: { preview: boolean }) {
  const canHover = useCanHover()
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
  const real = now ? subsolar(now) : { lon: jakartaPlace.lon, lat: 0 }
  // The preview shows the other half of the day: the sun twelve hours on.
  const sun = preview ? { lon: real.lon + 180, lat: real.lat } : real
  const sunNow = useRef(sun)
  const night = nightOverJakarta(sun)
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
      sun: sunNow.current,
    })
  }

  // The world's two pictures load with the page, so the globe has its land the moment it is made.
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
    sunNow.current = sun
    paint()
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [sun.lon, sun.lat, near])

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
          if (state === 'open') return close()
          if (!button.current || !drawn) return
          play('open')
          setLaunch({ inline: button.current, lon: turned.current })
          go('open')
        }}
        animate={{ scale: hovered && state === 'closed' ? 1.16 : 1 }}
        transition={toMotion(swiftui.snappy)}
        className={cn(
          'objects-earth relative -my-2 ml-[0.14em] inline-block size-[1.4em] cursor-pointer touch-manipulation rounded-full p-0 align-[-0.3em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
          night && 'night',
        )}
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
          sun={sun}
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

function GlobeDemo() {
  const [preview, setPreview] = useState(false)
  return (
    <div>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta
        <JakartaGlobe preview={preview} />, but in the fast-paced, messy world of tech we’re in, my
        love for design, engineering, and product is why I’d call myself a design engineer.
      </Lead>
      <Chips>
        <Chip on={preview} onToggle={() => setPreview((on) => !on)}>
          preview the other half of the day
        </Chip>
      </Chips>
    </div>
  )
}

export const globeDemo = GlobeDemo
