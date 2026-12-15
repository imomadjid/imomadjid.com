import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, companyLogos, labAsset } from '../kit'
import {
  GlassLayer,
  LAND_AT,
  clampedLeft,
  mono,
  useAfter,
  useCalm,
  useCanHover,
  useDepartureMono,
  useJakartaTime,
} from './shared'

// The US flag before "Americans" waves once; the word opens a card of where Jakarta's working day
// and the US team's overlap, scrubbable hour by hour.

// Placeholders until Imo confirms them.
const US_ZONE = 'America/New_York'
const US_LABEL = 'New York (ET)'
const WORK = { from: 9, to: 18 }

const hourIn = (zone: string, instant: number) =>
  Number(
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(
      instant,
    ),
  )
const clockIn = (zone: string, instant: number) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant)

/** The flag, in four vertical slices that wave one after another. */
function WavingFlag({ wave }: { wave: number }) {
  const src = labAsset('emoji/noto-flag-us-waved.svg')
  return (
    <span className="relative inline-block h-[1.05em] w-[1.05em] align-[-0.15em]">
      {[0, 1, 2, 3].map((slice) => (
        <img
          // A new wave restarts every slice's animation.
          key={`${wave}-${slice}`}
          src={src}
          alt=""
          draggable={false}
          className={cn(
            'live-flag absolute inset-0 size-full select-none',
            wave > 0 && 'live-flag-wave',
          )}
          style={{
            clipPath: `inset(0 ${(3 - slice) * 25}% 0 ${slice * 25}%)`,
            animationDelay: `${slice * 90}ms`,
          }}
        />
      ))}
    </span>
  )
}

const TICK = 9
const LABEL = 98
const CARD_WIDTH = LABEL + 24 * TICK + 24

function Bars({ now }: { now: number }) {
  useDepartureMono()
  const calm = useCalm()
  // Jakarta's day, hour by hour, and the same instants in the US.
  const midnight = useMemo(() => {
    const local = new Date(now + 7 * 3_600_000)
    return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 7 * 3_600_000
  }, [now])
  const slots = Array.from({ length: 24 }, (_, hour) => {
    const instant = midnight + hour * 3_600_000
    const us = hourIn(US_ZONE, instant)
    const here = hour >= WORK.from && hour < WORK.to
    const there = us >= WORK.from && us < WORK.to
    return { hour, us, here, there, both: here && there }
  })
  const overlap = slots.filter((slot) => slot.both).length
  const nowX = ((now - midnight) / 86_400_000) * 24 * TICK
  const [scrub, setScrub] = useState<number | null>(null)
  const track = useRef<HTMLSpanElement>(null)
  const at = scrub ?? nowX
  const instant = midnight + (at / (24 * TICK)) * 86_400_000

  const onMove = (event: ReactPointerEvent) => {
    const box = track.current?.getBoundingClientRect()
    if (!box) return
    setScrub(Math.max(0, Math.min(24 * TICK - 0.01, event.clientX - box.left)))
  }

  const row = (
    label: string,
    lit: (slot: (typeof slots)[number]) => boolean,
    hourOf: (slot: (typeof slots)[number]) => number,
  ) => (
    <span className="flex items-center">
      <span className="w-[98px] shrink-0 truncate text-[12px] text-neutral-500 dark:text-neutral-400">
        {label}
      </span>
      <span className="flex">
        {slots.map((slot) => (
          <span
            key={slot.hour}
            className={cn(
              'relative flex h-5 items-center justify-center',
              slot.both && 'bg-emerald-500/20',
            )}
            style={{ width: TICK }}
          >
            <span
              className={cn(
                'block h-3 w-[3px] rounded-full',
                lit(slot)
                  ? 'bg-neutral-500 dark:bg-neutral-400'
                  : 'bg-neutral-300 dark:bg-neutral-700',
                hourOf(slot) === 0 && 'h-4',
                Math.floor(at / TICK) === slot.hour && 'bg-neutral-900! dark:bg-neutral-100!',
              )}
            />
          </span>
        ))}
      </span>
    </span>
  )

  return (
    <span className="relative block" onPointerMove={onMove} onPointerLeave={() => setScrub(null)}>
      <span
        ref={track}
        className="absolute top-0 bottom-6 block"
        style={{ left: LABEL, width: 24 * TICK }}
      >
        <motion.span
          className="absolute top-0 bottom-0 block w-px bg-neutral-900/70 dark:bg-neutral-100/70"
          initial={calm ? false : { left: 0, opacity: 0 }}
          animate={{ left: at, opacity: 1 }}
          transition={scrub === null ? toMotion(swiftui.smooth) : { duration: 0 }}
        >
          <span className="absolute -top-1 left-1/2 block size-1.5 -translate-x-1/2 rounded-full bg-neutral-900 dark:bg-neutral-100" />
        </motion.span>
      </span>
      {row(
        'Jakarta (WIB)',
        (slot) => slot.here,
        (slot) => slot.hour,
      )}
      {row(
        US_LABEL,
        (slot) => slot.there,
        (slot) => slot.us,
      )}
      <span
        className={cn(
          'mt-1.5 flex h-4 items-center justify-between text-[11px] leading-none text-neutral-500 dark:text-neutral-400',
          mono,
        )}
      >
        <span>
          {clockIn('Asia/Jakarta', instant)} WIB · {clockIn(US_ZONE, instant)} ET
        </span>
        <span className="text-neutral-400 dark:text-neutral-500">
          {overlap ? `${overlap}h overlap` : 'no overlap, 9 to 6'}
        </span>
      </span>
    </span>
  )
}

export function OverlapDemo() {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const time = useJakartaTime()
  const [wave, setWave] = useState(0)
  const [open, setOpen] = useState(false)
  const intent = useRef(0)
  const anchor = useRef<HTMLSpanElement>(null)
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (open) setLeft(clampedLeft(anchor.current, CARD_WIDTH))
  }, [open])

  const hover = (next: boolean, delay: number) => {
    window.clearTimeout(intent.current)
    intent.current = window.setTimeout(() => setOpen(next), delay)
  }

  return (
    <Para>
      I’m a software engineer at{' '}
      <LinkButton href="https://docdraft.ai" logoSrc={companyLogos.docdraft}>
        DocDraft
      </LinkButton>
      , building experiences that help{' '}
      <span
        ref={anchor}
        className="relative inline-block whitespace-nowrap"
        onPointerLeave={(event) => event.pointerType === 'mouse' && hover(false, 120)}
      >
        <span
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse' && !calm) setWave((count) => count + 1)
          }}
        >
          <WavingFlag wave={Math.max(wave, landed && !calm ? 1 : 0)} />
        </span>{' '}
        <button
          type="button"
          aria-expanded={open}
          aria-label="Americans: where our working days overlap"
          className="cursor-default rounded-sm underline decoration-neutral-300 decoration-dotted underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:decoration-neutral-600"
          onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && hover(true, 150)}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onClick={(event) => {
            if (event.detail > 0 && canHover) return
            setOpen((was) => !was)
          }}
        >
          Americans
        </button>
        <AnimatePresence>
          {open && time && (
            <motion.span
              className="absolute bottom-[calc(100%+6px)] isolate z-30 block rounded-2xl p-3 pt-2.5 whitespace-normal"
              initial={{ opacity: 0, y: 4, scale: calm ? 1 : 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: calm ? 0 : 3, transition: { duration: 0.12 } }}
              transition={calm ? { duration: 0.15 } : toMotion(swiftui.smooth)}
              style={{ originY: 1, left, width: CARD_WIDTH }}
              onPointerEnter={() => window.clearTimeout(intent.current)}
            >
              <GlassLayer className="bg-surface-1/85 glass-card backdrop-blur-xl" />
              <span className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[13px] font-medium text-neutral-800 dark:text-neutral-100">
                  Where our days overlap
                </span>
                <span className="text-[11px] text-amber-600 dark:text-amber-400">placeholder</span>
              </span>
              <Bars now={time.now.getTime()} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>{' '}
      through high-stress, anxious legal situations. Before that, I was a UX engineer at{' '}
      <LinkButton href="https://meeting.ai" logoSrc={companyLogos.meetingAi}>
        Meeting.ai
      </LinkButton>
      , where I designed and built apps across web and mobile that use AI before, during, and after
      meetings.
    </Para>
  )
}
