import { play } from 'cuelume'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useFrames } from '#/components/about/shared/on-screen'
import { useSceneDark } from '#/components/about/shared/scene-dark'
import { jakartaClock, jakartaPlace, nightInJakarta } from '#/lib/about/jakarta'
import { cssSpring, cssTransition } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import type { Earth, EarthPose, createEarth } from './earth-globe'
import { FloatingLabel, floatingPill } from './floating-label'
import type { GlobeWindow } from './globe-window'
import { useIdleAfter, useNear } from './idle'

// A small Earth before “Jakarta”, drawn as Apple Maps draws its globe, the city marked and facing
// the reader, swaying a little by itself. A press lifts it out of the line into a round window and
// dives in (globe-window.tsx). At rest, until its renderer has loaded on the first idle moment
// after its word has come into focus, and wherever WebGL 2 isn't there, it is the sea alone, the
// same size, so nothing moves as the planet appears.

const loadEarth = () => import('./earth-globe')
const loadWindow = () => import('./globe-window')

// The minute now, for Jakarta's clock: null on the server and while hydrating.
const minuteNow = () => Math.floor(Date.now() / 60_000)
const subscribeMinute = (change: () => void) => {
  const timer = setInterval(change, 10_000)
  return () => clearInterval(timer)
}

/** How far the globe in the line sways either side of Jakarta, in degrees, and how often. */
const sway = { reach: 16, every: 14 }
/**
 * How far its rim moves, in device pixels, before the sway draws it again: at most 1.6 px a second,
 * which every frame drew in steps of a few hundredths of a pixel.
 */
const SWAY_STEP = 0.25
/** Jakarta's dot's radius in the line, in CSS pixels. */
const pin = 1.1

// Hovering lifts the globe a little, and its time floats in over it, on SwiftUI's `.snappy`.
const snappy = cssSpring(swiftui.snappy)
const lift = cssTransition('scale', snappy)
const labelMotion = ['opacity', 'translate', 'scale', 'filter']
  .map((property) => cssTransition(property, snappy))
  .join(', ')

type State = 'closed' | 'open' | 'closing'

/** Jakarta's time now and whether it is night there: noon on the server and while hydrating. */
function useJakartaTime() {
  const minute = useSyncExternalStore(subscribeMinute, minuteNow, () => null)
  if (minute === null) return { time: '12:00', night: false }
  const now = new Date(minute * 60_000)
  return { time: jakartaClock(now), night: nightInJakarta(now) }
}

/** The globe's renderer, loaded at the first idle moment after `idle` turns true. */
function useRenderer(idle: boolean) {
  const [renderer, setRenderer] = useState<{ createEarth: typeof createEarth } | null>(null)
  useEffect(() => {
    if (!idle) return
    let live = true
    loadEarth()
      .then((module) => live && setRenderer(module))
      .catch(() => {
        // A chunk that won't load leaves the sea.
      })
    // The window's code is small: it comes along, so a tap on a touch screen opens at once.
    void loadWindow()
    return () => {
      live = false
    }
  }, [idle])
  return renderer
}

/**
 * The planet in the line, drawn into `host`: its renderer loads at the first idle moment after
 * the word has come into focus, and its WebGL context lives only while the line is near the
 * screen. It sways unless `still`. `drawn` once it has drawn, `flat` where WebGL 2 isn't there;
 * `turned` is how far it has swayed.
 */
function useLineEarth(
  button: RefObject<HTMLButtonElement | null>,
  host: RefObject<HTMLSpanElement | null>,
  theme: EarthPose['theme'],
  still: boolean,
) {
  const themeNow = useRef(theme)
  const earth = useRef<Earth | null>(null)
  const turned = useRef(0)
  const swayed = useRef(0)
  // The turn and radius it was last drawn at.
  const painted = useRef({ turn: 0, radius: 0 })
  const renderer = useRenderer(useIdleAfter(useInFocus(button)))
  const near = useNear(button, '480px')
  const [drawn, setDrawn] = useState(false)
  // Where WebGL 2 isn't there the globe stays the sea, and doesn't press.
  const [flat, setFlat] = useState(false)

  const paint = () => {
    const element = host.current
    if (!element) return
    const radius = element.clientWidth / 2
    painted.current = { turn: turned.current, radius }
    earth.current?.draw({
      lon: jakartaPlace.lon + turned.current,
      lat: jakartaPlace.lat,
      radius,
      window: radius,
      pin,
      theme: themeNow.current,
    })
  }

  useEffect(() => {
    const element = host.current
    if (!element || !renderer || !near) return
    const made = renderer.createEarth(element, {
      size: element.clientWidth,
      // Drawn at three times its size at least: the planet is a few dozen pixels across.
      ratio: Math.max(3, window.devicePixelRatio || 1),
      closer: false,
      onChange: paint,
    })
    if (!made) {
      setFlat(true)
      return
    }
    earth.current = made
    let live = true
    void made.ready.then((ok) => {
      if (!live || !ok) return
      paint()
      setDrawn(true)
    })
    return () => {
      live = false
      earth.current = null
      made.destroy()
      setDrawn(false)
    }
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [renderer, near])

  useEffect(() => {
    themeNow.current = theme
    paint()
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [theme])

  // It sways either side of Jakarta, slowly, so the city never leaves its face; only on screen,
  // in a showing tab, and not under reduced motion, where it faces Jakarta.
  useFrames(
    button,
    (dt) => {
      swayed.current += dt
      turned.current = Math.sin((swayed.current / sway.every) * Math.PI * 2) * sway.reach
      const { turn, radius } = painted.current
      const moved = ((Math.abs(turned.current - turn) * Math.PI) / 180) * radius
      if (moved * window.devicePixelRatio >= SWAY_STEP) paint()
    },
    drawn && !still,
  )
  return { drawn, flat, turned }
}

export function JakartaGlobe() {
  const calm = useCalm()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const host = useRef<HTMLSpanElement>(null)
  const theme: EarthPose['theme'] = useSceneDark(button) ? 'dark' : 'light'

  const [state, setState] = useState<State>('closed')
  const stateNow = useRef(state)
  const go = (next: State) => {
    stateNow.current = next
    setState(next)
  }
  const { drawn, flat, turned } = useLineEarth(button, host, theme, calm || state !== 'closed')
  const [hovered, setHovered] = useState(false)
  // The window, once loaded, and what it grows out of: the globe and how far it had swayed.
  const [Window, setWindow] = useState<typeof GlobeWindow | null>(null)
  const [launch, setLaunch] = useState<{ inline: HTMLElement; lon: number } | null>(null)
  const { time, night } = useJakartaTime()
  const lifted = hovered && state === 'closed'

  /** Starts loading the dive, so a press finds it ready. */
  const warm = () => {
    void loadEarth().then((module) => module.warmEarth())
    void loadWindow()
  }

  const close = (sound: boolean) => {
    if (stateNow.current !== 'open') return
    if (sound) play('close')
    go('closing')
  }

  const press = () => {
    setHovered(false)
    if (stateNow.current === 'open') return close(false)
    // A press while it is still flying home turns it round from where it is.
    if (stateNow.current === 'closing') return go('open')
    const inline = button.current
    if (!inline) return
    const lon = turned.current
    void loadWindow().then((module) => {
      if (stateNow.current !== 'closed') return
      setWindow(() => module.GlobeWindow)
      setLaunch({ inline, lon })
      go('open')
    })
  }

  const open = state === 'open'
  return (
    <>
      <button
        ref={button}
        type="button"
        disabled={flat}
        aria-expanded={open}
        aria-label={`A globe, ${time} in Jakarta now. Press to fly in to it.`}
        data-cuelume-open={flat || open ? undefined : ''}
        data-cuelume-close={open ? '' : undefined}
        onPointerEnter={(event) => {
          warm()
          if (event.pointerType === 'mouse' && canHover) setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(event) => {
          warm()
          setHovered(event.currentTarget.matches(':focus-visible'))
        }}
        onBlur={() => setHovered(false)}
        onClick={press}
        style={{ transition: calm ? undefined : lift }}
        className={cn(
          'jakarta-globe relative -my-2 mr-[0.16em] inline-block size-[1.3em] cursor-pointer touch-manipulation rounded-full p-0 align-[-0.26em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-default',
          lifted && 'scale-116',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'jakarta-globe-still absolute inset-0 rounded-full transition-opacity duration-200',
            drawn && 'opacity-0',
          )}
        />
        <span ref={host} aria-hidden="true" className="relative block size-full" />
      </button>
      <GlobeTime anchor={button} open={lifted} calm={calm} time={time} night={night} />
      {Window && launch && state !== 'closed' && (
        <Window
          open={open}
          inline={launch.inline}
          startLon={launch.lon}
          theme={theme}
          time={time}
          onClose={() => close(true)}
          onClosed={() => {
            // Focus goes back to the globe in the line, unless it has moved on elsewhere.
            const focused = document.activeElement
            const lost = !focused || focused === document.body || !focused.isConnected
            const inWindow = focused?.closest('.jakarta-globe-panel')
            go('closed')
            if (lost || inWindow) button.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </>
  )
}

/** Jakarta's time, floating in over the globe while it is lifted. */
function GlobeTime({
  anchor,
  open,
  calm,
  time,
  night,
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  calm: boolean
  time: string
  night: boolean
}) {
  return (
    <FloatingLabel
      anchor={anchor}
      open={open}
      gap={6}
      className={cn(
        floatingPill,
        'tabular-nums starting:translate-y-1 starting:scale-92 starting:opacity-0 starting:blur-[3px]',
      )}
      closed="translate-y-0.5 scale-96 opacity-0 blur-[2px]"
      style={{ transition: calm ? 'none' : labelMotion }}
    >
      {time} · {night ? 'night' : 'day'} in Jakarta
    </FloatingLabel>
  )
}
