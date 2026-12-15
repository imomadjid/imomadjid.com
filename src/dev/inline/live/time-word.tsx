import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import {
  Chip,
  ChipRow,
  LAND_AT,
  Rolling,
  bandOf,
  jakartaAt,
  mono,
  sunPosition,
  useAfter,
  useAsleep,
  useCalm,
  useDepartureMono,
  useJakartaTime,
} from './shared'
import type { Band } from './shared'

// The time of day in Jakarta, as a word painted in its sky: the only colour in the paragraph.

const paints = {
  dawn: ['oklch(0.7 0.15 10)', 'oklch(0.8 0.12 50)'],
  morning: ['oklch(0.84 0.15 95)', 'oklch(0.74 0.12 232)'],
  midday: ['oklch(0.72 0.14 238)', 'oklch(0.78 0.12 200)'],
  afternoon: ['oklch(0.78 0.15 80)', 'oklch(0.72 0.13 235)'],
  'golden hour': ['oklch(0.78 0.16 72)', 'oklch(0.7 0.18 45)'],
  evening: ['oklch(0.7 0.16 25)', 'oklch(0.6 0.17 300)'],
  night: ['oklch(0.52 0.17 275)', 'oklch(0.6 0.17 302)'],
} satisfies Record<Band, [string, string]>

/** A sun or a crescent, code-drawn, 0.7em. */
function SkyGlyph({ sun }: { sun: boolean }) {
  return (
    <svg viewBox="0 0 12 12" className="block size-[0.7em] overflow-visible" aria-hidden="true">
      {sun ? (
        <g className="text-amber-400">
          <circle cx={6} cy={6} r={2.6} fill="currentColor" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line
              key={angle}
              x1={6}
              y1={1}
              x2={6}
              y2={2.2}
              stroke="currentColor"
              strokeWidth={1}
              strokeLinecap="round"
              transform={`rotate(${angle} 6 6)`}
            />
          ))}
        </g>
      ) : (
        <path
          d="M9.8 8.4A4.6 4.6 0 1 1 5.2 1.4a3.6 3.6 0 0 0 4.6 7z"
          className="fill-indigo-400 dark:fill-indigo-300"
        />
      )}
    </svg>
  )
}

export function TimeWordDemo() {
  useDepartureMono()
  const calm = useCalm()
  const landed = useAfter(LAND_AT)
  const [preview, setPreview] = useState(false)
  const asleep = useAsleep(preview)
  const [scrub, setScrub] = useState(0)
  const [scrubbing, setScrubbing] = useState(false)
  const time = useJakartaTime(scrub)
  const [hover, setHover] = useState(false)
  const timer = useRef(0)

  // Run the clock through a whole day, an hour a beat, then back to now.
  useEffect(() => {
    if (!scrubbing) return
    let hour = 0
    const step = () => {
      hour += 1
      setScrub(hour % 24)
      if (hour >= 24) {
        setScrubbing(false)
        return
      }
      timer.current = window.setTimeout(step, 420)
    }
    timer.current = window.setTimeout(step, 120)
    return () => window.clearTimeout(timer.current)
  }, [scrubbing])

  if (!time)
    return (
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
        of tech we’re in, I like to think my love for design, engineering, and product makes me
        worthy of being called a design engineer.
      </Lead>
    )

  const band: Band = asleep ? 'night' : bandOf(time.now)
  const word = asleep ? 'night (I’m asleep)' : band
  const [from, to] = paints[band]
  const sun = sunPosition(time.now).elevation > -0.8

  return (
    <>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta, where it’s{' '}
        <span
          // The word is the hover target: a quiet aside, not a control.
          className="relative inline-block font-medium"
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => setHover(false)}
        >
          <span
            className={cn('live-tod', landed && !calm && 'live-tod-sweep')}
            // SAFETY: CSSProperties has no index for custom properties; both are colours.
            style={{ '--live-tod-a': from, '--live-tod-b': to } as CSSProperties}
          >
            <Rolling value={word} duration={480} />
          </span>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[calc(100%-0.45em)] left-0 flex items-center gap-1"
            initial={false}
            animate={hover ? { opacity: 1, y: -4 } : { opacity: 0, y: 2 }}
            transition={hover ? toMotion(swiftui.bouncy) : { duration: 0.12 }}
          >
            <SkyGlyph sun={sun} />
            <span
              className={cn(
                'text-[11px] leading-none font-normal whitespace-nowrap text-neutral-500 dark:text-neutral-400',
                mono,
              )}
            >
              {jakartaAt(time.now).h24} WIB
            </span>
          </motion.span>
        </span>{' '}
        as you read this, but in the fast-paced, messy world of tech we’re in, I like to think my
        love for design, engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <ChipRow label="Lab only:">
        <Chip
          pressed={scrubbing}
          onClick={() => {
            if (scrubbing) {
              setScrubbing(false)
              setScrub(0)
            } else setScrubbing(true)
          }}
        >
          preview: scrub hour {scrub ? `(+${scrub}h)` : ''}
        </Chip>
        <Chip pressed={preview} onClick={() => setPreview(!preview)}>
          preview asleep
        </Chip>
      </ChipRow>
    </>
  )
}
