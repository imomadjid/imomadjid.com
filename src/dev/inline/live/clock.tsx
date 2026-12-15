import { play } from 'cuelume'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { idleAttr, useIdle } from './idle'
import { intro } from './intro'
import {
  ChoiceChips,
  GlassLayer,
  LAND_AT,
  Rolling,
  figures,
  relativeToYou,
  sunPosition,
  useAfter,
  useCalm,
  useCanHover,
  useJakartaTime,
} from './shared'
import type { JakartaTime } from './shared'

import './live-b.css'

// The plainest idea, but alive: a little watch in the sentence keeping Jakarta's time, its second
// hand sweeping, with the time beside it and what that means for you. Its dial is amber while the
// sun is up over Jakarta and indigo once it has set.

// Hung from the time's start rather than centred on it: the time often opens a line, where a
// centred tip ran out of the column.
function Tip({ shown, children }: { shown: boolean; children: React.ReactNode }) {
  return (
    <span
      role="tooltip"
      className={cn(
        'pointer-events-none absolute bottom-[calc(100%+6px)] left-0 isolate z-30 rounded-full px-2.5 py-1 text-[12px] leading-4 font-normal whitespace-nowrap text-neutral-600 transition-[opacity,translate] duration-150 dark:text-neutral-300',
        shown ? 'opacity-100' : 'translate-y-0.5 opacity-0',
      )}
    >
      <GlassLayer className="bg-surface-1/95 backdrop-blur-md" />
      {children}
    </span>
  )
}

const ticks = Array.from({ length: 12 }, (_, index) => index * 30)

/** The watch: a steel bezel, a dial for day or night, and hands at Jakarta's time. */
function Dial({ time, day, running }: { time: JakartaTime; day: boolean; running: boolean }) {
  const id = useId().replaceAll(':', '')
  const calm = useCalm()
  // The second hand sweeps on a CSS loop set off at the true second. Paused off screen it would
  // fall behind, so it starts again from the true second each time it comes back.
  const [sweepFrom, setSweepFrom] = useState(() => Date.now())
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- re-reads the wall clock as the sweep resumes
    if (running) setSweepFrom(Date.now())
  }, [running])
  // Angles that only ever grow, so a hand passing twelve turns on, not back round the dial.
  // Jakarta is a whole seven hours off UTC, so its minutes are UTC's.
  const minutes = Math.floor(time.now.getTime() / 60_000)
  const minute = minutes * 6
  const hour = (minutes + 7 * 60) * 0.5
  return (
    <svg
      viewBox="0 0 40 40"
      className="liveb-dial block size-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-bezel`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#d5d7df" />
          <stop offset="1" stopColor="#8f93a3" />
        </linearGradient>
        <radialGradient id={`${id}-day`} cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffe14d" />
          <stop offset="0.6" stopColor="#ffb80a" />
          <stop offset="1" stopColor="#ff8a00" />
        </radialGradient>
        <radialGradient id={`${id}-night`} cx="0.5" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#4a46c8" />
          <stop offset="0.6" stopColor="#27218a" />
          <stop offset="1" stopColor="#120f52" />
        </radialGradient>
      </defs>
      <circle cx={20} cy={20} r={19.6} fill={`url(#${id}-bezel)`} />
      <circle cx={20} cy={20} r={19.6} fill="none" className="liveb-dial-edge" strokeWidth={0.8} />
      <circle cx={20} cy={20} r={16.6} fill={`url(#${id}-${day ? 'day' : 'night'})`} />
      <circle cx={20} cy={20} r={16.6} fill="none" stroke="rgb(0 0 0 / 0.28)" strokeWidth={0.8} />
      <g className={day ? 'liveb-dial-day' : 'liveb-dial-night'}>
        {ticks.map((angle) => (
          <line
            key={angle}
            x1={20}
            x2={20}
            y1={5.6}
            y2={angle % 90 ? 7.6 : 9.2}
            strokeWidth={angle % 90 ? 1.1 : 2}
            strokeLinecap="round"
            className="liveb-dial-tick"
            transform={`rotate(${angle} 20 20)`}
          />
        ))}
        <line
          x1={20}
          x2={20}
          y1={21.5}
          y2={11.5}
          strokeWidth={3.2}
          strokeLinecap="round"
          className="liveb-dial-hand"
          style={{ rotate: `${hour}deg` }}
        />
        <line
          x1={20}
          x2={20}
          y1={21.5}
          y2={6.8}
          strokeWidth={2.2}
          strokeLinecap="round"
          className="liveb-dial-hand"
          style={{ rotate: `${minute}deg` }}
        />
        {!calm && (
          <line
            key={sweepFrom}
            x1={20}
            x2={20}
            y1={24.5}
            y2={5.6}
            strokeWidth={1}
            strokeLinecap="round"
            className="liveb-dial-second"
            style={{ animationDelay: `${(-((sweepFrom / 1000) % 60)).toFixed(2)}s` }}
          />
        )}
        <circle cx={20} cy={20} r={1.9} className="liveb-dial-cap" />
      </g>
      {/* The crystal's gloss. */}
      <path
        d="M6.4 16.5A14.4 14.4 0 0 1 33.6 16.5A22 22 0 0 0 6.4 16.5Z"
        fill="white"
        opacity={0.26}
      />
    </svg>
  )
}

const previews = ['now', 'noon', 'midnight'] as const
type Preview = (typeof previews)[number]

/** Hours from now to the lab's preview: just past noon or midnight on Jakarta's clock. */
function previewShift(preview: Preview, now: number) {
  if (preview === 'now') return 0
  const minuteOfDay = (((Math.floor(now / 60_000) + 7 * 60) % 1440) + 1440) % 1440
  const target = preview === 'noon' ? 12 * 60 + 5 : 5
  return (target - minuteOfDay) / 60
}

export function ClockDemo() {
  const calm = useCalm()
  const canHover = useCanHover()
  const [preview, setPreview] = useState<Preview>('now')
  const real = useJakartaTime()
  const time = useJakartaTime(real ? previewShift(preview, real.now.getTime()) : 0)
  const landed = useAfter(LAND_AT)
  const [twentyFour, setTwentyFour] = useState(false)
  const [tip, setTip] = useState(false)
  const watch = useRef<HTMLButtonElement>(null)
  const running = useIdle(watch)

  if (!time)
    return (
      <Lead>
        {intro.untilCity}Jakarta{intro.afterCity}
      </Lead>
    )

  const clock = twentyFour ? time.h24 : time.h12
  const [hm = '', meridiem = ''] = clock.split(' ')
  const [hours = '', minutes = ''] = hm.split(':')
  const shown = landed || calm
  const day = sunPosition(time.now).elevation > -0.8

  return (
    <>
      <Lead>
        {intro.untilCity}Jakarta, where it’s{' '}
        <span className="whitespace-nowrap">
          <button
            ref={watch}
            type="button"
            data-liveb-idle={idleAttr(running)}
            aria-label={`Jakarta ${time.h12}, you ${time.yours12}`}
            className={cn(
              'relative inline-block cursor-default rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
              figures,
            )}
            onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setTip(true)}
            onPointerLeave={() => setTip(false)}
            onFocus={(event) => event.currentTarget.matches(':focus-visible') && setTip(true)}
            onBlur={() => setTip(false)}
            onClick={(event) => {
              if (event.detail > 0 && canHover) return
              setTip((was) => !was)
            }}
          >
            {/* One em tall, so the watch, a little taller than the text, can't change the line. */}
            <span
              aria-hidden="true"
              className="relative mr-[0.28em] inline-block h-[1em] w-[1.24em]"
            >
              <motion.span
                className="absolute top-[calc(50%-0.07em)] left-1/2 block size-[1.3em] -translate-1/2"
                initial={false}
                animate={
                  shown
                    ? { scale: tip ? 1.16 : 1, opacity: 1, rotate: 0 }
                    : { scale: 0.3, opacity: 0, rotate: -40 }
                }
                transition={calm ? { duration: 0 } : toMotion(swiftui.bouncy)}
              >
                <Dial key={preview} time={time} day={day} running={running} />
              </motion.span>
            </span>
            <span aria-hidden="true">
              <Rolling value={shown ? hours : ''} values={[hours]} />
              <span className="live-colon">:</span>
              <Rolling value={shown ? minutes : ''} values={[minutes]} />
              {meridiem && (
                <>
                  {' '}
                  <Rolling value={shown ? meridiem : ''} values={[meridiem]} />
                </>
              )}
            </span>
            <Tip shown={tip}>
              Jakarta {twentyFour ? time.h24 : time.h12} · You{' '}
              {twentyFour ? time.yours24 : time.yours12}
            </Tip>
          </button>
          ,
        </span>{' '}
        <span className="whitespace-nowrap">
          <button
            type="button"
            title={twentyFour ? 'Show 12-hour time' : 'Show 24-hour time'}
            className="cursor-pointer rounded-sm text-neutral-500 transition-colors hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-400 dark:hover:text-neutral-200"
            onClick={() => {
              play('toggle', { direction: twentyFour ? 'back' : 'forward' })
              setTwentyFour((was) => !was)
            }}
          >
            {relativeToYou(time)}
          </button>
        </span>
        {intro.afterCity}
      </Lead>
      <ChoiceChips label="Lab only:" options={previews} value={preview} onChange={setPreview} />
    </>
  )
}
