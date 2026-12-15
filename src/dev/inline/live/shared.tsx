import Scritto from '@scritto/react'
import { useReducedMotion } from 'motion/react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { useMediaQuery } from '#/lib/media-query'
import { currentPile, subscribePile } from '#/lib/postmark-client'
import { useSleepFocus } from '#/lib/sleep-focus-client'
import { wallColor } from '#/lib/sunlit-scene'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { labAsset, useFontFace } from '../kit'

import './live.css'

// Shared pieces for the "live" batch: Jakarta's clock and sun, Imo's Sleep Focus, the visitor's
// stamp, the lab's preview chips, a static-glass card and the fonts the batch sets data in.

/** When an element moves: the lab's "after the paragraph has come in". */
export const LAND_AT = 700

/** Jakarta, the city centre the batch measures from. */
export const JAKARTA = { lat: -6.2088, lon: 106.8456 } as const

/** True once `ms` have passed since mount. */
export function useAfter(ms: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return done
}

/** True once mounted: live values render only then, so the server and client agree. */
export const useMounted = () => useAfter(0)

/** Whether the primary pointer hovers (a mouse or trackpad, not a touch screen). */
export const useCanHover = () => useMediaQuery('(hover: hover)')

/** Reduced motion as a plain boolean. */
export const useCalm = () => useReducedMotion() ?? false

const subscribeTheme = (change: () => void) => {
  const observer = new MutationObserver(change)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
/** Whether the page is in dark mode (`.dark` on `<html>`), following changes. */
export function useIsDark() {
  return useSyncExternalStore(
    subscribeTheme,
    () => document.documentElement.classList.contains('dark'),
    () => false,
  )
}

/** The wall's colour, for rings that cut an element out of the page; the lab has no renderer. */
export function useWallColor() {
  return useSyncExternalStore(
    (listener: () => void) => wallColor.subscribe(listener),
    () => wallColor.get() ?? 'var(--surface-1)',
    () => 'var(--surface-1)',
  )
}

// Fonts ----------------------------------------------------------------------------------------

const monoFace = labAsset('fonts/departure-mono-regular.woff2')
/** Departure Mono, the batch's face for data: times, coordinates, tickets. */
export function useDepartureMono() {
  useFontFace('Departure Mono', monoFace)
}
export const mono = tw('[font-family:"Departure_Mono",ui-monospace,monospace]')

/** Tabular figures with a slashed zero, as the Gallery's readout sets them. */
export const figures = tw('[font-variant-numeric:tabular-nums_slashed-zero]')

// Jakarta's clock ------------------------------------------------------------------------------

const JAKARTA_OFFSET = 7
const hourMs = 3_600_000

const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
})

export type JakartaTime = {
  now: Date
  hours: number
  minutes: number
  /** `4:41 pm` */
  h12: string
  /** `16:41` */
  h24: string
  /** `15 DEC 26`, as a postmark dates it. */
  stamp: string
  /** `15 DEC 2026` */
  dateLong: string
  /** Jakarta's clock minus the visitor's, hours (7 for a visitor in UTC). */
  ahead: number
  /** Jakarta's calendar day against the visitor's: 1 already tomorrow there, -1 still yesterday. */
  dayShift: -1 | 0 | 1
  /** The visitor's own clock, `10:41 am`. */
  yours12: string
  yours24: string
  /** The visitor's zone, `Europe/Berlin`. */
  yourZone: string
}

const pad = (value: number) => String(value).padStart(2, '0')
const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export const twelve = (hours: number, minutes: number) =>
  `${hours % 12 || 12}:${pad(minutes)} ${hours < 12 ? 'am' : 'pm'}`

/** Jakarta's clock at `now`, against the visitor's. */
export function jakartaAt(now: Date): JakartaTime {
  const read = (type: string) =>
    Number(parts.formatToParts(now).find((p) => p.type === type)?.value)
  const hours = read('hour')
  const minutes = read('minute')
  const day = read('day')
  const month = read('month') - 1
  const year = read('year')
  const yours = -now.getTimezoneOffset() / 60
  const ahead = Math.round((JAKARTA_OFFSET - yours) * 4) / 4
  const local = new Date(now)
  const jakartaDay = Date.UTC(year, month, day)
  const yourDay = Date.UTC(local.getFullYear(), local.getMonth(), local.getDate())
  const shift = Math.sign(jakartaDay - yourDay)
  return {
    now,
    hours,
    minutes,
    h12: twelve(hours, minutes),
    h24: `${pad(hours)}:${pad(minutes)}`,
    stamp: `${pad(day)} ${months[month]} ${String(year).slice(2)}`,
    dateLong: `${day} ${months[month]} ${year}`,
    ahead,
    dayShift: shift > 0 ? 1 : shift < 0 ? -1 : 0,
    yours12: twelve(local.getHours(), local.getMinutes()),
    yours24: `${pad(local.getHours())}:${pad(local.getMinutes())}`,
    yourZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }
}

/** `7 hours ahead of you`, `same time as you`, `already tomorrow for me`. */
export function relativeToYou({ ahead, dayShift }: Pick<JakartaTime, 'ahead' | 'dayShift'>) {
  if (dayShift === 1) return 'already tomorrow for me'
  if (dayShift === -1) return 'still yesterday for me'
  if (ahead === 0) return 'same time as you'
  const span = Math.abs(ahead)
  const hours = `${span} ${span === 1 ? 'hour' : 'hours'}`
  return ahead > 0 ? `${hours} ahead of you` : `${hours} behind you`
}

/**
 * Jakarta's time, re-rendering as each minute turns over, paused while the tab is hidden. Null
 * until mounted. `shift` moves the clock by hours, for scrubbing.
 */
export function useJakartaTime(shift = 0): JakartaTime | null {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    let timer = 0
    const tick = () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      const time = Date.now()
      setNow(time)
      timer = window.setTimeout(tick, 60_000 - (time % 60_000) + 30)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  if (now === null) return null
  return jakartaAt(new Date(now + shift * hourMs))
}

// Jakarta's sun --------------------------------------------------------------------------------

export type SunPosition = {
  /** Degrees above the horizon (negative below). */
  elevation: number
  /** Degrees clockwise from north. */
  azimuth: number
  /** The day's sunrise, solar noon and sunset in Jakarta, as instants. */
  sunrise: Date
  noon: Date
  sunset: Date
}

const rad = Math.PI / 180
const wrap = (value: number, span = 360) => ((value % span) + span) % span

/**
 * Where the sun is over Jakarta at `date`: a low-precision solar position (the Astronomical
 * Almanac's, as NOAA's calculator simplifies it), good to a few hundredths of a degree, with the
 * Jakarta day's sunrise and sunset at the usual -0.833° for refraction and the disc's radius.
 */
export function sunPosition(date: Date, { lat, lon } = JAKARTA): SunPosition {
  const days = date.getTime() / 86_400_000 + 2_440_587.5 - 2_451_545
  const meanLongitude = wrap(280.46 + 0.985_647_4 * days)
  const anomaly = wrap(357.528 + 0.985_600_3 * days) * rad
  const longitude = (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad
  const obliquity = (23.439 - 0.000_000_4 * days) * rad
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(longitude))
  const ascension = wrap(
    Math.atan2(Math.cos(obliquity) * Math.sin(longitude), Math.cos(longitude)) / rad,
  )
  const sidereal = wrap(280.460_618_37 + 360.985_647_366_29 * days)
  const hourAngle = wrap(sidereal + lon - ascension + 180) - 180
  const phi = lat * rad
  const h = hourAngle * rad
  const elevation =
    Math.asin(
      Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(h),
    ) / rad
  const azimuth = wrap(
    Math.atan2(-Math.sin(h), Math.tan(declination) * Math.cos(phi) - Math.sin(phi) * Math.cos(h)) /
      rad,
  )

  // The equation of time, minutes: how far the true sun runs from the mean one.
  const equation = 4 * (wrap(meanLongitude - ascension + 180) - 180)
  const local = new Date(date.getTime() + JAKARTA_OFFSET * hourMs)
  const midnightUtc = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  const noonMinutes = 720 - 4 * lon - equation
  const cosHalfDay =
    (Math.sin(-0.833 * rad) - Math.sin(phi) * Math.sin(declination)) /
    (Math.cos(phi) * Math.cos(declination))
  const halfDay = (Math.acos(Math.max(-1, Math.min(1, cosHalfDay))) / rad) * 4
  const at = (minutes: number) => new Date(midnightUtc + minutes * 60_000)
  return {
    elevation,
    azimuth,
    sunrise: at(noonMinutes - halfDay),
    noon: at(noonMinutes),
    sunset: at(noonMinutes + halfDay),
  }
}

/** `1h 12m`, `12m`, `6 hours`. */
export function spanLabel(ms: number) {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  const hours = Math.floor(minutes / 60)
  if (hours === 0) return `${minutes}m`
  if (minutes % 60 === 0 || hours >= 4) return `${hours}h ${pad(minutes % 60)}m`
  return `${hours}h ${minutes % 60}m`
}

/** `16:41 WIB`, Jakarta's local time for an instant. */
export function wib(date: Date) {
  const { h24 } = jakartaAt(date)
  return `${h24} WIB`
}

// Imo's Sleep Focus, with a lab preview --------------------------------------------------------

/** Whether Imo is asleep, by his phone's Sleep Focus, or by the lab's preview. */
export function useAsleep(preview: boolean) {
  return useSleepFocus() || preview
}

// The visitor's stamp ---------------------------------------------------------------------------

/** The visitor's own stamp from the postmark ledger, or null without one (yet). */
export function useVisitorStamp() {
  const pile = useSyncExternalStore(subscribePile, currentPile, () => undefined)
  return pile?.you ?? null
}

/** Sample places for the lab's 'preview city' chips, with the coordinates the ledger lacks. */
export const previewCities = [
  { name: 'Berlin', countryCode: 'DE', lat: 52.52, lon: 13.405, zone: 'Europe/Berlin' },
  { name: 'Tokyo', countryCode: 'JP', lat: 35.68, lon: 139.69, zone: 'Asia/Tokyo' },
  {
    name: 'San Francisco',
    countryCode: 'US',
    lat: 37.77,
    lon: -122.42,
    zone: 'America/Los_Angeles',
  },
  { name: 'Jakarta', countryCode: 'ID', lat: -6.2088, lon: 106.8456, zone: 'Asia/Jakarta' },
] as const
export type PreviewCity = (typeof previewCities)[number]

/** Great-circle distance, km. */
export function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

// The lab's chips -------------------------------------------------------------------------------

const chipClass = tw(
  'rounded-full px-2.5 py-0.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-500/10 hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring aria-pressed:bg-neutral-500/12 aria-pressed:text-neutral-800 dark:hover:text-neutral-200 dark:aria-pressed:text-neutral-100',
)

/** A small labelled chip under a demo: a variant or a preview. */
export function Chip({
  children,
  pressed,
  onClick,
}: {
  children: ReactNode
  pressed?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" aria-pressed={pressed} className={chipClass} onClick={onClick}>
      {children}
    </button>
  )
}

/** A row of chips under the paragraph, with an optional label before them. */
export function ChipRow({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-1 text-xs">
      {label && <span className="mr-1 text-neutral-400 dark:text-neutral-500">{label}</span>}
      {children}
    </div>
  )
}

/** A chip choice: one of `options`, by label. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string
  options: readonly T[]
  value: T
  onChange: (next: T) => void
}) {
  return (
    <ChipRow label={label}>
      {options.map((option) => (
        <Chip key={option} pressed={option === value} onClick={() => onChange(option)}>
          {option}
        </Chip>
      ))}
    </ChipRow>
  )
}

/** The 'preview asleep' chip, labelled as a preview of what Sleep Focus would show. */
export function PreviewAsleep({
  value,
  onChange,
  children,
}: {
  value: boolean
  onChange: (next: boolean) => void
  children?: ReactNode
}) {
  return (
    <ChipRow label="Lab only:">
      <Chip pressed={value} onClick={() => onChange(!value)}>
        preview asleep
      </Chip>
      {children}
    </ChipRow>
  )
}

// Static glass ----------------------------------------------------------------------------------

/** The static-glass layer behind a card's content: put it first inside a rounded, isolated box. */
export function GlassLayer({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 -z-10 rounded-[inherit] glass-surface shadow-glass',
        className,
      )}
      style={style}
    />
  )
}

/** A frosted card body over the glass, so text over the page stays legible. */
export const glassCard = tw(
  'isolate rounded-2xl text-neutral-700 backdrop-blur-md dark:text-neutral-200',
)

// Rolling values --------------------------------------------------------------------------------

/**
 * A value rolling glyph by glyph on Scritto, over a hidden copy of each of `values` stacked in the
 * same place, so its box keeps the widest one's width and nothing after it moves. Screen readers
 * read the plain value.
 */
export function Rolling({
  value,
  values,
  trend = 1,
  duration = 420,
  className,
}: {
  value: string
  values?: readonly string[]
  trend?: 1 | -1
  duration?: number
  className?: string
}) {
  const calm = useCalm()
  const sizers = values ?? [value]
  return (
    <span className={cn('inline-grid [&>*]:[grid-area:1/1]', className)}>
      {sizers.map((each) => (
        <span
          key={each}
          aria-hidden="true"
          className="invisible [font-kerning:none] [font-variant-ligatures:none]"
        >
          {each}
        </span>
      ))}
      <span aria-hidden="true" className="whitespace-pre">
        <Scritto value={value} trend={trend} transition={{ duration }} bounce animated={!calm} />
      </span>
      <span className="sr-only">{value}</span>
    </span>
  )
}

// Map markup ------------------------------------------------------------------------------------

/** The `d` of the first path in an SVG file's markup (the lab's map files hold one each). */
export const firstPath = (markup: string) => /<path d="([^"]+)"/.exec(markup)?.[1] ?? ''

// Jakarta's sky -----------------------------------------------------------------------------------

type Lch = readonly [number, number, number]
// The sky's top and bottom by the sun's elevation, in OKLCH: night navy, pre-dawn indigo over
// rose, golden amber over peach, then the day's pale blue.
const skyStops: { elevation: number; top: Lch; bottom: Lch }[] = [
  { elevation: -18, top: [0.22, 0.045, 265], bottom: [0.29, 0.055, 268] },
  { elevation: -9, top: [0.3, 0.07, 274], bottom: [0.44, 0.08, 300] },
  { elevation: -3, top: [0.36, 0.08, 275], bottom: [0.72, 0.09, 12] },
  { elevation: 3, top: [0.82, 0.1, 72], bottom: [0.88, 0.07, 45] },
  { elevation: 10, top: [0.86, 0.06, 222], bottom: [0.93, 0.04, 80] },
  { elevation: 20, top: [0.9, 0.058, 231], bottom: [0.951, 0.026, 237] },
]

const mixLch = (a: Lch, b: Lch, t: number): Lch => {
  const turn = ((((b[2] - a[2]) % 360) + 540) % 360) - 180
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + turn * t]
}
const css = ([l, c, h]: Lch) => `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`

/** Jakarta's sky for the sun's elevation: its top and bottom colours and how light it reads. */
export function skyColors(elevation: number) {
  const last = skyStops.length - 1
  let top: Lch = skyStops[last].top
  let bottom: Lch = skyStops[last].bottom
  if (elevation <= skyStops[0].elevation) ({ top, bottom } = skyStops[0])
  else
    for (let index = 0; index < last; index++) {
      const a = skyStops[index]
      const b = skyStops[index + 1]
      if (elevation > b.elevation) continue
      const t = (elevation - a.elevation) / (b.elevation - a.elevation)
      top = mixLch(a.top, b.top, t)
      bottom = mixLch(a.bottom, b.bottom, t)
      break
    }
  return { top: css(top), bottom: css(bottom), lightness: (top[0] + bottom[0]) / 2 }
}

export const bands = [
  'dawn',
  'morning',
  'midday',
  'afternoon',
  'golden hour',
  'evening',
  'night',
] as const
export type Band = (typeof bands)[number]

/** The time of day in Jakarta at `date`, from where the sun is. */
export function bandOf(date: Date): Band {
  const sun = sunPosition(date)
  const now = date.getTime()
  const { hours } = jakartaAt(date)
  const toSunset = sun.sunset.getTime() - now
  const fromSunrise = now - sun.sunrise.getTime()
  if (fromSunrise >= -45 * 60_000 && fromSunrise < 30 * 60_000) return 'dawn'
  if (fromSunrise < 0) return hours >= 18 || hours < 4 ? 'night' : 'dawn'
  if (toSunset < -75 * 60_000) return hours >= 21 || hours < 4 ? 'night' : 'evening'
  if (toSunset < 0) return 'evening'
  if (toSunset < 70 * 60_000) return 'golden hour'
  if (Math.abs(now - sun.noon.getTime()) < 75 * 60_000) return 'midday'
  return now < sun.noon.getTime() ? 'morning' : 'afternoon'
}

// Popovers -----------------------------------------------------------------------------------------

/**
 * Where a popover `width` px wide sits across from its anchor, px from the anchor's left: centred
 * on it, but kept inside the paragraph's column, so one by a line's start or end isn't cut off.
 */
export function clampedLeft(anchor: HTMLElement | null, width: number) {
  if (!anchor) return 0
  const box = anchor.getBoundingClientRect()
  const column = (anchor.closest('p') ?? anchor.parentElement)?.getBoundingClientRect()
  const centred = box.width / 2 - width / 2
  if (!column) return centred
  const min = column.left - box.left - 8
  const max = column.right - box.left - width + 8
  return Math.round(Math.max(min, Math.min(max, centred)))
}
