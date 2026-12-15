import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { widgetSkies } from '../scout/style-refs'
import { idleAttr, useIdle } from './idle'
import { intro } from './intro'
import {
  ChoiceChips,
  LAND_AT,
  Rolling,
  bandOf,
  clampedLeft,
  sunPosition,
  useAfter,
  useCalm,
  useCanHover,
  useJakartaTime,
  wib,
} from './shared'
import type { JakartaTime } from './shared'
import { useJakartaWeather } from './weather-data'

import './live-b.css'

// A little window onto Jakarta's sky as it is now, built as luyuhang builds a widget (Touch
// Time's world-clock row): a saturated sky, a glass orb with a horizon across it and the sun or
// the moon where it stands, a top gloss and a rim light. The same in both themes: it is
// Jakarta's sky, not the visitor's. Hovering opens it into the whole row.

const hourMs = 3_600_000
const CARD = { width: 268, height: 96, radius: 24, orb: 66, gap: 10 }

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const mix = (from: number, to: number, t: number) => from + (to - from) * t
const ease = (t: number) => t * t * (3 - 2 * t)

type Scene = {
  /** The sky, top to bottom. */
  gradient: string
  /** The orb's lower rim light and the colour of secondary lettering. */
  rim: string
  sub: string
  /** The sun or the moon, as fractions of the orb. */
  body: { sun: boolean; x: number; y: number }
  /** How far the stars are out, 0 to 1. */
  stars: number
}

const HORIZON = 0.56

/** Jakarta's sky at `date`: the widget's four skies, mixed by how high the sun stands. */
function sceneAt(date: Date): Scene {
  const sun = sunPosition(date)
  const now = date.getTime()
  const rise = sun.sunrise.getTime()
  const set = sun.sunset.getTime()
  const twilight = now < sun.noon.getTime() ? widgetSkies.dawn : widgetSkies.dusk
  // Night below -14°, the twilight sky from -4° to 2°, full day from 14° up.
  const [from, to, t] =
    sun.elevation < -4
      ? [widgetSkies.night, twilight, ease(clamp((sun.elevation + 14) / 10))]
      : [twilight, widgetSkies.day, ease(clamp((sun.elevation - 2) / 12))]
  const blend = (a: string, b: string) => `color-mix(in oklab, ${b} ${(t * 100).toFixed(1)}%, ${a})`
  const stops = from.stops.map((stop, index) => blend(stop, to.stops[index] ?? stop))
  const gradient = `linear-gradient(180deg, ${stops[0]} 0%, ${stops[1]} 36%, ${stops[2]} 70%, ${stops[3]} 100%)`

  let body: Scene['body']
  if (sun.elevation > -1) {
    const along = clamp((now - rise) / (set - rise))
    body = {
      sun: true,
      x: 0.1 + 0.8 * along,
      y: HORIZON - (clamp(sun.elevation, -1, 90) / 90) * 0.46,
    }
  } else {
    // The moon crosses on its own arc through the night, sunset to the next sunrise.
    const night = 86_400_000 - (set - rise)
    const along = ((((now - set) % 86_400_000) + 86_400_000) % 86_400_000) / night
    body = { sun: false, x: 0.16 + 0.68 * along, y: 0.5 - 0.34 * Math.sin(Math.PI * along) }
  }
  return {
    gradient,
    rim: blend(from.rim, to.rim),
    sub: blend(from.sub, to.sub),
    body,
    stars: clamp((-sun.elevation - 5) / 8),
  }
}

// Stars at fixed places, the golden ratio apart, so the pane's few are the card's first few.
const stars = Array.from({ length: 18 }, (_, index) => ({
  x: (index * 61.8 + 7) % 100,
  y: (index * 38.2 + 9) % 64,
  opacity: 0.4 + ((index * 37) % 55) / 100,
  delay: (index * 0.83) % 5,
}))

/** The stars, the orb and the sun or moon, filling a positioned box. */
function SkyFace({
  scene,
  orbSize,
  orbLeft = '50%',
  starCount,
  popped = true,
}: {
  scene: Scene
  /** The orb's diameter: its shadows and the sun are sized in ems of it. */
  orbSize: MotionValue<number> | string
  orbLeft?: MotionValue<string> | string
  starCount: number
  /** False until the entrance lets the orb in. */
  popped?: boolean
}) {
  const calm = useCalm()
  return (
    <>
      <span className="absolute inset-0 block overflow-hidden rounded-[inherit]">
        {stars.slice(0, starCount).map((star) => (
          <span
            key={star.x}
            className="liveb-star absolute block size-px rounded-full bg-white"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              opacity: star.opacity * scene.stars,
              animationDelay: `${-star.delay}s`,
            }}
          />
        ))}
      </span>
      <motion.span
        className="absolute top-1/2 block -translate-1/2"
        style={{ left: orbLeft, fontSize: orbSize }}
      >
        <motion.span
          className="liveb-orb relative block"
          initial={false}
          animate={popped ? { scale: 1, opacity: 1 } : { scale: 0.4, opacity: 0 }}
          transition={calm ? { duration: 0 } : toMotion(swiftui.bouncy)}
        >
          <span
            className={cn('absolute block', scene.body.sun ? 'liveb-sun' : 'liveb-moon')}
            style={{ left: `${scene.body.x * 100}%`, top: `${scene.body.y * 100}%` }}
          />
        </motion.span>
      </motion.span>
    </>
  )
}

/** `+7H`, `−5H`, `±0H`: Jakarta's clock against the visitor's, as Touch Time labels a city. */
function aheadLabel({ ahead }: JakartaTime) {
  if (ahead === 0) return '±0H'
  return `${ahead > 0 ? '+' : '−'}${Math.abs(ahead)}H`
}

/** The next time the sun crosses the horizon after `date`: `SUNSET 18:02`. */
function nextSunEvent(date: Date) {
  const sun = sunPosition(date)
  const now = date.getTime()
  if (now < sun.sunrise.getTime()) return `SUNRISE ${wib(sun.sunrise).slice(0, 5)}`
  if (now < sun.sunset.getTime()) return `SUNSET ${wib(sun.sunset).slice(0, 5)}`
  const tomorrow = sunPosition(new Date(now + 86_400_000))
  return `SUNRISE ${wib(tomorrow.sunrise).slice(0, 5)}`
}

/** `value`, but changing at most every `ms`: Scritto wants steps, not frames. */
function useThrottled<T>(value: T, ms: number) {
  const [shown, setShown] = useState(value)
  const last = useRef(0)
  useEffect(() => {
    const wait = Math.max(0, last.current + ms - performance.now())
    const timer = window.setTimeout(() => {
      last.current = performance.now()
      setShown(value)
    }, wait)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return shown
}

/** The window in the line, and the world-clock row it opens into, scrubbable by ±12 hours. */
export function SkyWindow({ time, live }: { time: JakartaTime; live: boolean }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const weather = useJakartaWeather()
  const anchor = useRef<HTMLSpanElement>(null)
  const running = useIdle(anchor)
  const [open, setOpen] = useState(false)
  // The row shows from opening until it has folded back into the window.
  const [shown, setShown] = useState(false)

  // 0 is the window in the line, 1 the open row; everything about the row follows it.
  const progress = useMotionValue(0)
  const from = useRef({ width: 40, height: 22, radius: 7, orb: 16, left: 0 })
  const left = useTransform(progress, (p) => from.current.left * p)
  const top = useTransform(progress, (p) => -(CARD.height + CARD.gap) * p)
  const width = useTransform(progress, (p) => mix(from.current.width, CARD.width, p))
  const height = useTransform(progress, (p) => mix(from.current.height, CARD.height, p))
  const radius = useTransform(progress, (p) => mix(from.current.radius, CARD.radius, p))
  const orbSize = useTransform(progress, (p) => mix(from.current.orb, CARD.orb, p))
  const orbLeft = useTransform(progress, (p) => `${mix(50, 44, p)}%`)
  const detail = useTransform(progress, (p) => clamp((p - 0.45) / 0.55) ** 2)
  const paneShell = useTransform(progress, (p) => 1 - clamp(p * 2))

  // Hours scrubbed off now. They stay while the row is open and run back as it closes.
  const shift = useMotionValue(0)
  const [hours, setHours] = useState(0)
  useMotionValueEvent(shift, 'change', setHours)
  const scrubTo = (next: number) => {
    shift.stop()
    shift.set(clamp(next, -12, 12))
  }

  useEffect(() => {
    const box = anchor.current
    if (!box) return
    if (open) {
      const em = Number.parseFloat(getComputedStyle(box).fontSize)
      from.current = {
        width: box.offsetWidth,
        height: box.offsetHeight,
        radius: 0.42 * em,
        orb: 1.02 * em,
        left: clampedLeft(box, CARD.width),
      }
      // oxlint-disable-next-line react/set-state-in-effect -- the row stays shown until it has folded home
      setShown(true)
    }
    if (calm) {
      progress.jump(open ? 1 : 0)
      if (!open) {
        shift.jump(0)
        setShown(false)
      }
      return
    }
    const run = animate(progress, open ? 1 : 0, toMotion(swiftui.smooth))
    const back = open ? undefined : animate(shift, 0, toMotion(swiftui.smooth))
    if (!open) void run.then(() => setShown(false))
    return () => {
      run.stop()
      back?.stop()
    }
  }, [open, calm, progress, shift])

  // A press outside closes it, for touch screens, where nothing blurs.
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const leave = useRef(0)
  const drag = useRef<{ x: number; shift: number; moved: boolean } | null>(null)
  useEffect(() => () => window.clearTimeout(leave.current), [])

  const now = time.now
  const date = new Date(now.getTime() + hours * hourMs)
  const scene = sceneAt(now)
  const scrubbed = Math.abs(hours) > 0.04
  const cardScene = scrubbed ? sceneAt(date) : scene
  const steps = Math.round(hours * 4) / 4
  const shownSteps = useThrottled(steps, 140)
  const clock = wib(new Date(now.getTime() + shownSteps * hourMs)).slice(0, 5)
  const offset =
    Math.abs(shownSteps) < 0.25
      ? aheadLabel(time)
      : `NOW ${shownSteps > 0 ? '+' : '−'}${Math.abs(shownSteps) % 1 ? Math.abs(shownSteps).toFixed(1) : Math.abs(shownSteps)}H`
  const corner =
    live && !scrubbed && weather.status === 'live'
      ? `${weather.weather.temperature}° · ${weather.weather.label.replace(/^a /, '').toUpperCase()}`
      : nextSunEvent(date)

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!open) return
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step) {
      event.preventDefault()
      scrubTo(Math.round(shift.get()) + step)
    } else if (event.key === 'Home') {
      event.preventDefault()
      scrubTo(0)
    }
  }
  const release = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const held = drag.current
    drag.current = null
    if (!held || held.moved) return
    // A plain click steps an hour: back on the row's left half, on on its right.
    const box = event.currentTarget.getBoundingClientRect()
    scrubTo(Math.round(shift.get()) + (event.clientX < box.left + box.width / 2 ? -1 : 1))
  }

  // SAFETY: CSSProperties has no index for custom properties; these are colours.
  const skyVars = (of: Scene) => ({ '--liveb-rim': of.rim, '--liveb-sub': of.sub }) as CSSProperties

  return (
    <span
      ref={anchor}
      data-liveb-idle={idleAttr(running)}
      className="relative inline-block h-[1.36em] w-[2.5em] align-[-0.3em]"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse' || !canHover) return
        window.clearTimeout(leave.current)
        setOpen(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse' || !canHover || drag.current) return
        window.clearTimeout(leave.current)
        leave.current = window.setTimeout(() => setOpen(false), 120)
      }}
    >
      <button
        type="button"
        aria-label={`Jakarta’s sky: ${bandOf(date)}, ${clock} WIB. ${nextSunEvent(date).toLowerCase()}. Arrow keys move through the day.`}
        aria-expanded={open}
        className="liveb-sky-pane relative block size-full cursor-default rounded-[0.42em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        style={{ background: scene.gradient, ...skyVars(scene) }}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKey}
        onClick={(event) => {
          if (event.detail > 0 && canHover) return
          setOpen((was) => !was)
        }}
      >
        <SkyFace scene={scene} orbSize="1.02em" starCount={7} popped={landed || calm} />
        <span className="liveb-sky-gloss absolute inset-0 block rounded-[inherit]" />
      </button>

      <motion.span
        aria-hidden="true"
        className="absolute z-30 block touch-none text-white select-none"
        style={{
          left,
          top,
          width,
          height,
          borderRadius: radius,
          background: cardScene.gradient,
          visibility: shown ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
          cursor: 'ew-resize',
          ...skyVars(cardScene),
        }}
        onWheel={(event) => {
          if (Math.abs(event.deltaX) < Math.abs(event.deltaY)) return
          scrubTo(shift.get() + event.deltaX / 40)
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          shift.stop()
          drag.current = { x: event.clientX, shift: shift.get(), moved: false }
        }}
        onPointerMove={(event) => {
          const held = drag.current
          if (!held) return
          const dx = event.clientX - held.x
          if (Math.abs(dx) > 3) held.moved = true
          if (held.moved) scrubTo(held.shift + (dx / CARD.width) * 12)
        }}
        onPointerUp={release}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        {/* The gap between the window and the row, so the pointer can cross it. */}
        <span className="absolute inset-x-0 top-full block h-3" />
        <motion.span
          className="liveb-sky-pane absolute inset-0 block rounded-[inherit]"
          style={{ opacity: paneShell }}
        />
        <motion.span
          className="liveb-sky-card absolute inset-0 block rounded-[inherit]"
          style={{ opacity: progress }}
        />
        <SkyFace scene={cardScene} orbSize={orbSize} orbLeft={orbLeft} starCount={stars.length} />
        <span className="liveb-sky-gloss absolute inset-0 block rounded-[inherit]" />
        <motion.span className="absolute inset-0 block" style={{ opacity: detail }}>
          <span
            className={cn(
              'liveb-sky-label absolute top-3 left-4',
              Math.abs(shownSteps) >= 0.25 && 'liveb-sky-key',
            )}
          >
            {offset}
          </span>
          <span className="absolute bottom-[11px] left-4 text-[15px] leading-none font-bold tracking-[0.01em]">
            Jakarta
          </span>
          <span className="liveb-sky-label absolute top-3 right-4">{corner}</span>
          <span className="liveb-sky-time absolute right-[15px] bottom-[9px] text-[34px] leading-none font-light tabular-nums">
            <Rolling value={clock} trend={shownSteps < 0 ? -1 : 1} duration={380} />
          </span>
        </motion.span>
      </motion.span>
    </span>
  )
}

const previews = ['now', 'dawn', 'midday', 'dusk', 'night'] as const
type Preview = (typeof previews)[number]

/** Hours from now to the lab's preview of a time of day in Jakarta. */
function previewShift(preview: Preview, now: number) {
  if (preview === 'now') return 0
  const sun = sunPosition(new Date(now))
  const target = {
    dawn: sun.sunrise.getTime() + 6 * 60_000,
    midday: sun.noon.getTime() + 25 * 60_000,
    dusk: sun.sunset.getTime() - 8 * 60_000,
    night: sun.sunset.getTime() + 4.5 * hourMs,
  }[preview]
  return (target - now) / hourMs
}

export function SkyDemo() {
  const [preview, setPreview] = useState<Preview>('now')
  const real = useJakartaTime()
  const time = useJakartaTime(real ? previewShift(preview, real.now.getTime()) : 0)
  return (
    <>
      <Lead>
        {intro.untilCity}
        {time ? (
          <SkyWindow time={time} live={preview === 'now'} />
        ) : (
          <span className="inline-block h-[1.36em] w-[2.5em] align-[-0.3em]" />
        )}{' '}
        Jakarta{intro.afterCity}
      </Lead>
      <ChoiceChips label="Lab only:" options={previews} value={preview} onChange={setPreview} />
    </>
  )
}
