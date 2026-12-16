import { animate, useMotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'

import { aboutCopy, labAsset, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import {
  earthFrame,
  earthOpacity,
  earthPlace,
  earthStack,
  earthViews,
  earthZoomOf,
} from './earth-data'
import type { EarthRect } from './earth-data'
import { ChoiceChips, useCalm, useCanHover } from './shared'

import './earth-zoom.css'

// A textured-earth view of Jakarta's bay before the word: no frame, its edge fading out under
// the words either side and the lines above and below, as DocDraft's Texas mark does. Hovering,
// focusing or tapping the view or the word zooms it out, in one continuous move, to the whole
// of Indonesia, Jakarta still marked where it was; the slot in the line never changes.

/** The picture at rest, in em, a little wider than Jakarta's own view, the city below its middle. */
const REST = { width: 5.6, height: 3, zoom: 0.094, at: { x: 0.5, y: 0.58 } }
/** How wide Indonesia's map opens, in em, where the screen has the room. */
const OPEN_WIDTH = 15
const indonesia = earthViews.indonesia
const OPEN_ASPECT = indonesia.width / indonesia.height

const mix = (from: number, to: number, t: number) => from + (to - from) * t
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

/** Where the open map lands: its size in em, and how far Jakarta moves across to stay on it. */
type Landing = { width: number; height: number; shift: number }

function landingFor(slot: HTMLElement): Landing {
  const em = Number.parseFloat(getComputedStyle(slot).fontSize)
  const box = slot.getBoundingClientRect()
  const room = document.documentElement.clientWidth - 16
  const width = Math.min(OPEN_WIDTH, room / em)
  const centre = box.left + box.width / 2
  // Jakarta stays under the slot unless the map would leave the screen.
  const left = centre - indonesia.jakarta.x * width * em
  const kept = clamp(left, 8, 8 + room - width * em)
  return { width, height: width / OPEN_ASPECT, shift: (kept - left) / em }
}

/** Puts each view's image where a frame of the world shows it, the closer ones fading out. */
function paintStack(host: HTMLElement, frame: EarthRect) {
  const images = host.querySelectorAll('img')
  for (const [index, view] of earthStack.entries()) {
    const image = images[index]
    if (!image) continue
    const place = earthPlace(view, frame)
    const opacity = earthOpacity(view, frame)
    image.style.left = `${(place.left * 100).toFixed(3)}%`
    image.style.top = `${(place.top * 100).toFixed(3)}%`
    image.style.width = `${(place.width * 100).toFixed(3)}%`
    image.style.height = `${(place.height * 100).toFixed(3)}%`
    image.style.opacity = opacity.toFixed(3)
    image.style.visibility = opacity === 0 ? 'hidden' : ''
  }
}

function Stack({ night }: { night: boolean }) {
  return earthStack.map((view) => (
    <img
      key={view.id}
      src={labAsset(`map/${night ? view.night : view.day}`)}
      alt=""
      draggable={false}
      decoding="async"
    />
  ))
}

const restFrame = earthFrame(REST.zoom, REST.width / REST.height, REST.at)
const restStyle: CSSProperties & Record<'--earthz-w0' | '--earthz-h0', number> = {
  '--earthz-w0': REST.width,
  '--earthz-h0': REST.height,
}
const pinAt = (at: { x: number; y: number }): CSSProperties => ({
  left: `${at.x * 100}%`,
  top: `${at.y * 100}%`,
})

/** `night` shows the same ground by night, its cities lit, instead of the daylight imagery. */
export function EarthZoom({ night = false }: { night?: boolean }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const [out, setOut] = useState(false)
  const root = useRef<HTMLButtonElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const under = useRef<HTMLSpanElement>(null)
  const scrim = useRef<HTMLSpanElement>(null)
  const over = useRef<HTMLSpanElement>(null)
  const pin = useRef<HTMLSpanElement>(null)
  const running = useAmbient(root)
  const landing = useRef<Landing | null>(null)
  const pressing = useRef(false)
  // How far out it has zoomed: 0 the bay, 1 Indonesia.
  const zoomed = useMotionValue(0)

  /** Draws the growing copy `t` of the way out. `shown` is how far its fades have gone. */
  const paint = (t: number, shown = t) => {
    const map = over.current
    const cover = scrim.current
    const button = root.current
    if (!map || !cover || !button || !slot.current) return
    landing.current ??= landingFor(slot.current)
    const to = landing.current
    const e = clamp(t)
    // The box grows by ratio with the map, so the city's size on screen changes evenly.
    const width = REST.width * (to.width / REST.width) ** e
    const height = REST.height * (to.height / REST.height) ** e
    const at = {
      x: mix(REST.at.x, indonesia.jakarta.x, e),
      y: mix(REST.at.y, indonesia.jakarta.y, e),
    }
    // Jakarta keeps its place on screen while the box grows around it.
    const x = (0.5 - at.x) * width + (REST.at.x - 0.5) * REST.width + to.shift * e
    const y = (0.5 - at.y) * height + (REST.at.y - 0.5) * REST.height
    for (const element of [map, cover]) {
      element.style.setProperty('--w', width.toFixed(4))
      element.style.setProperty('--h', height.toFixed(4))
      element.style.setProperty('--x', x.toFixed(4))
      element.style.setProperty('--y', y.toFixed(4))
      element.style.setProperty('--t', e.toFixed(4))
    }
    // The copy fades in over the first eighth of the way, the page's colour under it a little
    // after, and the word turns white once the map has reached it.
    button.style.setProperty('--o', clamp(shown * 8).toFixed(3))
    button.style.setProperty('--s', clamp(shown * 5 - 0.25).toFixed(3))
    button.style.setProperty('--l', clamp((shown - 0.3) * 5).toFixed(3))
    paintStack(map, earthFrame(mix(REST.zoom, earthZoomOf(indonesia), e), width / height, at))
    if (pin.current) Object.assign(pin.current.style, pinAt(at))
  }

  // The picture at rest is painted once.
  useLayoutEffect(() => {
    if (under.current) paintStack(under.current, restFrame)
    paint(calm ? 1 : zoomed.get(), zoomed.get())
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [calm])

  // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  useEffect(() => zoomed.on('change', (t) => paint(t)), [zoomed])

  useEffect(() => {
    if (out && slot.current) landing.current = landingFor(slot.current)
    if (calm) {
      // Nothing zooms: the wide map is laid out whole and fades in and out (the CSS's transition).
      zoomed.jump(out ? 1 : 0)
      paint(1, out ? 1 : 0)
      return
    }
    // One spring there and back; a hover that turns round mid-way carries its speed.
    const run = animate(zoomed, out ? 1 : 0, toMotion(swiftui.smooth))
    return () => run.stop()
    // oxlint-disable-next-line react/exhaustive-deps -- paints from refs
  }, [out, calm, zoomed])

  // Open, a press elsewhere, Escape or a resize puts it back.
  useEffect(() => {
    if (!out) return
    const close = () => setOut(false)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    const onDown = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return
      close()
    }
    addEventListener('keydown', onKey)
    addEventListener('pointerdown', onDown)
    addEventListener('resize', close)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('pointerdown', onDown)
      removeEventListener('resize', close)
    }
  }, [out])

  return (
    <button
      ref={root}
      type="button"
      aria-label="Jakarta, from above: zoom out to Indonesia"
      aria-pressed={out}
      data-ambient={ambientAttr(running)}
      data-night={night || undefined}
      className="earthz cursor-default rounded-md whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setOut(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && canHover && setOut(false)}
      onPointerDown={() => {
        pressing.current = true
      }}
      onPointerCancel={() => {
        pressing.current = false
      }}
      // Focus by keyboard opens it. A press focuses it too, and its click decides instead.
      onFocus={(event) =>
        !pressing.current && event.currentTarget.matches(':focus-visible') && setOut(true)
      }
      onBlur={() => {
        pressing.current = false
        setOut(false)
      }}
      onClick={(event) => {
        pressing.current = false
        // A mouse is already hovering it; a tap or a key toggles.
        if (event.detail > 0 && canHover) return
        setOut((was) => !was)
      }}
    >
      <span ref={slot} aria-hidden="true" className="earthz-slot" style={restStyle}>
        <span ref={under} className="earthz-under">
          <Stack night={night} />
          <span className="earthz-pin" style={pinAt(REST.at)} />
        </span>
        <span ref={scrim} className="earthz-scrim" />
        <span ref={over} className="earthz-over">
          <Stack night={night} />
          <span ref={pin} className="earthz-pin" style={pinAt(REST.at)} />
        </span>
      </span>
      <span className="earthz-word">Jakarta</span>
    </button>
  )
}

const [before, after] = aboutCopy.intro.split('Jakarta')

const imagery = ['daylight', 'night lights'] as const

export function EarthZoomDemo() {
  const [shown, setShown] = useState<(typeof imagery)[number]>('daylight')
  return (
    <div>
      {/* The paragraph is its own stacking context, so the picture sits above the page and
          under the paragraph's own text. */}
      <Lead className="isolate">
        {before}
        <EarthZoom night={shown === 'night lights'} />
        {after}
      </Lead>
      <ChoiceChips label="imagery" options={imagery} value={shown} onChange={setShown} />
    </div>
  )
}
