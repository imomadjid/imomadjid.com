import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset } from '../kit'
import {
  Chip,
  ChipRow,
  GlassLayer,
  LAND_AT,
  Rolling,
  bandOf,
  figures,
  skyColors,
  spanLabel,
  sunPosition,
  useAfter,
  useAsleep,
  useCalm,
  useCanHover,
  useJakartaTime,
} from './shared'

// A little window onto Jakarta's sky as it is now: the gradient from the sun's real elevation,
// the sun (or the moon) where it stands, stars at night. The same in both themes: it is Jakarta's
// sky, not the visitor's.

const hourMs = 3_600_000
const HORIZON = 0.82

/** Where the sun or moon sits in the pane, as fractions, and whether it's the sun. */
function bodyAt(date: Date) {
  const sun = sunPosition(date)
  const now = date.getTime()
  const rise = sun.sunrise.getTime()
  const set = sun.sunset.getTime()
  if (sun.elevation > -1) {
    const f = (now - rise) / (set - rise)
    return {
      sun: true,
      x: 0.12 + 0.76 * Math.min(1, Math.max(0, f)),
      y: HORIZON - (sun.elevation / 80) * 0.7,
    }
  }
  // The moon crosses on its own arc through the night, sunset to the next sunrise.
  const night = 86_400_000 - (set - rise)
  const f = ((((now - set) % 86_400_000) + 86_400_000) % 86_400_000) / night
  return { sun: false, x: 0.15 + 0.7 * f, y: 0.7 - 0.45 * Math.sin(Math.PI * f) }
}

/** The sun's path over the day as points in the pane, for the card's dotted arc. */
function dayArc(date: Date) {
  const sun = sunPosition(date)
  const rise = sun.sunrise.getTime()
  const set = sun.sunset.getTime()
  const points: string[] = []
  for (let step = 0; step <= 24; step++) {
    const at = new Date(rise + ((set - rise) * step) / 24)
    const { elevation } = sunPosition(at)
    points.push(
      `${((0.12 + (0.76 * step) / 24) * 100).toFixed(2)},${((HORIZON - (elevation / 80) * 0.7) * 100).toFixed(2)}`,
    )
  }
  return points.join(' ')
}

const stars = [
  { x: 0.18, y: 0.22 },
  { x: 0.42, y: 0.12 },
  { x: 0.67, y: 0.3 },
  { x: 0.83, y: 0.16 },
]

/** Jakarta's sky at `date`, filling its box. `detail` (0 to 1) fades in the horizon and arc. */
function Sky({
  date,
  rise,
  detail,
  mullions,
  twinkle,
  size = 5,
}: {
  date: Date
  rise: MotionValue<number>
  /** The sun's or moon's diameter, px. */
  size?: MotionValue<number> | number
  detail?: MotionValue<number>
  mullions?: MotionValue<number> | number
  twinkle: boolean
}) {
  const sun = sunPosition(date)
  const { top, bottom } = skyColors(sun.elevation)
  const body = bodyAt(date)
  const starOpacity = Math.min(1, Math.max(0, (-sun.elevation - 4) / 8))
  // The body rises from the pane's bottom edge to its place.
  const bodyTop = useTransform(rise, (value) => `${(1.15 + (body.y - 1.15) * value) * 100}%`)
  return (
    <span
      className="absolute inset-0 block overflow-hidden rounded-[inherit]"
      style={{ background: `linear-gradient(${top}, ${bottom})` }}
    >
      {stars.map((star) => (
        <span
          key={star.x}
          className={cn('absolute block size-px rounded-full bg-white', twinkle && 'live-twinkle')}
          style={{
            left: `${star.x * 100}%`,
            top: `${star.y * 100}%`,
            opacity: starOpacity * 0.9,
            animationDelay: `${star.x * 400}ms`,
          }}
        />
      ))}
      {detail && (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          style={{ opacity: detail }}
        >
          <polyline
            points={dayArc(date)}
            fill="none"
            stroke="white"
            strokeOpacity={0.7}
            strokeWidth={1}
            strokeDasharray="1 2.2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={0}
            x2={100}
            y1={HORIZON * 100}
            y2={HORIZON * 100}
            stroke="white"
            strokeOpacity={0.55}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        </motion.svg>
      )}
      <motion.span
        className="absolute block -translate-1/2"
        style={{ left: `${body.x * 100}%`, top: bodyTop }}
      >
        <motion.span
          className={cn('block rounded-full', body.sun ? 'live-sun' : 'live-moon')}
          style={{ width: size, height: size }}
        />
      </motion.span>
      {mullions !== undefined && (
        <motion.span className="absolute inset-0 block" style={{ opacity: mullions }}>
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/40" />
          <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/40" />
        </motion.span>
      )}
    </span>
  )
}

function AsleepTag({ shown }: { shown: boolean }) {
  if (!shown) return null
  return (
    <span className="live-asleep-tag ml-1 inline-block rounded-full px-1.5 align-[0.1em] text-[11px] leading-[1.45] font-medium">
      asleep
    </span>
  )
}

const CARD = { width: 200, height: 120, caption: 26 }

/** The window in the line, and the card it grows into on hover, scrubbable by ±12 hours. */
function SkyWindow({ asleep }: { asleep: boolean }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const time = useJakartaTime()
  const anchor = useRef<HTMLSpanElement>(null)
  const pane = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  // The card shows from opening until it has folded back into the pane.
  const [shown, setShown] = useState(false)
  const rise = useMotionValue(calm ? 1 : 0)
  useEffect(() => {
    if (!landed || calm) return
    const run = animate(rise, 1, toMotion(swiftui.smooth))
    return () => run.stop()
  }, [landed, calm, rise])

  // Hours scrubbed off now, springing back on release.
  const shift = useMotionValue(0)
  const [hours, setHours] = useState(0)
  useMotionValueEvent(shift, 'change', (value) => setHours(value))
  const wheelEnd = useRef(0)
  const springBack = () => animate(shift, 0, toMotion(swiftui.smooth))

  const left = useMotionValue(0)
  const top = useMotionValue(0)
  const width = useMotionValue(0)
  const height = useMotionValue(0)
  const from = useRef({ width: 32, height: 18 })
  const progress = useTransform(width, (value) =>
    Math.min(1, Math.max(0, (value - from.current.width) / (CARD.width - from.current.width))),
  )
  const inset = useTransform(progress, (p) => 4 * p)
  const skyBottom = useTransform(progress, (p) => CARD.caption * p)
  const radius = useTransform(progress, (p) => 5 + 7 * p)
  const caption = useTransform(progress, (p) => p ** 3)
  const mullions = useTransform(progress, (p) => 1 - Math.min(1, p * 3))
  const bodySize = useTransform(progress, (p) => 5 + 5 * p)

  useEffect(() => {
    const outer = anchor.current?.getBoundingClientRect()
    const inner = pane.current?.getBoundingClientRect()
    if (!outer || !inner) return
    const rest = {
      left: inner.left - outer.left,
      top: inner.top - outer.top,
      width: inner.width,
      height: inner.height,
    }
    from.current = { width: rest.width, height: rest.height }
    const card = {
      left: rest.left + rest.width / 2 - CARD.width / 2,
      top: rest.top - CARD.height - 8,
      width: CARD.width,
      height: CARD.height,
    }
    const to = open ? card : rest
    if (calm || !open) shift.jump(0)
    // oxlint-disable-next-line react/set-state-in-effect -- the card stays shown until it has shrunk home
    if (open) setShown(true)
    if (calm) {
      left.jump(card.left)
      top.jump(card.top)
      width.jump(card.width)
      height.jump(card.height)
      if (!open) setShown(false)
      return
    }
    const motion = toMotion(swiftui.smooth)
    const runs = [
      animate(left, to.left, motion),
      animate(top, to.top, motion),
      animate(width, to.width, motion),
      animate(height, to.height, motion),
    ]
    if (!open) void runs[2].then(() => setShown(false))
    return () => {
      for (const run of runs) run.stop()
    }
  }, [open, calm, left, top, width, height, shift])

  const drag = useRef<{ x: number; shift: number } | null>(null)

  if (!time) return <span className="inline-block h-[1.15em] w-[2em] align-[-0.25em]" />
  const date = new Date(time.now.getTime() + hours * hourMs)
  const sun = sunPosition(time.now)
  const now = time.now.getTime()
  const rounded = Math.round(hours)
  const captionText =
    rounded !== 0
      ? `${rounded > 0 ? `In ${rounded} ${Math.abs(rounded) === 1 ? 'hour' : 'hours'}` : `${-rounded} ${Math.abs(rounded) === 1 ? 'hour' : 'hours'} ago`}: ${bandOf(date)}`
      : now < sun.sunrise.getTime()
        ? `Sunrise in Jakarta in ${spanLabel(sun.sunrise.getTime() - now)}`
        : now < sun.sunset.getTime()
          ? `Sunset in Jakarta in ${spanLabel(sun.sunset.getTime() - now)}`
          : `Sunrise in Jakarta in ${spanLabel(sunPosition(new Date(now + 86_400_000)).sunrise.getTime() - now)}`

  return (
    <span
      ref={anchor}
      className="relative inline-block align-[-0.25em]"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setOpen(true)}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse' || !canHover || drag.current) return
        setOpen(false)
      }}
    >
      <button
        type="button"
        aria-label={`Jakarta’s sky now: ${bandOf(time.now)}. ${captionText}.`}
        aria-expanded={open}
        className="block cursor-default rounded-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          if (event.detail > 0 && canHover) return
          setOpen((was) => !was)
        }}
      >
        <span
          ref={pane}
          className="live-pane relative block h-[1.15em] w-[2em] rounded-[5px]"
          style={{ visibility: shown ? 'hidden' : 'visible' }}
        >
          <Sky date={time.now} rise={rise} mullions={1} twinkle={asleep} />
        </span>
      </button>
      <motion.span
        aria-hidden="true"
        className="absolute z-30 block touch-none rounded-2xl"
        style={{
          left,
          top,
          width,
          height,
          visibility: shown ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
        }}
        onWheel={(event) => {
          if (Math.abs(event.deltaX) < Math.abs(event.deltaY)) return
          shift.stop()
          shift.set(Math.max(-12, Math.min(12, shift.get() + event.deltaX / 40)))
          window.clearTimeout(wheelEnd.current)
          wheelEnd.current = window.setTimeout(() => void springBack(), 220)
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          shift.stop()
          drag.current = { x: event.clientX, shift: shift.get() }
        }}
        onPointerMove={(event) => {
          if (!drag.current) return
          const next = drag.current.shift + ((event.clientX - drag.current.x) / CARD.width) * 12
          shift.set(Math.max(-12, Math.min(12, next)))
        }}
        onPointerUp={() => {
          drag.current = null
          springBack()
        }}
        onPointerCancel={() => {
          drag.current = null
          springBack()
        }}
      >
        <motion.span
          className="absolute inset-0 isolate block rounded-[inherit]"
          style={{ opacity: calm ? (open ? 1 : 0) : caption }}
        >
          <GlassLayer className="bg-surface-1/80 glass-card backdrop-blur-xl" />
        </motion.span>
        <motion.span
          className="live-pane absolute block cursor-ew-resize overflow-hidden"
          style={{ left: inset, top: inset, right: inset, bottom: skyBottom, borderRadius: radius }}
        >
          <Sky
            date={date}
            rise={rise}
            detail={progress}
            mullions={mullions}
            twinkle={false}
            size={bodySize}
          />
        </motion.span>
        <motion.span
          className={cn(
            'absolute inset-x-0 bottom-0 flex items-center justify-center text-[12px] whitespace-nowrap text-neutral-500 dark:text-neutral-400',
            figures,
          )}
          style={{ height: CARD.caption, opacity: caption }}
        >
          {captionText}
        </motion.span>
      </motion.span>
      <AsleepTag shown={asleep} />
    </span>
  )
}

/** "Jakarta" in a pill of its sky, widening on hover to show the time there. */
function SkyChip({ asleep }: { asleep: boolean }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const time = useJakartaTime()
  const [open, setOpen] = useState(false)
  const sky = skyColors(time ? sunPosition(time.now).elevation : 30)
  const dark = sky.lightness < 0.75
  const [hh = '', mm = ''] = (time?.h24 ?? '').split(':')
  return (
    <span className="inline-block whitespace-nowrap">
      <button
        type="button"
        aria-label={time ? `Jakarta, ${time.h24} WIB` : 'Jakarta'}
        className={cn(
          'live-sky-chip relative isolate inline-block h-[22px] cursor-default rounded-full py-[3px] pr-2 pl-1 leading-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
          dark ? 'text-white' : 'text-neutral-900',
        )}
        // SAFETY: CSSProperties has no index for custom properties; these two are strings.
        style={{ '--live-sky-top': sky.top, '--live-sky-bottom': sky.bottom } as CSSProperties}
        onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setOpen(true)}
        onPointerLeave={(event) => event.pointerType === 'mouse' && canHover && setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          if (event.detail > 0 && canHover) return
          setOpen((was) => !was)
        }}
      >
        {/* The sky fades up from the page's neutral as the paragraph lands. */}
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-0 -z-10 rounded-[inherit] bg-neutral-200 transition-opacity duration-400 dark:bg-neutral-700',
            (landed || calm) && 'opacity-0',
          )}
        />
        <motion.img
          src={labAsset('3d/3dicons/map-pin-clay.png')}
          alt=""
          draggable={false}
          className="live-pin mr-0.5 inline-block size-[1.1em] origin-bottom scale-[1.15] align-[-0.2em]"
          initial={false}
          animate={{ y: landed || calm ? 0 : -5, opacity: landed || calm ? 1 : 0 }}
          transition={toMotion(swiftui.bouncy)}
        />
        <span aria-hidden="true">Jakarta</span>
        <motion.span
          aria-hidden="true"
          className={cn('inline-block overflow-x-clip align-bottom', figures)}
          initial={false}
          animate={{ width: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
          transition={calm ? { duration: 0 } : toMotion(swiftui.smooth)}
        >
          <span className={cn('pl-1', dark ? 'text-white/75' : 'text-neutral-900/60')}>
            · {hh}:<Rolling value={mm} />
            &nbsp;WIB
          </span>
        </motion.span>
      </button>
      <AsleepTag shown={asleep} />
    </span>
  )
}

const Divider = () => <span className="mx-1 text-neutral-300 dark:text-neutral-700">|</span>

export function SkyDemo() {
  const [wording, setWording] = useState<'a' | 'b'>('a')
  const [form, setForm] = useState<'window' | 'chip'>('window')
  const [preview, setPreview] = useState(false)
  const asleep = useAsleep(preview)
  const element = form === 'window' ? <SkyWindow asleep={asleep} /> : <SkyChip asleep={asleep} />
  return (
    <>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in {form === 'chip' ? element : 'Jakarta'}
        {wording === 'b' && ', whose sky you’re looking at right now'}
        {form === 'window' && <> {element}</>}, but in the fast-paced, messy world of tech we’re in,
        I like to think my love for design, engineering, and product makes me worthy of being called
        a design engineer.
      </Lead>
      <ChipRow label="Copy:">
        <Chip pressed={wording === 'a'} onClick={() => setWording('a')}>
          “based in Jakarta”
        </Chip>
        <Chip pressed={wording === 'b'} onClick={() => setWording('b')}>
          “whose sky you’re looking at”
        </Chip>
        <Divider />
        <span className="mr-1 text-neutral-400 dark:text-neutral-500">Form:</span>
        <Chip pressed={form === 'window'} onClick={() => setForm('window')}>
          window
        </Chip>
        <Chip pressed={form === 'chip'} onClick={() => setForm('chip')}>
          chip
        </Chip>
        <Divider />
        <span className="mr-1 text-neutral-400 dark:text-neutral-500">Lab only:</span>
        <Chip pressed={preview} onClick={() => setPreview(!preview)}>
          preview asleep
        </Chip>
      </ChipRow>
    </>
  )
}
