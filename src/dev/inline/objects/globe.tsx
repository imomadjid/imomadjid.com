import Scritto from '@scritto/react'
import { play } from 'cuelume'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset } from '../kit'
import { isJakartaDay, useAfter, useIsDark, useJakartaTime, floatingPill } from './shared'

// A small globe with Jakarta facing the viewer, its land from Natural Earth and its terminator
// where the sun really is now.

const jakarta = { lat: -6.2088, lon: 106.8456 }
// ne-indonesia.svg is an equirectangular clip of 94.5..141.5 E, 11.5 S..6.5 N in a 480 x 184 box.
const bounds = { west: 94.5, east: 141.5, south: -11.5, north: 6.5 }
const maskWidth = 960
const maskHeight = 368

let landMask: Promise<Uint8ClampedArray | null> | undefined
/** The archipelago's land as an alpha mask, drawn once from the SVG (its Jakarta dot taken out). */
function loadLandMask() {
  landMask ??= (async () => {
    try {
      const text = await (await fetch(labAsset('map/ne-indonesia.svg'))).text()
      const svg = text.replace(/<circle[^>]*\/>/g, '')
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = new OffscreenCanvas(maskWidth, maskHeight)
      const context = canvas.getContext('2d')
      if (!context) return null
      context.drawImage(image, 0, 0, maskWidth, maskHeight)
      URL.revokeObjectURL(url)
      return context.getImageData(0, 0, maskWidth, maskHeight).data
    } catch {
      return null
    }
  })()
  return landMask
}

/** The point on Earth with the sun overhead now: declination and longitude in degrees. */
function subsolar(now: Date) {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((now.getTime() - start) / 86_400_000)
  const declination = 23.44 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365)
  const hours = now.getUTCHours() + now.getUTCMinutes() / 60
  return { lat: declination, lon: (12 - hours) * 15 }
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** How far `degrees` is from the nearest multiple of 30. */
const offGrid = (degrees: number) => {
  const rest = ((degrees % 30) + 30) % 30
  return Math.min(rest, 30 - rest)
}

type Palette = { land: number[]; ocean: number[] }
const lightPalette: Palette = { land: [168, 168, 168], ocean: [246, 246, 246] }
const darkPalette: Palette = { land: [128, 128, 128], ocean: [52, 52, 52] }

/** Whether it's dark at a point on Earth now. */
function isNightAt(lat: number, lon: number, sun: { lat: number; lon: number }) {
  const cosine =
    Math.sin(toRadians(lat)) * Math.sin(toRadians(sun.lat)) +
    Math.cos(toRadians(lat)) * Math.cos(toRadians(sun.lat)) * Math.cos(toRadians(lon - sun.lon))
  return cosine < 0
}

/** Draws the globe, centred on `centreLon`, into `canvas` (a square of `size` device pixels). */
function drawGlobe(
  canvas: HTMLCanvasElement,
  mask: Uint8ClampedArray | null,
  centreLon: number,
  palette: Palette,
  now: Date,
) {
  const size = canvas.width
  const context = canvas.getContext('2d')
  if (!context) return
  const image = context.createImageData(size, size)
  const pixels = image.data
  const sun = subsolar(now)
  const sinSunLat = Math.sin(toRadians(sun.lat))
  const cosSunLat = Math.cos(toRadians(sun.lat))
  // Java faces the viewer: tilt to Jakarta's latitude.
  const phi0 = toRadians(jakarta.lat)
  const sinPhi0 = Math.sin(phi0)
  const cosPhi0 = Math.cos(phi0)
  const radius = size / 2
  // Light from the upper left, toward the viewer.
  const light = [-0.45, 0.55, 0.7]
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5 - radius) / radius
      const y = (radius - py - 0.5) / radius
      const rho = Math.hypot(x, y)
      // Antialias the rim over a device pixel.
      const edge = Math.min(1, Math.max(0, (1 - rho) * radius + 0.5))
      if (edge <= 0) continue
      const z = Math.sqrt(Math.max(0, 1 - rho * rho))
      const c = Math.asin(Math.min(1, rho))
      const sinC = Math.sin(c)
      const cosC = Math.cos(c)
      const lat = rho === 0 ? phi0 : Math.asin(cosC * sinPhi0 + (y * sinC * cosPhi0) / rho)
      const lon =
        toRadians(centreLon) + Math.atan2(x * sinC, rho * cosC * cosPhi0 - y * sinC * sinPhi0)
      const latDeg = (lat * 180) / Math.PI
      let lonDeg = (((lon * 180) / Math.PI + 540) % 360) - 180
      if (lonDeg < -180) lonDeg += 360
      let land = 0
      if (
        mask &&
        lonDeg >= bounds.west &&
        lonDeg <= bounds.east &&
        latDeg >= bounds.south &&
        latDeg <= bounds.north
      ) {
        const mx = Math.floor(((lonDeg - bounds.west) / (bounds.east - bounds.west)) * maskWidth)
        const my = Math.floor(
          ((bounds.north - latDeg) / (bounds.north - bounds.south)) * maskHeight,
        )
        land =
          (mask[(Math.min(maskHeight - 1, my) * maskWidth + Math.min(maskWidth - 1, mx)) * 4 + 3] ??
            0) / 255
      }
      // A faint graticule every 30°, so the globe reads as one and its turn shows.
      const pxPerDegree = (radius * Math.PI) / 180
      const lonPx = offGrid(lonDeg) * pxPerDegree * Math.cos(lat)
      const latPx = offGrid(latDeg) * pxPerDegree
      const line = smoothstep(0.9, 0, Math.min(lonPx, latPx)) * 0.14
      land = Math.max(land, line)
      let r = palette.ocean[0] + (palette.land[0] - palette.ocean[0]) * land
      let g = palette.ocean[1] + (palette.land[1] - palette.ocean[1]) * land
      let b = palette.ocean[2] + (palette.land[2] - palette.ocean[2]) * land
      // A sphere's shading: lit up left, darker toward the rim.
      const lambert = Math.max(0, x * light[0] + y * light[1] + z * light[2])
      const shade = 0.78 + 0.32 * lambert
      r *= shade
      g *= shade
      b *= shade
      // The real terminator, with a soft 4° twilight band.
      const cosine =
        Math.sin(lat) * sinSunLat + Math.cos(lat) * cosSunLat * Math.cos(lon - toRadians(sun.lon))
      const night = smoothstep(0.035, -0.035, cosine) * 0.55
      r = r * (1 - night) + 15 * night
      g = g * (1 - night) + 20 * night
      b = b * (1 - night) + 40 * night
      const index = (py * size + px) * 4
      pixels[index] = r
      pixels[index + 1] = g
      pixels[index + 2] = b
      pixels[index + 3] = 255 * edge
    }
  }
  context.putImageData(image, 0, 0)

  // Where Jakarta lands on the disc, if it's on the near side.
  const lambda = toRadians(jakarta.lon - centreLon)
  const phi = toRadians(jakarta.lat)
  const cosVisible = sinPhi0 * Math.sin(phi) + cosPhi0 * Math.cos(phi) * Math.cos(lambda)
  if (cosVisible <= 0) return
  const dx = Math.cos(phi) * Math.sin(lambda)
  const dy = cosPhi0 * Math.sin(phi) - sinPhi0 * Math.cos(phi) * Math.cos(lambda)
  const cx = radius + dx * radius
  const cy = radius - dy * radius
  const unit = size / 18
  if (isNightAt(jakarta.lat, jakarta.lon, sun)) {
    // City lights: a few warm specks around it.
    context.fillStyle = 'oklch(0.85 0.1 80)'
    for (const [ox, oy] of [
      [-2.2, -1.1],
      [1.8, 0.9],
      [2.9, -0.6],
    ])
      context.fillRect(cx + ox * unit, cy + oy * unit, unit * 0.9, unit * 0.9)
  }
  context.fillStyle = 'oklch(0.63 0.2 25)'
  context.beginPath()
  context.arc(cx, cy, unit, 0, Math.PI * 2)
  context.fill()
}

const home = jakarta.lon
/** The copy of Jakarta's longitude nearest `lon`, a whole number of turns away. */
const nearestHome = (lon: number) => home + 360 * Math.round((lon - home) / 360)

function Globe() {
  const reduce = useReducedMotion()
  const dark = useIsDark()
  const time = useJakartaTime()
  const entered = useAfter(700)
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLButtonElement>(null)
  const [mask, setMask] = useState<Uint8ClampedArray | null>(null)
  const centre = useMotionValue(reduce ? home : home + 40)
  const [settled, setSettled] = useState(Boolean(reduce))
  // Settled while Jakarta faces the viewer, so the dot's breath only shows then.
  useMotionValueEvent(centre, 'change', (lon) => setSettled(Math.abs(lon - nearestHome(lon)) < 0.5))
  const [showPill, setShowPill] = useState(false)
  const pillTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const drag = useRef<{ x: number; start: number; moved: boolean } | null>(null)

  useEffect(() => {
    void loadLandMask().then(setMask)
  }, [])

  const draw = useCallback(() => {
    const element = canvas.current
    if (!element) return
    const css = element.getBoundingClientRect().width || 18
    // Capped: an inline globe never needs more, and a transformed box can report a huge width.
    const size = Math.min(160, Math.max(16, Math.round(css * devicePixelRatio)))
    if (element.width !== size) {
      element.width = size
      element.height = size
    }
    drawGlobe(element, mask, centre.get(), dark ? darkPalette : lightPalette, new Date())
  }, [mask, dark, centre])

  useEffect(() => {
    draw()
    return centre.on('change', draw)
  }, [draw, centre, time.label])

  const settleHome = useCallback(
    (config = swiftui.smooth) => {
      void animate(centre, nearestHome(centre.get()), {
        ...toMotion(config),
      })
    },
    [centre],
  )

  // Turn into place once the paragraph lands.
  useEffect(() => {
    if (!entered || reduce) return
    settleHome()
  }, [entered, reduce, settleHome])

  const spin = () => {
    if (reduce) return
    void animate(centre, nearestHome(centre.get()) - 360, {
      ...toMotion(spring(0.9)),
    })
  }
  const flashPill = (ms: number) => {
    setShowPill(true)
    clearTimeout(pillTimer.current)
    pillTimer.current = setTimeout(() => setShowPill(false), ms)
  }
  useEffect(() => () => clearTimeout(pillTimer.current), [])

  const radius = () => (box.current?.getBoundingClientRect().width ?? 18) / 2
  const day = isJakartaDay(time.hour)
  const [hours, minutes] = time.label.split(':')

  return (
    <button
      ref={box}
      type="button"
      aria-label={`Jakarta, ${time.label} local time`}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return
        setShowPill(true)
        clearTimeout(pillTimer.current)
        if (!drag.current) spin()
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setShowPill(false)
      }}
      onFocus={() => setShowPill(true)}
      onBlur={() => setShowPill(false)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        play('select')
        spin()
      }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        play('select')
        centre.stop()
        drag.current = { x: event.clientX, start: centre.get(), moved: false }
      }}
      onPointerMove={(event) => {
        const current = drag.current
        if (!current) return
        const dx = event.clientX - current.x
        if (Math.abs(dx) > 2) current.moved = true
        // 1:1: the surface under the pointer stays under it.
        centre.set(current.start - (dx / radius()) * (180 / Math.PI))
      }}
      onPointerUp={(event) => {
        const current = drag.current
        drag.current = null
        if (!current) return
        if (current.moved) settleHome()
        else if (event.pointerType !== 'mouse') {
          spin()
          flashPill(2000)
        }
      }}
      onPointerCancel={() => {
        drag.current = null
        settleHome()
      }}
      className="relative -my-2 ml-0.5 inline-block size-[1.1em] cursor-grab touch-none rounded-full p-0 align-[-0.2em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring active:cursor-grabbing"
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="block size-full rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.12)] dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.5)]"
      />
      {/* The dot breathes once on landing, then every 8 s, while Jakarta faces the viewer. */}
      {settled && !reduce && (
        <span
          aria-hidden="true"
          className="objects-globe-ping pointer-events-none absolute top-1/2 left-1/2 -mt-[0.06em] -ml-[0.06em] block size-[0.12em] rounded-full bg-[oklch(0.63_0.2_25)]"
        />
      )}
      <AnimatePresence>
        {showPill && (
          <motion.span
            aria-hidden="true"
            className={cn(floatingPill, 'bottom-full mb-1.5 tabular-nums')}
            style={{ x: '-50%' }}
            initial={{ opacity: 0, y: 4, scale: 0.92, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 2, scale: 0.96, filter: 'blur(2px)' }}
            transition={toMotion(swiftui.snappy)}
          >
            {hours}:<Scritto value={minutes ?? '00'} /> · {day ? 'day' : 'night'} in Jakarta
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

function GlobeDemo() {
  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in Jakarta <Globe />, but in the fast-paced, messy
      world of tech we’re in, I like to think my love for design, engineering, and product makes me
      worthy of being called a design engineer.
    </Lead>
  )
}

export const globeDemo = GlobeDemo
