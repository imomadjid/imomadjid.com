import { play } from 'cuelume'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { generator, hash } from '#/lib/seeded-random'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import {
  Chip,
  ChipRow,
  Rolling,
  clampedLeft,
  mono,
  useCalm,
  useCanHover,
  useDepartureMono,
  useJakartaTime,
  useVisitorStamp,
} from './shared'

// "Jakarta" with a boarding pass for its hover card: from CGK to wherever the visitor's postmark
// says they are. Its stub tears off and stays tucked after the word for the session.

const PASS = { width: 240, height: 92, stub: 0.7 }
const tornKey = 'inline-lab:live-boarding-pass-torn'

/** Barcode bars, seeded by the visitor's ordinal or today's date, so each pass is its own. */
function Barcode({ seed }: { seed: string }) {
  const random = generator(hash(seed))
  const bars: { x: number; width: number }[] = []
  let x = 0
  while (x < 52) {
    const width = 0.6 + Math.floor(random() * 3) * 0.7
    bars.push({ x, width })
    x += width + 0.7 + Math.floor(random() * 2) * 0.8
  }
  return (
    <svg viewBox="0 0 54 18" className="block h-[18px] w-[54px]" aria-hidden="true">
      {bars.map((bar) => (
        <rect key={bar.x} x={bar.x} width={bar.width} height={18} fill="currentColor" />
      ))}
    </svg>
  )
}

function Ticket() {
  return (
    <svg viewBox="0 0 14 10" className="block size-full" aria-hidden="true">
      <path
        d="M1.5 1h11a.5.5 0 0 1 .5.5V3.4a1.6 1.6 0 0 0 0 3.2v1.9a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V6.6a1.6 1.6 0 0 0 0-3.2V1.5a.5.5 0 0 1 .5-.5Z"
        className="live-pass-paper"
        strokeWidth={0.6}
        stroke="currentColor"
      />
      <path d="M4.5 3v4M6 3v4M7 3v4M8.8 3v4M10 3v4" stroke="currentColor" strokeWidth={0.6} />
    </svg>
  )
}

export function BoardingPassDemo() {
  useDepartureMono()
  const calm = useCalm()
  const canHover = useCanHover()
  const time = useJakartaTime()
  const stamp = useVisitorStamp()
  const [previewCity, setPreviewCity] = useState(false)
  const [open, setOpen] = useState(false)
  const [torn, setTorn] = useState(false)
  const [tucked, setTucked] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null)
  const [left, setLeft] = useState(0)
  const press = useRef(0)

  useEffect(() => {
    if (sessionStorage.getItem(tornKey) === '1') {
      // oxlint-disable-next-line react/set-state-in-effect -- sessionStorage exists only after mount
      setTorn(true)
      setTucked(true)
    }
  }, [])
  useEffect(() => {
    if (open) setLeft(clampedLeft(anchor.current, PASS.width))
  }, [open])

  const city = previewCity ? 'BERLIN' : (stamp?.place.name.toUpperCase() ?? 'YOU')
  const seed = stamp ? `visitor-${stamp.index}` : (time?.dateLong ?? 'today')
  const ahead = time ? Math.abs(time.ahead) : 0
  const relative = !time
    ? ''
    : time.ahead === 0
      ? 'SAME TIME'
      : `${ahead}H ${time.ahead > 0 ? 'AHEAD' : 'BEHIND'}`
  const [hh = '--', mm = '--'] = (time?.h24 ?? '').split(':')

  const tear = () => {
    if (torn) return
    play('select')
    setTorn(true)
    sessionStorage.setItem(tornKey, '1')
    window.setTimeout(() => setTucked(true), calm ? 0 : 650)
  }

  return (
    <>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in{' '}
        <span
          ref={anchor}
          className="relative inline-block whitespace-nowrap"
          onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setOpen(true)}
          onPointerLeave={(event) => event.pointerType === 'mouse' && canHover && setOpen(false)}
        >
          <button
            type="button"
            aria-expanded={open}
            aria-label={`Jakarta. A boarding pass from CGK Jakarta to ${city.toLowerCase()}`}
            className="cursor-default rounded-sm underline decoration-neutral-300 decoration-dotted underline-offset-[0.22em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:decoration-neutral-600"
            onFocus={() => setOpen(true)}
            onBlur={(event) => {
              if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) setOpen(false)
            }}
            onPointerDown={(event) => {
              if (event.pointerType !== 'touch') return
              press.current = window.setTimeout(() => setOpen(true), 350)
            }}
            onPointerUp={() => window.clearTimeout(press.current)}
            onClick={(event) => {
              if (event.detail > 0 && canHover) return
              setOpen((was) => !was)
            }}
          >
            Jakarta
          </button>
          {tucked && (
            <motion.span
              title="Your torn boarding-pass stub"
              className="ml-[0.2em] inline-block h-[0.65em] w-[0.9em] -rotate-6 align-[0.02em] text-neutral-400 dark:text-neutral-500"
              initial={calm ? false : { scale: 0.3, opacity: 0, y: -6 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={toMotion(swiftui.bouncy)}
            >
              <Ticket />
              <span className="sr-only">(your torn boarding-pass stub)</span>
            </motion.span>
          )}
          <AnimatePresence>
            {open && time && (
              <motion.span
                className={cn(
                  'live-pass-card absolute bottom-[calc(100%+6px)] z-30 block text-[11px] leading-[1.35] tracking-[0.02em]',
                  mono,
                )}
                style={{ left, width: PASS.width, height: PASS.height, originY: 1 }}
                initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={
                  calm ? { duration: 0.15 } : { ...toMotion(swiftui.smooth), delay: 0.08 }
                }
              >
                {/* The pass, its stub cut off along the perforation. */}
                <span
                  className="live-pass live-pass-main absolute inset-y-0 left-0 block overflow-hidden rounded-l-[10px] px-3 pt-3.5 pb-2.5"
                  style={{ width: PASS.width * PASS.stub }}
                >
                  <span className="live-pass-stripe absolute inset-x-0 top-0 block h-1" />
                  <span className="block text-neutral-400 dark:text-neutral-500">FROM</span>
                  <span className="block font-medium">CGK JAKARTA</span>
                  <span className="mt-0.5 block truncate">
                    <span className="text-neutral-400 dark:text-neutral-500">TO </span>
                    {city}
                  </span>
                  <span className="mt-1.5 block text-[10px] text-neutral-500 dark:text-neutral-400">
                    {hh}:<Rolling value={mm} /> UTC+7 · {relative}
                  </span>
                </span>
                <span
                  className="pointer-events-none absolute inset-y-[8px] block border-l border-dashed border-neutral-300 dark:border-neutral-600"
                  style={{ left: PASS.width * PASS.stub }}
                />
                {!torn || !tucked ? (
                  <motion.button
                    type="button"
                    aria-label="Tear off the stub"
                    disabled={torn}
                    className="live-pass live-pass-stub absolute inset-y-0 right-0 flex cursor-pointer flex-col justify-between rounded-r-[10px] px-2.5 pt-3.5 pb-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                    style={{
                      width: PASS.width * (1 - PASS.stub),
                      originX: 0,
                      originY: 0,
                    }}
                    animate={
                      torn
                        ? { y: 6, rotate: 8, opacity: calm ? 0 : [1, 1, 0] }
                        : { y: 0, rotate: 0, opacity: 1 }
                    }
                    transition={
                      torn ? { ...toMotion(swiftui.bouncy), opacity: { duration: 0.6 } } : undefined
                    }
                    onClick={tear}
                  >
                    <span className="live-pass-stripe absolute inset-x-0 top-0 block h-1" />
                    <span>
                      <span className="block text-neutral-400 dark:text-neutral-500">SEAT</span>
                      <span className="block font-medium">1A</span>
                    </span>
                    <Barcode seed={seed} />
                  </motion.button>
                ) : null}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
        engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <ChipRow label="Lab only:">
        <Chip pressed={previewCity} onClick={() => setPreviewCity(!previewCity)}>
          preview city (Berlin)
        </Chip>
        <Chip
          pressed={false}
          onClick={() => {
            sessionStorage.removeItem(tornKey)
            setTorn(false)
            setTucked(false)
          }}
        >
          reset stub
        </Chip>
      </ChipRow>
    </>
  )
}
