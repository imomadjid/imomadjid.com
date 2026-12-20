import { IconRefresh } from '@tabler/icons-react'
import { useRef, useState } from 'react'

import { spring } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, Pill, Segmented, guide, ink, useFigureClock, useReducedMotionLive } from './kit'
import { at } from './spring-math'

const speeds = [
  { value: '1', label: '1x' },
  { value: '0.5', label: '½x' },
  { value: '0.25', label: '¼x' },
] as const

type Speed = (typeof speeds)[number]['value']

const tagClass =
  'absolute top-3 left-3 rounded-full bg-black/6 px-2.5 py-0.5 text-xs font-medium text-neutral-600 dark:bg-white/8 dark:text-neutral-300'

const popOpen = spring(0.35)
const popSpan = 0.6

/** One half of the A/B: a panel opening out of a trigger, scaled from `origin`. */
function OriginPane({
  name,
  origin,
  t,
  still,
}: {
  name: string
  origin: string
  t: number
  still: boolean
}) {
  const panel = (time: number) => {
    const p = at(popOpen, time).value
    return { scale: 0.5 + 0.5 * p, opacity: Math.min(1, time / 0.12) }
  }
  const now = panel(t)
  const box = 'absolute bottom-14 left-4 h-24 w-[min(9rem,calc(100%-2rem))] rounded-xl'
  return (
    <div className="relative h-52 overflow-hidden">
      <span className={tagClass}>{name}</span>
      {/* The still: where the panel was a few moments into its open, as outlines. */}
      {still &&
        [0.03, 0.07, 0.12].map((time) => (
          <span
            key={time}
            aria-hidden="true"
            className={cn(box, 'border border-dashed border-current', guide)}
            style={{ transformOrigin: origin, scale: panel(time).scale, opacity: 0.6 }}
          />
        ))}
      <span
        className={cn(box, 'bg-white shadow-[0_4px_16px_rgb(0_0_0/0.12)] dark:bg-neutral-700')}
        style={{ transformOrigin: origin, scale: now.scale, opacity: now.opacity }}
      >
        <span className="absolute inset-x-3 top-3 grid gap-2">
          <span className="h-2 w-3/4 rounded-full bg-neutral-200 dark:bg-neutral-600" />
          <span className="h-2 w-1/2 rounded-full bg-neutral-200 dark:bg-neutral-600" />
          <span className="h-2 w-2/3 rounded-full bg-neutral-200 dark:bg-neutral-600" />
        </span>
      </span>
      <span className={cn('absolute bottom-4 left-4 h-7 w-16 rounded-full', ink)} />
    </div>
  )
}

/**
 * The same open twice, side by side: from the panel's centre and from its trigger, after Emil
 * Kowalski's origin-aware animations. Replay plays both together; ½x and ¼x slow them down.
 */
export function ABSlowMo() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [speed, setSpeed] = useState<Speed>('1')
  const clock = useFigureClock(ref, { duration: popSpan, rate: Number(speed), autoplay: !reduced })
  const still = !clock.playing && clock.t >= popSpan
  return (
    <Figure
      label="The same panel opening from its centre and from its trigger"
      stageRef={ref}
      stage={
        <div className="grid grid-cols-2 divide-x divide-black/6 dark:divide-white/8">
          <OriginPane name="A · Centre" origin="center" t={clock.t} still={still} />
          <OriginPane
            name="B · Trigger"
            origin="2rem calc(100% + 1.625rem)"
            t={clock.t}
            still={still}
          />
        </div>
      }
      controls={
        <>
          <Pill onClick={clock.replay} label="Replay">
            <IconRefresh size={14} stroke={2} aria-hidden="true" />
            Replay
          </Pill>
          <Segmented legend="Speed" options={speeds} value={speed} onChange={setSpeed} />
        </>
      }
    />
  )
}
