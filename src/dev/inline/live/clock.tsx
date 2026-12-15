import { play } from 'cuelume'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import {
  Chip,
  GlassLayer,
  LAND_AT,
  PreviewAsleep,
  Rolling,
  figures,
  relativeToYou,
  sunPosition,
  useAfter,
  useAsleep,
  useCalm,
  useJakartaTime,
} from './shared'
import type { JakartaTime } from './shared'

// The plainest idea, but alive: Jakarta's time in the sentence, and what it means for you.

// Hung from the time's start rather than centred on it: the time often opens a line, where a
// centred tip ran out of the column.
function Tip({ shown, children }: { shown: boolean; children: React.ReactNode }) {
  return (
    <span
      role="tooltip"
      className={cn(
        'pointer-events-none absolute bottom-[calc(100%+4px)] left-0 isolate z-30 rounded-full px-2.5 py-1 text-[12px] leading-4 whitespace-nowrap text-neutral-600 transition-[opacity,translate] duration-150 dark:text-neutral-300',
        shown ? 'opacity-100' : 'translate-y-0.5 opacity-0',
      )}
    >
      <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
      {children}
    </span>
  )
}

/** The arc over "Jakarta": sunrise on the left, sunset on the right, the sun where it is now. */
function SunArc({ time, shown }: { time: JakartaTime; shown: boolean }) {
  const calm = useCalm()
  const sun = sunPosition(time.now)
  const now = time.now.getTime()
  const day = now >= sun.sunrise.getTime() && now <= sun.sunset.getTime()
  // By night the crescent crosses the same arc from sunset to the next sunrise.
  const fraction = day
    ? (now - sun.sunrise.getTime()) / (sun.sunset.getTime() - sun.sunrise.getTime())
    : ((now - sun.sunset.getTime() + 86_400_000) % 86_400_000) /
      (86_400_000 - (sun.sunset.getTime() - sun.sunrise.getTime()))
  const along = useMotionValue(0)
  const x = useTransform(along, (t) => 11 - 9 * Math.cos(Math.PI * t))
  const y = useTransform(along, (t) => 11 - 9 * Math.sin(Math.PI * t))
  useEffect(() => {
    if (!shown) {
      along.jump(0)
      return
    }
    if (calm) {
      along.jump(fraction)
      return
    }
    const run = animate(along, fraction, { ...toMotion(swiftui.smooth), delay: 0.3 })
    return () => run.stop()
  }, [shown, calm, fraction, along])
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 22 12"
      className={cn(
        'pointer-events-none absolute bottom-[calc(100%-0.35em)] left-1/2 h-3 w-[22px] -translate-x-1/2 overflow-visible transition-opacity duration-150',
        shown ? 'opacity-100' : 'opacity-0',
      )}
    >
      <motion.path
        d="M2 11 A9 9 0 0 1 20 11"
        fill="none"
        strokeWidth={0.75}
        className="stroke-neutral-300 dark:stroke-neutral-600"
        initial={false}
        animate={{ pathLength: shown ? 1 : 0 }}
        transition={{ duration: calm || !shown ? 0 : 0.3, ease: 'easeOut' }}
      />
      {day ? (
        <motion.circle r={2} cx={x} cy={y} className="fill-amber-400" />
      ) : (
        <motion.g style={{ x, y }}>
          <path
            d="M1.2 -1.6 A2 2 0 1 0 1.2 1.6 A1.6 1.6 0 1 1 1.2 -1.6Z"
            className="fill-indigo-300 dark:fill-indigo-200"
          />
        </motion.g>
      )}
    </svg>
  )
}

export function ClockDemo() {
  const time = useJakartaTime()
  const landed = useAfter(LAND_AT)
  const [twentyFour, setTwentyFour] = useState(false)
  const [arc, setArc] = useState(false)
  const [preview, setPreview] = useState(false)
  const asleep = useAsleep(preview)
  const [tip, setTip] = useState(false)
  const [overCity, setOverCity] = useState(false)

  const clock = time ? (twentyFour ? time.h24 : time.h12) : ''
  const [hm = '', meridiem = ''] = clock.split(' ')
  const [hours = '', minutes = ''] = hm.split(':')
  const shown = landed && time !== null

  return (
    <>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in{' '}
        <span
          className="relative inline-block"
          onPointerEnter={() => setOverCity(true)}
          onPointerLeave={() => setOverCity(false)}
        >
          Jakarta
          {arc && time && <SunArc time={time} shown={overCity} />}
        </span>
        {time && (
          <>
            , where it’s{' '}
            <span className="whitespace-nowrap">
              <button
                type="button"
                aria-label={`Jakarta ${time.h12}, you ${time.yours12}`}
                className={cn(
                  'relative inline-block cursor-default rounded-sm font-medium text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-100',
                  figures,
                )}
                onPointerEnter={() => setTip(true)}
                onPointerLeave={() => setTip(false)}
                onFocus={() => setTip(true)}
                onBlur={() => setTip(false)}
              >
                <span aria-hidden="true">
                  <Rolling value={shown ? hours : '--'} />
                  <span className="live-colon">:</span>
                  <Rolling value={shown ? minutes : '--'} />
                  {meridiem && (
                    <>
                      {' '}
                      <Rolling value={meridiem} />
                    </>
                  )}
                  {asleep && <span className="font-normal text-neutral-400"> · asleep</span>}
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
                className="cursor-pointer rounded-sm text-neutral-400 transition-colors hover:text-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-500 dark:hover:text-neutral-400"
                onClick={() => {
                  play('toggle', { direction: twentyFour ? 'back' : 'forward' })
                  setTwentyFour((was) => !was)
                }}
              >
                {relativeToYou(time)}
              </button>
              ,
            </span>
          </>
        )}
        {!time && ','} but in the fast-paced, messy world of tech we’re in, I like to think my love
        for design, engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <PreviewAsleep value={preview} onChange={setPreview}>
        <span className="mx-1 text-neutral-300 dark:text-neutral-700">|</span>
        <Chip pressed={arc} onClick={() => setArc((was) => !was)}>
          arc over Jakarta
        </Chip>
      </PreviewAsleep>
    </>
  )
}
