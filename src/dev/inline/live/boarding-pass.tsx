import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'

import { generator, hash } from '#/lib/seeded-random'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { idleAttr, useIdle } from './idle'
import { intro } from './intro'
import {
  Chip,
  ChipRow,
  LAND_AT,
  Rolling,
  clampedLeft,
  mono,
  useAfter,
  useCalm,
  useCanHover,
  useDepartureMono,
  useJakartaTime,
  useVisitorStamp,
} from './shared'

import './live-b.css'

// A tiny boarding pass before "Jakarta", from CGK to wherever the visitor's postmark says they
// are. Hovering the word (or the ticket) zooms into it: the little ticket itself flies up and
// grows into the whole pass, and shrinks home again on leaving.

const PASS = { width: 236, height: 108, tear: 166, band: 24, gap: 10 }
/** The little ticket's resting tilt, degrees. */
const TILT = -6

const mix = (from: number, to: number, t: number) => from + (to - from) * t
const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** Barcode bars, seeded by the visitor's ordinal or today's date, so each pass is its own. */
function Barcode({ seed }: { seed: string }) {
  const random = generator(hash(seed))
  const bars: { x: number; width: number }[] = []
  let x = 0
  while (x < 50) {
    const width = 0.6 + Math.floor(random() * 3) * 0.7
    bars.push({ x, width })
    x += width + 0.7 + Math.floor(random() * 2) * 0.8
  }
  return (
    <svg viewBox="0 0 52 20" className="block h-5 w-[52px]" aria-hidden="true">
      {bars.map((bar) => (
        <rect key={bar.x} x={bar.x} width={bar.width} height={20} fill="currentColor" />
      ))}
    </svg>
  )
}

/** The pass's outline: rounded corners, and a bite out of the top and bottom at the tear. */
const paperPath = (() => {
  const { width: w, height: h, tear: t } = PASS
  const r = 12
  const bite = 6
  return `M${r} 0H${t - bite}A${bite} ${bite} 0 0 0 ${t + bite} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${t + bite}A${bite} ${bite} 0 0 0 ${t - bite} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`
})()

function Plane({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M22 12c0 .9-1.3 1.5-3 1.5h-4.2l-4.3 6.5H8.3l2.2-6.5H6.2L4.3 16H2.5l1-4-1-4h1.8l1.9 2.5h4.3L8.3 4h2.2l4.3 6.5H19c1.7 0 3 .6 3 1.5Z"
      />
    </svg>
  )
}

/** The pass as an icon: the same paper, band, tear and bars, with blocks where the words go. */
function MiniPass({ id }: { id: string }) {
  const { width: w, height: h, band } = PASS
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block size-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-band`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#ff7a1a" />
          <stop offset="0.55" stopColor="#ff3d6e" />
          <stop offset="1" stopColor="#7b4dff" />
        </linearGradient>
        <clipPath id={`${id}-paper`}>
          <path d={paperPath} />
        </clipPath>
      </defs>
      <path d={paperPath} className="liveb-pass-paper" />
      <g clipPath={`url(#${id}-paper)`}>
        <rect width={w} height={band + 14} fill={`url(#${id}-band)`} />
      </g>
      <rect x={18} y={56} width={52} height={24} rx={7} className="liveb-pass-ink" />
      <circle cx={96} cy={68} r={9} fill="#ff3d6e" />
      <rect
        x={116}
        y={58}
        width={34}
        height={20}
        rx={7}
        className="liveb-pass-ink"
        opacity={0.55}
      />
      {[184, 198, 212].map((x) => (
        <rect key={x} x={x} y={52} width={8} height={40} rx={2} className="liveb-pass-ink" />
      ))}
      <path
        d={paperPath}
        fill="none"
        className="liveb-pass-edge"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/** The whole pass, laid out once at its full size. */
function FullPass({
  city,
  seed,
  date,
  clock,
  relative,
}: {
  city: string
  seed: string
  date: string
  clock: string
  relative: string
}) {
  const [hh = '--', mm = '--'] = clock.split(':')
  return (
    <span className="liveb-pass-full absolute inset-0 block text-left leading-none">
      <span className="liveb-pass-sheet absolute inset-0 block" />
      <span
        className="liveb-pass-band absolute inset-x-0 top-0 block"
        style={{ height: PASS.band }}
      >
        <span
          className={cn(
            'absolute inset-y-0 left-3.5 flex items-center gap-1.5 text-[9px] tracking-[0.1em] text-white',
            mono,
          )}
        >
          <Plane className="size-[11px]" />
          BOARDING PASS
        </span>
        <span
          className={cn(
            'absolute inset-y-0 right-2.5 flex items-center text-[8.5px] text-white',
            mono,
          )}
        >
          {date}
        </span>
      </span>
      <span
        className="absolute bottom-0 left-0 block px-3.5 pt-2.5"
        style={{ top: PASS.band, width: PASS.tear }}
      >
        <span className={cn('flex justify-between text-[8.5px] tracking-[0.08em]', mono)}>
          <span className="liveb-pass-faint">FROM</span>
          <span className="liveb-pass-faint">TO</span>
        </span>
        <span className="mt-1.5 flex items-center gap-1.5">
          <span className="text-[25px] font-extrabold tracking-[-0.01em]">CGK</span>
          <span className="liveb-pass-route relative mx-0.5 block h-px min-w-3 flex-1">
            <Plane className="liveb-pass-plane absolute top-1/2 left-1/2 size-3 -translate-1/2" />
          </span>
          <span
            className={cn(
              'max-w-[86px] truncate text-right font-extrabold tracking-[-0.01em]',
              city.length <= 3
                ? 'text-[25px]'
                : city.length <= 6
                  ? 'text-[17px]'
                  : city.length <= 9
                    ? 'text-[13px]'
                    : 'text-[10.5px]',
            )}
          >
            {city}
          </span>
        </span>
        <span
          className={cn('liveb-pass-foot absolute inset-x-3.5 bottom-2.5 block text-[9px]', mono)}
        >
          {hh}:<Rolling value={mm} /> WIB · {relative}
        </span>
      </span>
      <span
        className="liveb-pass-tear absolute block"
        style={{ left: PASS.tear, top: 10, bottom: 10 }}
      />
      <span
        className="absolute right-0 bottom-0 flex flex-col justify-between px-2.5 pt-2.5 pb-2.5"
        style={{ top: PASS.band, left: PASS.tear }}
      >
        <span>
          <span className={cn('liveb-pass-faint block text-[8.5px] tracking-[0.08em]', mono)}>
            SEAT
          </span>
          <span className="mt-1 block text-[15px] font-extrabold">1A</span>
        </span>
        <Barcode seed={seed} />
      </span>
    </span>
  )
}

export function BoardingPassDemo() {
  useDepartureMono()
  const id = useId().replaceAll(':', '')
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const time = useJakartaTime()
  const stamp = useVisitorStamp()
  const [previewCity, setPreviewCity] = useState(false)
  const [open, setOpen] = useState(false)
  // The flying pass shows from opening until it has shrunk home into the little ticket.
  const [shown, setShown] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const running = useIdle(anchor)
  const leave = useRef(0)

  // 0 is the ticket in the line, 1 the whole pass over the word.
  const progress = useMotionValue(0)
  const flight = useRef({ x: 0, y: 0, scale: 0.12 })
  // Where the little ticket sits in the line, which the flying pass starts from.
  const left = useMotionValue(0)
  const top = useMotionValue(0)
  const x = useTransform(progress, (p) => flight.current.x * p)
  const y = useTransform(progress, (p) => flight.current.y * p)
  const scale = useTransform(progress, (p) => mix(flight.current.scale, 1, p))
  const rotate = useTransform(progress, (p) => mix(TILT, 0, p))
  const detail = useTransform(progress, (p) => clamp((p - 0.12) / 0.38))
  const icon = useTransform(detail, (d) => 1 - d)

  useEffect(() => {
    const box = anchor.current
    const from = slot.current
    if (!box || !from) return
    if (open) {
      left.set(from.offsetLeft)
      top.set(from.offsetTop)
      flight.current = {
        x: clampedLeft(box, PASS.width) - from.offsetLeft,
        y: -(PASS.height + PASS.gap) - from.offsetTop,
        scale: from.offsetWidth / PASS.width,
      }
      // oxlint-disable-next-line react/set-state-in-effect -- the pass stays shown until it has shrunk home
      setShown(true)
    }
    if (calm) {
      progress.jump(open ? 1 : 0)
      if (!open) setShown(false)
      return
    }
    const run = animate(progress, open ? 1 : 0, toMotion(open ? swiftui.smooth : spring(0.36)))
    if (!open) void run.then(() => setShown(false))
    return () => run.stop()
  }, [open, calm, progress, left, top])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  useEffect(() => () => window.clearTimeout(leave.current), [])

  const city = previewCity ? 'BERLIN' : (stamp?.place.name.toUpperCase() ?? 'YOU')
  const seed = stamp ? `visitor-${stamp.index}` : (time?.dateLong ?? 'today')
  const span = time ? Math.abs(time.ahead) : 0
  const relative = !time
    ? ''
    : time.ahead === 0
      ? 'SAME TIME'
      : `${span}H ${time.ahead > 0 ? 'AHEAD' : 'BEHIND'}`
  const flying = shown && !calm

  return (
    <>
      <Lead>
        {intro.untilCity}
        <span
          ref={anchor}
          data-liveb-idle={idleAttr(running)}
          className="relative inline-block whitespace-nowrap"
          onPointerEnter={(event) => {
            if (event.pointerType !== 'mouse' || !canHover) return
            window.clearTimeout(leave.current)
            setOpen(true)
          }}
          onPointerLeave={(event) => {
            if (event.pointerType !== 'mouse' || !canHover) return
            window.clearTimeout(leave.current)
            leave.current = window.setTimeout(() => setOpen(false), 80)
          }}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Jakarta. A boarding pass from CGK Jakarta to ${city.toLowerCase()}: ${time?.h24 ?? ''} WIB, ${relative.toLowerCase()} for you`}
            className="cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
            onClick={(event) => {
              if (event.detail > 0 && canHover) return
              setOpen((was) => !was)
            }}
          >
            <span
              ref={slot}
              aria-hidden="true"
              className="relative mr-[0.32em] inline-block h-[0.8em] w-[1.75em] align-[-0.04em]"
            >
              <motion.span
                className="absolute inset-0 block"
                initial={false}
                animate={
                  landed || calm
                    ? { scale: 1, opacity: flying ? 0 : 1, y: 0 }
                    : { scale: 0.4, opacity: 0, y: -6 }
                }
                transition={
                  calm || shown
                    ? { duration: 0 }
                    : { ...toMotion(swiftui.bouncy), opacity: { duration: 0.15 } }
                }
              >
                <span className="liveb-pass-mini liveb-pass-rock block size-full">
                  <MiniPass id={`${id}-rest`} />
                </span>
              </motion.span>
            </span>
            Jakarta
          </button>
          <motion.span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute z-30 block origin-top-left',
              calm && 'transition-opacity duration-150',
            )}
            style={{
              left,
              top,
              width: PASS.width,
              height: PASS.height,
              x,
              y,
              scale,
              visibility: shown ? 'visible' : 'hidden',
              opacity: calm ? (open ? 1 : 0) : 1,
            }}
          >
            <motion.span className="liveb-pass-lift absolute inset-0 block" style={{ rotate }}>
              <motion.span className="absolute inset-0 block" style={{ opacity: detail }}>
                {time && (
                  <FullPass
                    city={city}
                    seed={seed}
                    date={time.stamp}
                    clock={time.h24}
                    relative={relative}
                  />
                )}
              </motion.span>
              <motion.span className="absolute inset-0 block" style={{ opacity: icon }}>
                <MiniPass id={`${id}-fly`} />
              </motion.span>
            </motion.span>
          </motion.span>
        </span>
        {intro.afterCity}
      </Lead>
      <ChipRow label="Lab only:">
        <Chip pressed={previewCity} onClick={() => setPreviewCity(!previewCity)}>
          preview city (Berlin)
        </Chip>
      </ChipRow>
    </>
  )
}
