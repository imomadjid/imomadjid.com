import { play } from 'cuelume'
import { AnimatePresence, motion, useMotionValue } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { springOf } from '#/lib/flight-springs'
import { spring, swiftui, toMotion } from '#/lib/transition'

import { Para } from '../kit'
import { Pill, PillLogo, mono, relRect, useCalm, useHoverCard, useMono } from './shared'

// Hovering a pill drops an employee badge on a lanyard from it. It swings on its strap until
// still; flick it with the pointer.

type Job = 'docdraft' | 'meetingAi'

const badges = {
  docdraft: { role: ['Software', 'engineer'], status: 'NOW' },
  meetingAi: { role: ['UX', 'engineer'], status: 'FORMER' },
} satisfies Record<Job, { role: [string, string]; status: string }>

const STRAP = 28
// The pendulum: response 0.6 s, bounce 0.35.
const swing = springOf(spring(0.6, 0.35))

function Badge({ job, calm, onFlick }: { job: Job; calm: boolean; onFlick: (vx: number) => void }) {
  const last = useRef<{ x: number; t: number } | null>(null)
  const { role, status } = badges[job]
  const move = (event: ReactPointerEvent) => {
    const now = performance.now()
    const prev = last.current
    last.current = { x: event.clientX, t: now }
    if (!prev || now - prev.t > 80 || calm) return
    onFlick((event.clientX - prev.x) / Math.max(8, now - prev.t))
  }
  return (
    <button
      type="button"
      aria-label={`Imo’s ${job === 'docdraft' ? 'DocDraft' : 'Meeting.ai'} badge`}
      onPointerMove={move}
      onPointerLeave={() => {
        last.current = null
      }}
      onClick={() => play('select')}
      className="relative flex h-[100px] w-[72px] cursor-grab flex-col items-center rounded-[6px] bg-white text-neutral-900 ring-[0.5px] ring-black/15 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring active:cursor-grabbing"
    >
      {/* The punched slot the clip goes through. */}
      <span className="mt-[5px] h-[3px] w-[14px] rounded-full bg-neutral-200 shadow-[inset_0_0.5px_1px_rgb(0_0_0/0.35)]" />
      <PillLogo company={job} className="absolute top-1 left-1 size-3 dark:invert-0" />
      <img
        src="/images/imo-avatar.webp"
        alt=""
        width={28}
        height={28}
        draggable={false}
        className="mt-[5px] size-7 rounded-full object-cover ring-[0.5px] ring-black/10"
      />
      <span className="mt-[3px] text-[13px] leading-4 font-semibold">Imo</span>
      <span
        className={`${mono} mt-px text-center text-[9px] leading-[10px] tracking-[0.02em] text-neutral-500 uppercase`}
      >
        {role[0]}
        <br />
        {role[1]}
      </span>
      <span
        className={`${mono} absolute inset-x-0 bottom-0 flex h-[15px] items-center justify-center rounded-b-[6px] bg-neutral-900 text-[9px] tracking-[0.12em] text-white`}
      >
        {status}
      </span>
    </button>
  )
}

function Lanyard({ job, calm }: { job: Job; calm: boolean }) {
  const angle = useMotionValue(0)
  const velocity = useRef(calm ? 0 : (job === 'docdraft' ? 1 : -1) * 70)
  const raf = useRef(0)

  const run = useCallback(() => {
    cancelAnimationFrame(raf.current)
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const { omega, zeta } = swing
      let theta = angle.get()
      for (let done = 0; done < dt; done += 1 / 240) {
        const h = Math.min(1 / 240, dt - done)
        velocity.current += (-omega * omega * theta - 2 * zeta * omega * velocity.current) * h
        theta += velocity.current * h
      }
      angle.set(theta)
      if (Math.abs(theta) < 0.02 && Math.abs(velocity.current) < 0.2) {
        angle.set(0)
        velocity.current = 0
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }, [angle])

  // It catches on the strap a moment into its fall and swings from there.
  useEffect(() => {
    if (calm) return
    const timer = setTimeout(run, 120)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf.current)
    }
  }, [calm, run])

  const flick = (vx: number) => {
    // A flick's sideways speed, in px/ms, becomes angular speed about the strap's top.
    velocity.current = Math.max(-260, Math.min(260, velocity.current + vx * 55))
    run()
  }

  return (
    <motion.div className="flex flex-col items-center" style={{ rotate: angle, originY: 0 }}>
      <span className="h-[28px] w-[1.5px] rounded-full bg-neutral-400 dark:bg-neutral-500" />
      {/* The clip. */}
      <span className="-mt-px h-[9px] w-[7px] rounded-[2px] bg-linear-to-b from-neutral-300 to-neutral-400 ring-[0.5px] ring-black/20 dark:from-neutral-400 dark:to-neutral-500" />
      <span className="-mt-[3px]">
        <Badge job={job} calm={calm} onFlick={flick} />
      </span>
    </motion.div>
  )
}

export function LanyardBadge() {
  useMono()
  const calm = useCalm()
  const frame = useRef<HTMLDivElement>(null)
  const hover = useHoverCard<Job>({ openDelay: 120, closeDelay: 140 })
  const [hang, setHang] = useState<{ job: Job; x: number; y: number } | null>(null)

  useLayoutEffect(() => {
    if (!hover.open || !hover.key || !hover.anchorEl || !frame.current) {
      setHang(null)
      return
    }
    const rect = relRect(hover.anchorEl, frame.current)
    setHang({ job: hover.key, x: rect.x + rect.w / 2, y: rect.y + rect.h - 3 })
  }, [hover.open, hover.key, hover.anchorEl])

  return (
    <div ref={frame} className="relative">
      <Para>
        I’m a software engineer at <Pill company="docdraft" {...hover.anchor('docdraft')} />,
        building experiences that help Americans through high-stress, anxious legal situations.
        Before that, I was a UX engineer at{' '}
        <Pill company="meetingAi" {...hover.anchor('meetingAi')} />, where I designed and built apps
        across web and mobile that use AI before, during, and after meetings.
      </Para>
      <AnimatePresence>
        {hang && (
          <motion.div
            key={hang.job}
            {...hover.card}
            className="work-lanyard-shadow absolute z-30 -translate-x-1/2"
            style={{ left: hang.x, top: hang.y }}
            initial={calm ? { opacity: 0 } : { opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              calm
                ? { opacity: 0, transition: { duration: 0.15 } }
                : {
                    opacity: 0,
                    y: -(STRAP + 40),
                    // Reeled in on .smooth, a little slower than the drop.
                    transition: {
                      y: toMotion(swiftui.smooth),
                      opacity: { duration: 0.25, delay: 0.1 },
                    },
                  }
            }
            transition={
              calm
                ? { duration: 0.15 }
                : {
                    y: toMotion(spring(0.3, 0.2)),
                    opacity: { duration: 0.12 },
                  }
            }
          >
            <Lanyard job={hang.job} calm={calm} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
