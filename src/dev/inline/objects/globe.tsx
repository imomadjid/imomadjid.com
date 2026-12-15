import createGlobe from 'cobe'
import type { COBEOptions, Globe } from 'cobe'
import { play } from 'cuelume'
import { animate, AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { useLive } from './ambient'
import { Chip, Chips, floatingPill, jakartaTime, useCanHover } from './shared'

// A cobe globe after "Jakarta", the city marked and facing the reader, lit as Jakarta is now: a
// bright blue ball by day, a dark one with glowing land by night. It sways a little by itself.
// A press grows it out of the line into a globe big enough to see where Jakarta is.

const jakarta: [number, number] = [-6.2088, 106.8456]
/** The turn (`phi`) and tilt (`theta`) that bring a place to the middle of a cobe globe. */
const centreOn = ([lat, lng]: [number, number]) => ({
  phi: Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2),
  theta: (lat * Math.PI) / 180,
})
const home = centreOn(jakarta)

const toRadians = (degrees: number) => (degrees * Math.PI) / 180
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** The point on Earth with the sun overhead now: declination and longitude in degrees. */
function subsolar(now: Date) {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((now.getTime() - start) / 86_400_000)
  const declination = 23.44 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365)
  const hours = now.getUTCHours() + now.getUTCMinutes() / 60
  return { lat: declination, lon: (12 - hours) * 15 }
}

/** How much of night it is in Jakarta now: 0 by day, 1 by night, easing through twilight. */
function nightOverJakarta(now: Date) {
  const sun = subsolar(now)
  const [lat, lon] = jakarta
  const height =
    Math.sin(toRadians(lat)) * Math.sin(toRadians(sun.lat)) +
    Math.cos(toRadians(lat)) * Math.cos(toRadians(sun.lat)) * Math.cos(toRadians(lon - sun.lon))
  return smoothstep(0.1, -0.1, height)
}

type Rgb = [number, number, number]
type Look = {
  dark: number
  diffuse: number
  shading: number
  mapBrightness: number
  mapBaseBrightness: number
  baseColor: Rgb
  mapColor: Rgb
  glowColor: Rgb
  markerColor: Rgb
}
// By day a blue ocean with green land, a little flatter than cobe's lit look so the green holds;
// by night cobe's dark globe, its land glowing.
const dayLook: Look = {
  dark: 0,
  diffuse: 1.5,
  shading: 0.55,
  mapBrightness: 14,
  mapBaseBrightness: 0,
  baseColor: [0.22, 0.56, 1],
  mapColor: [0.15, 0.85, 0.35],
  glowColor: [0.5, 0.76, 1],
  markerColor: [1, 0.3, 0.12],
}
const nightLook: Look = {
  dark: 1,
  diffuse: 2.2,
  shading: 1,
  mapBrightness: 9,
  mapBaseBrightness: 0.09,
  baseColor: [0.38, 0.56, 1],
  mapColor: [0.6, 0.75, 1],
  glowColor: [0.2, 0.36, 1],
  markerColor: [1, 0.8, 0.25],
}
const mix = (from: number, to: number, t: number) => from + (to - from) * t
const mixRgb = (from: Rgb, to: Rgb, t: number): Rgb => [
  mix(from[0], to[0], t),
  mix(from[1], to[1], t),
  mix(from[2], to[2], t),
]
/** The globe's look for a share of night, crossing through twilight. */
const lookAt = (night: number): Look => ({
  dark: mix(dayLook.dark, nightLook.dark, night),
  diffuse: mix(dayLook.diffuse, nightLook.diffuse, night),
  shading: mix(dayLook.shading, nightLook.shading, night),
  mapBrightness: mix(dayLook.mapBrightness, nightLook.mapBrightness, night),
  mapBaseBrightness: mix(dayLook.mapBaseBrightness, nightLook.mapBaseBrightness, night),
  baseColor: mixRgb(dayLook.baseColor, nightLook.baseColor, night),
  mapColor: mixRgb(dayLook.mapColor, nightLook.mapColor, night),
  glowColor: mixRgb(dayLook.glowColor, nightLook.glowColor, night),
  markerColor: mixRgb(dayLook.markerColor, nightLook.markerColor, night),
})

/**
 * A cobe globe in `host`. cobe wraps its canvas in a div of its own and never unwraps it, so
 * React must not own the canvas: it is made here and taken away, with its WebGL context (a page
 * keeps only 16), by `remove`.
 */
function mountGlobe(host: HTMLElement, size: number, options: Partial<COBEOptions>) {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = `display:block;width:${size}px;height:${size}px`
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  const globe = createGlobe(canvas, {
    // CSS pixels: cobe multiplies by the pixel ratio itself.
    width: size,
    height: size,
    devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    phi: home.phi,
    theta: home.theta,
    mapSamples: 16_000,
    ...dayLook,
    ...options,
  })
  return {
    globe,
    remove() {
      globe.destroy()
      const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
      context?.getExtension('WEBGL_lose_context')?.loseContext()
      host.replaceChildren()
    },
  }
}

// The minute now, for Jakarta's clock and its sun.
const minuteNow = () => Math.floor(Date.now() / 60_000)
const subscribeMinute = (change: () => void) => {
  const timer = setInterval(change, 10_000)
  return () => clearInterval(timer)
}

/** The sphere's share of the big globe's canvas: cobe draws it 0.8 across, glow around it. */
const bigSphere = 0.8
/** How far the big globe turns in as it grows, in radians. */
const turnIn = 1.1

type Place = { left: number; top: number; size: number; dx: number; dy: number; from: number }

/** Where the big globe lands: under the line, or over it where the screen has no room below. */
function placeFor(inline: DOMRect): Place {
  const size = Math.min(420, innerWidth - 16)
  const sphere = size * bigSphere
  const margin = (size - sphere) / 2
  const centreX = inline.left + inline.width / 2
  const left = Math.min(Math.max(8, centreX - size / 2), innerWidth - size - 8)
  const below = inline.bottom + 12 - margin
  const above = inline.top - 12 - sphere - margin
  const top = below + size - margin > innerHeight && above + margin > 0 ? above : below
  return {
    left: left + scrollX,
    top: top + scrollY,
    size,
    dx: centreX - (left + size / 2),
    dy: inline.top + inline.height / 2 - (top + size / 2),
    from: inline.width / sphere,
  }
}

/** How far an arrow key turns the big globe, in radians about its two axes. */
const arrowStep = 0.3
const arrowTurns = new Map<string, [number, number]>([
  ['ArrowLeft', [arrowStep, 0]],
  ['ArrowRight', [-arrowStep, 0]],
  ['ArrowUp', [0, arrowStep]],
  ['ArrowDown', [0, -arrowStep]],
])

function BigGlobe({
  open,
  inline,
  startPhi,
  night,
  time,
  onClose,
  onClosed,
}: {
  open: boolean
  inline: HTMLElement
  startPhi: number
  night: number
  time: string
  onClose: () => void
  onClosed: () => void
}) {
  const reduce = useReducedMotion()
  const [place] = useState(() => placeFor(inline.getBoundingClientRect()))
  const panel = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLButtonElement>(null)
  const globe = useRef<Globe | null>(null)
  // How far it has grown (0 in the line, 1 landed), and how far a hand has turned it from Jakarta.
  const grown = useRef(0)
  const turn = useRef({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const moved = useRef(false)
  const motions = useRef<{ stop: () => void }[]>([])

  const paint = () => {
    const box = panel.current
    if (!box) return
    const t = grown.current
    const rest = 1 - t
    const scale = reduce ? 1 : place.from + (1 - place.from) * t
    box.style.transform = reduce
      ? ''
      : `translate(${place.dx * rest}px, ${place.dy * rest}px) scale(${scale})`
    box.style.setProperty('--grown', t.toFixed(3))
    if (reduce) box.style.opacity = t.toFixed(3)
    // The globe in the line shows until this one covers it, and again once it is back.
    inline.style.visibility = t > 0.03 ? 'hidden' : ''
    const tilt = Math.max(-1.2, Math.min(1.2, home.theta + turn.current.y + 0.3 * rest))
    globe.current?.update({
      phi: home.phi + turn.current.x + (startPhi - home.phi - turnIn) * rest,
      theta: tilt,
    })
    // Jakarta's label shows while the city faces the reader.
    const facing = Math.cos(turn.current.x) * Math.cos(turn.current.y) > 0.25
    box.style.setProperty('--facing', facing ? '1' : '0')
  }

  useEffect(() => {
    const element = host.current
    if (!element) return
    const mounted = mountGlobe(element, place.size, {
      ...lookAt(night),
      phi: startPhi - turnIn,
      theta: home.theta + 0.3,
      mapSamples: 22_000,
      markerElevation: 0,
      markers: [{ location: jakarta, size: 0.045, id: 'imo-jakarta' }],
    })
    globe.current = mounted.globe
    paint()
    surface.current?.focus({ preventScroll: true })
    return () => {
      globe.current = null
      mounted.remove()
      inline.style.visibility = ''
    }
    // Made once, where the press found the line; the look follows in the next effect.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  useEffect(() => {
    globe.current?.update(lookAt(night))
  }, [night])

  // One spring grows it out of the line and turns it to Jakarta; closing runs it back, quicker,
  // from wherever it is, and a hand's turn eases home with it.
  useEffect(() => {
    for (const motion of motions.current) motion.stop()
    const config = reduce
      ? { duration: 0.18, ease: 'linear' as const }
      : toMotion(open ? swiftui.smooth : spring(0.38))
    const grow = animate(grown.current, open ? 1 : 0, {
      ...config,
      onUpdate: (value) => {
        grown.current = value
        paint()
      },
      onComplete: () => {
        if (!open) onClosed()
      },
    })
    motions.current = [grow]
    if (!open) {
      const from = { ...turn.current }
      motions.current.push(
        animate(1, 0, {
          ...config,
          onUpdate: (value) => {
            turn.current = { x: from.x * value, y: from.y * value }
          },
        }),
      )
    }
    return () => {
      for (const motion of motions.current) motion.stop()
    }
    // Runs as it opens and as it closes.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const onDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      if (panel.current?.contains(event.target) || inline.parentElement?.contains(event.target))
        return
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

  const radius = (place.size * bigSphere) / 2
  /** Turns the globe by hand: 1 to 1 under the pointer, the tilt kept short of the poles. */
  const turnBy = (dx: number, dy: number) => {
    turn.current = {
      x: turn.current.x + dx,
      y: Math.max(-1, Math.min(1, turn.current.y + dy)),
    }
    paint()
  }
  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!open) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, moved: false }
    moved.current = false
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const held = drag.current
    if (!held) return
    const dx = event.clientX - held.x
    const dy = event.clientY - held.y
    if (!held.moved && Math.hypot(dx, dy) < 4) return
    held.moved = true
    moved.current = true
    held.x = event.clientX
    held.y = event.clientY
    turnBy(dx / radius, dy / radius)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const nudge = arrowTurns.get(event.key)
    if (!nudge || !open) return
    event.preventDefault()
    const from = { ...turn.current }
    for (const motion of motions.current.slice(1)) motion.stop()
    motions.current = [
      ...motions.current.slice(0, 1),
      animate(0, 1, {
        ...(reduce ? { duration: 0 } : toMotion(swiftui.snappy)),
        onUpdate: (value) => {
          turn.current = {
            x: from.x + nudge[0] * value,
            y: Math.max(-1, Math.min(1, from.y + nudge[1] * value)),
          }
          paint()
        },
      }),
    ]
  }

  return createPortal(
    <div
      ref={panel}
      className="objects-globe-panel pointer-events-none absolute z-50"
      style={{ left: place.left, top: place.top, width: place.size, height: place.size }}
    >
      {/* The wall's colour behind the sphere, so the text under it doesn't read through. */}
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 block -translate-1/2 rounded-full bg-surface-1"
        style={{ width: radius * 2 - 2, height: radius * 2 - 2 }}
      />
      <div ref={host} aria-hidden="true" className="objects-globe-big absolute inset-0" />
      <button
        ref={surface}
        type="button"
        aria-label={`Jakarta, Indonesia, on the globe. ${time} there now. Arrow keys turn it, press to close.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
        onClick={() => {
          // A press closes it; letting go of a turn doesn't.
          if (moved.current) moved.current = false
          else onClose()
        }}
        onKeyDown={onKeyDown}
        className={cn(
          'absolute top-1/2 left-1/2 block -translate-1/2 cursor-grab touch-none rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring active:cursor-grabbing',
          open ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        style={{ width: radius * 2, height: radius * 2 }}
      />
      <span aria-hidden="true" className="objects-globe-pulse" />
      <span aria-hidden="true" className={cn(floatingPill, 'objects-globe-label tabular-nums')}>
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
  const globe = useRef<Globe | null>(null)
  const phi = useRef(home.phi)
  const swayed = useRef(0)
  // Its WebGL context lives only while the line is near the screen.
  const near = useInView(button, { margin: '240px' })
  const live = useLive(button)
  const [state, setState] = useState<'closed' | 'open' | 'closing'>('closed')
  const stateNow = useRef(state)
  const go = (next: typeof state) => {
    stateNow.current = next
    setState(next)
  }
  const [hovered, setHovered] = useState(false)
  // What the big globe grows out of: the globe in the line and the way it faced when pressed.
  const [launch, setLaunch] = useState<{ inline: HTMLElement; phi: number } | null>(null)

  const minute = useSyncExternalStore(subscribeMinute, minuteNow, () => null)
  const now = minute === null ? null : new Date(minute * 60_000)
  const real = now ? nightOverJakarta(now) : 0
  // The preview shows the other half of the day.
  const night = preview ? (real > 0.5 ? 0 : 1) : real
  const time = now ? jakartaTime(now).label : '12:00'

  useEffect(() => {
    const element = host.current
    if (!element || !near) return
    const mounted = mountGlobe(element, element.clientWidth, {
      phi: phi.current,
      // Drawn four times too large and scaled down: at one to one the land's dots are under a
      // pixel and vanish, where averaged they read as land.
      devicePixelRatio: 4,
      mapSamples: 30_000,
      // The sphere is 0.8 of cobe's canvas: fill it.
      scale: 1.22,
      markerElevation: 0,
      markers: [{ location: jakarta, size: 0.3 }],
    })
    globe.current = mounted.globe
    return () => {
      globe.current = null
      mounted.remove()
    }
  }, [near])

  useEffect(() => {
    globe.current?.update(lookAt(night))
  }, [night, near])

  // It sways 0.3 rad either side of Jakarta every 14 s, so the city never leaves its face.
  useEffect(() => {
    if (!live || state !== 'closed') return
    let frame = 0
    const start = performance.now() - swayed.current
    const tick = (at: number) => {
      swayed.current = at - start
      phi.current = home.phi + Math.sin((swayed.current / 14_000) * Math.PI * 2) * 0.3
      globe.current?.update({ phi: phi.current })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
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
        aria-label={`Jakarta on the globe, ${time} there now. Press to see where it is.`}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && canHover) setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => setHovered(event.currentTarget.matches(':focus-visible'))}
        onBlur={() => setHovered(false)}
        onClick={() => {
          setHovered(false)
          if (state === 'open') return close()
          if (!host.current) return
          play('open')
          setLaunch({ inline: host.current, phi: phi.current })
          go('open')
        }}
        animate={{ scale: hovered && state === 'closed' ? 1.16 : 1 }}
        transition={toMotion(swiftui.snappy)}
        className="relative -my-2 ml-[0.12em] inline-block size-[1.4em] cursor-pointer touch-manipulation rounded-full p-0 align-[-0.3em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span
          ref={host}
          aria-hidden="true"
          className={cn('objects-globe-ball block size-full rounded-full', night > 0.5 && 'night')}
        />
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
              {time} · {night > 0.5 ? 'night' : 'day'} in Jakarta
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      {state !== 'closed' && launch && (
        <BigGlobe
          open={state === 'open'}
          inline={launch.inline}
          startPhi={launch.phi}
          night={night}
          time={time}
          onClose={close}
          onClosed={() => {
            // Focus goes back to the globe in the line, unless it has moved on elsewhere.
            const focused = document.activeElement
            const lost = !focused || focused === document.body || !focused.isConnected
            const inPanel = focused?.closest('.objects-globe-panel')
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
