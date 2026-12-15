import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react'

import { useMediaQuery } from '#/lib/media-query'
import { sunSource } from '#/lib/sunlit-geometry'
import { sceneLight } from '#/lib/sunlit-scene'
import type { SceneLight } from '#/lib/sunlit-scene'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import './objects.css'

// Shared pieces for the "objects" batch: inline 3D objects, their clay material, contact shadows,
// the sun they're lit by, Jakarta's clock and the small labelled chips each demo offers.

/** A clay or Fluent PNG on the text line, as tall as an emoji and kept off the leading. */
export function InlineObject({
  src,
  size = '1.2em',
  align = '-0.22em',
  clay = false,
  className,
  style,
}: {
  src: string
  size?: string
  align?: string
  /** Matte clay renders dim to plaster in dark mode. */
  clay?: boolean
  className?: string
  style?: CSSProperties
}) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn(
        'mx-0.5 inline-block object-contain select-none',
        clay && 'objects-clay-png',
        className,
      )}
      style={{ width: size, height: size, verticalAlign: align, ...style }}
    />
  )
}

/** The clay material from layered gradients, for code-drawn objects. */
export const clayMaterial = tw('objects-clay')

/** A soft ellipse on the baseline under an object. */
export function ContactShadow({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden="true"
      className={cn('objects-contact pointer-events-none absolute block rounded-[50%]', className)}
      style={style}
    />
  )
}

/** Whether the page is in dark mode (`.dark` on `<html>`), following changes. */
const subscribeTheme = (change: () => void) => {
  const observer = new MutationObserver(change)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
export function useIsDark() {
  return useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains('dark'),
    () => false,
  )
}

/** Whether the primary pointer hovers (a mouse or trackpad, not a touch screen). */
export const useCanHover = () => useMediaQuery('(hover: hover)')

/** True once `ms` have passed since mount: "after the paragraph lands" is about 700 ms. */
export function useAfter(ms: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return done
}

/** The sun from the upper left, as the lab has no Sunlit renderer: degrees on screen, y down. */
export const labSunAngle = -135

/** The sun's direction on screen from the middle of the wall, for a scene light. */
function sceneSunAngle(light: SceneLight) {
  const aspect = innerWidth / innerHeight
  const [x, y] = sunSource(light.direction, light.night, light.phoneTilt, aspect)
  // The wall's frame puts its right edge at x 0 and its top at y 0, one wall height tall.
  return (Math.atan2(y - 0.5, x + aspect / 2) * 180) / Math.PI
}

/**
 * Where the sun is, in degrees on screen (y down), for objects that cast a contact shadow away
 * from it and catch a highlight on its side. Follows the Sunlit scene when the renderer runs,
 * writing only when the angle changes; otherwise the lab's dial sets it.
 */
export function useSun() {
  const [angle, setAngle] = useState(labSunAngle)
  const [fromScene, setFromScene] = useState(false)
  useEffect(() => {
    const apply = (light: SceneLight | null) => {
      if (!light) return setFromScene(false)
      const next = Math.round(sceneSunAngle(light))
      setFromScene(true)
      setAngle((current) => (current === next ? current : next))
    }
    apply(sceneLight.get())
    return sceneLight.subscribe(apply)
  }, [])
  return { angle, setAngle, fromScene }
}

/** CSS variables for a sun angle: --sun-x and --sun-y, the unit vector toward the sun. */
export function sunVars(angle: number): CSSProperties {
  const radians = (angle * Math.PI) / 180
  // SAFETY: custom properties aren't in CSSProperties' keys; React passes them through.
  return {
    '--sun-x': Math.cos(radians).toFixed(3),
    '--sun-y': Math.sin(radians).toFixed(3),
  } as CSSProperties
}

/** A 40px dial whose dot is the sun: drag it around, or focus it and use the arrow keys. */
export function SunDial({ angle, onChange }: { angle: number; onChange: (next: number) => void }) {
  const dial = useRef<HTMLSpanElement>(null)
  const follow = (event: ReactPointerEvent) => {
    const box = dial.current?.getBoundingClientRect()
    if (!box) return
    const next = Math.atan2(
      event.clientY - (box.top + box.height / 2),
      event.clientX - (box.left + box.width / 2),
    )
    onChange(Math.round((next * 180) / Math.PI))
  }
  const radians = (angle * Math.PI) / 180
  return (
    <label className="inline-flex items-center gap-2 text-xs text-neutral-500">
      <input
        type="range"
        min={-180}
        max={180}
        step={15}
        value={angle}
        aria-label="Sun direction"
        onChange={(event) => onChange(Number(event.target.value))}
        className="peer sr-only"
      />
      <span
        ref={dial}
        aria-hidden="true"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          follow(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event)
        }}
        className="relative block size-10 cursor-grab touch-none rounded-full border border-neutral-500/25 bg-neutral-500/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring active:cursor-grabbing"
      >
        <span className="absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full bg-neutral-400" />
        <span
          className="absolute top-1/2 left-1/2 size-3 rounded-full bg-amber-400 shadow-[0_0_8px_2px] shadow-amber-300/60"
          style={{
            transform: `translate(-50%, -50%) translate(${Math.cos(radians) * 14}px, ${Math.sin(radians) * 14}px)`,
          }}
        />
      </span>
      sun
    </label>
  )
}

/** A small labelled toggle under a demo, for variants and previews. */
export function Chip({
  on,
  onToggle,
  children,
}: {
  on: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        'rounded-full border border-neutral-500/20 px-2.5 py-0.5 text-xs leading-5 text-neutral-500 transition-colors outline-none hover:bg-neutral-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
        on && 'border-neutral-500/40 bg-neutral-500/10 text-neutral-800 dark:text-neutral-200',
      )}
    >
      {children}
    </button>
  )
}

/** The row of chips under a demo. */
export function Chips({ children }: { children: ReactNode }) {
  return <div className="mt-5 flex flex-wrap items-center gap-2">{children}</div>
}

const jakartaClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Jakarta's time now: its hour, minute and "14:32". */
export function jakartaTime(now = new Date()) {
  const parts = jakartaClock.formatToParts(now)
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0)
  return {
    hour,
    minute,
    label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  }
}

// One clock for every demo: the minute now, read through useSyncExternalStore.
const minuteNow = () => Math.floor(Date.now() / 60_000)
const subscribeClock = (change: () => void) => {
  const timer = setInterval(change, 5_000)
  return () => clearInterval(timer)
}

/** Jakarta's time, ticking over each minute (noon until hydrated, so the server's HTML matches). */
export function useJakartaTime() {
  const minute = useSyncExternalStore(subscribeClock, minuteNow, () => null)
  return minute === null
    ? { hour: 12, minute: 0, label: '12:00' }
    : jakartaTime(new Date(minute * 60_000))
}

/** Daytime in Jakarta: 06:00 to 18:00. */
export const isJakartaDay = (hour: number) => hour >= 6 && hour < 18

/**
 * The surface of a small label that floats over the text (a time, a caption): static glass over
 * a near-opaque fill, so the words under it don't read through.
 */
export const floatingPill = tw(
  'pointer-events-none absolute left-1/2 z-10 block rounded-full bg-white/90 px-2.5 py-1 text-xs leading-4 font-medium whitespace-nowrap text-neutral-800 shadow-[0_2px_8px_rgb(0_0_0/0.08),0_0_0_0.5px_rgb(0_0_0/0.08)] backdrop-blur-md dark:bg-neutral-800/90 dark:text-neutral-100 dark:shadow-[0_2px_8px_rgb(0_0_0/0.4),0_0_0_0.5px_rgb(255_255_255/0.1)]',
)

/**
 * An image drawn into a canvas at the device's resolution, for objects that tilt in 3D: Chrome
 * rasterizes a 3D-transformed layer at a low scale and pixelates an <img> in it, while a canvas
 * keeps its own backing store. Fits like `object-contain`.
 */
export function CrispImage({ src, className }: { src: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const image = new Image()
    image.src = src
    let ready = false
    const draw = () => {
      if (!ready) return
      const width = Math.round(element.clientWidth * devicePixelRatio)
      const height = Math.round(element.clientHeight * devicePixelRatio)
      if (!width || !height) return
      element.width = width
      element.height = height
      const context = element.getContext('2d')
      if (!context) return
      context.imageSmoothingQuality = 'high'
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight)
      const w = image.naturalWidth * scale
      const h = image.naturalHeight * scale
      context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
    }
    const observer = new ResizeObserver(draw)
    observer.observe(element)
    void image.decode().then(
      () => {
        ready = true
        draw()
      },
      () => {},
    )
    return () => observer.disconnect()
  }, [src])
  return <canvas ref={canvas} aria-hidden="true" className={className} />
}
