import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '#/lib/utils'

import { Para, labAsset } from '../kit'
import { useBeat, useLive } from './ambient'

// Before, during, after: a calendar with a reminder on its corner, a mic with its levels up and a
// chat bubble mid-reply, each showing its detail at rest. The three play as one story, left to
// right, as the paragraph lands and every so often after; a hovered one stays live.

type Part = 'calendar' | 'mic' | 'bubble'
type Takes = Record<Part, number>

/** A run of the story: each part replays by bumping its take, which remounts its animation. */
function useStory() {
  const reduce = useReducedMotion()
  const [takes, setTakes] = useState<Takes>({ calendar: 0, mic: 0, bubble: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const bump = (part: Part) => setTakes((current) => ({ ...current, [part]: current[part] + 1 }))
  const playStory = (stagger: number, delay = 0) => {
    if (reduce) return
    // One story at a time: a second ask while one is running starts it over.
    timers.current.forEach(clearTimeout)
    timers.current = (['calendar', 'mic', 'bubble'] as const).map((part, index) =>
      setTimeout(() => bump(part), delay + index * stagger),
    )
  }
  const playPart = (part: Part) => {
    if (!reduce) bump(part)
  }
  return { takes, playStory, playPart }
}

const box =
  'objects-live relative -my-1 ml-[0.18em] inline-block h-[1.25em] rounded-md p-0 align-[-0.28em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring'

function ObjectBox({
  children,
  label,
  wide,
  onClick,
}: {
  children: ReactNode
  label: string
  wide?: boolean
  onClick?: () => void
}) {
  const content = (
    <span aria-hidden="true" className="objects-live-lift relative block size-full">
      {children}
    </span>
  )
  const size = wide ? 'w-[1.62em]' : 'w-[1.25em]'
  if (!onClick)
    return (
      <span className={cn(box, size)}>
        {content}
        <span className="sr-only">{label}</span>
      </span>
    )
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(box, size, 'cursor-pointer touch-manipulation')}
    >
      {content}
    </button>
  )
}

const fluent = (name: string) => labAsset(`3d/fluent/${name}.png`)
const png = 'absolute top-0 left-0 block h-full w-auto drop-shadow-[0_1px_1px_rgb(0_0_0/0.16)]'

/** The reminder on the calendar's corner: a red dot that pops as the story reaches it. */
function Reminder({ take }: { take: number }) {
  return (
    <span
      key={take}
      className={cn(
        'objects-reminder absolute -top-[0.02em] -right-[0.06em] block size-[0.36em] rounded-full',
        take > 0 && 'objects-play',
      )}
    />
  )
}

function MicLevels({ take }: { take: number }) {
  return (
    <span className="absolute top-[22%] right-0 flex h-[56%] items-center gap-[1.5px]">
      {[0.5, 1, 0.68].map((height, index) => (
        <span
          key={`${take}-${index}`}
          className={cn(
            'objects-mic-bar block w-[2.5px] rounded-full bg-[#16a34a] dark:bg-[#4ade80]',
            take > 0 && 'objects-play',
          )}
          // SAFETY: --objects-at is a custom property, which CSSProperties has no key for.
          style={{ height: `${height * 100}%`, '--objects-at': `${index * 70}ms` } as CSSProperties}
        />
      ))}
    </span>
  )
}

/** A chat bubble mid-reply: three dots that take turns. */
function Bubble({ take }: { take: number }) {
  const id = useId()
  return (
    <>
      <svg
        viewBox="0 0 24 24"
        className="absolute inset-0 size-full overflow-visible drop-shadow-[0_1px_1px_rgb(0_0_0/0.18)]"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor="#5cc8ff" />
            <stop offset="1" stopColor="#1273f5" />
          </linearGradient>
        </defs>
        <path
          d="M12 2.6c5.6 0 10 3.7 10 8.4s-4.400 8.400-10 8.400c-1 0-2-.1-2.900-.4L4.500 21.400c-.6.3-1.300-.3-1.100-1l1-3.600C2.900 15.300 2 13.300 2 11c0-4.700 4.400-8.400 10-8.400Z"
          fill={`url(#${id})`}
        />
        <path
          d="M5.200 8.300C6.300 5.900 8.900 4.400 12 4.400"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.55"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute top-[37%] left-1/2 flex -translate-x-1/2 gap-[0.1em]">
        {[0, 1, 2].map((index) => (
          <span
            key={`${take}-${index}`}
            className={cn(
              'objects-typing-dot block size-[0.15em] rounded-full bg-white',
              take > 0 && 'objects-play',
            )}
            // SAFETY: --objects-at is a custom property, which CSSProperties has no key for.
            style={{ '--objects-at': `${index * 130}ms` } as CSSProperties}
          />
        ))}
      </span>
    </>
  )
}

function MeetingTrio() {
  const paragraph = useRef<HTMLSpanElement>(null)
  const live = useLive(paragraph)
  const { takes, playStory, playPart } = useStory()
  // The story plays once as the paragraph lands, then again every eight seconds.
  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(() => playStory(160, 700), [])
  useBeat(live, 8000, () => playStory(160))
  return (
    <Para>
      I’m a software engineer at DocDraft, building experiences that help Americans through
      high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where I
      designed and built apps across web and mobile that use AI{' '}
      <span ref={paragraph}>
        before
        <ObjectBox label="Calendar">
          <img src={fluent('spiral-calendar')} alt="" draggable={false} className={png} />
          <Reminder take={takes.calendar} />
        </ObjectBox>
        , during
        <ObjectBox
          label="Microphone"
          wide
          onClick={() => {
            play('tap')
            playPart('mic')
          }}
        >
          <img src={fluent('studio-microphone')} alt="" draggable={false} className={png} />
          <MicLevels take={takes.mic} />
        </ObjectBox>
        , and after
        <ObjectBox label="Chat bubble">
          <Bubble take={takes.bubble} />
        </ObjectBox>{' '}
        <span
          className="transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
          onPointerEnter={(event) => event.pointerType === 'mouse' && playStory(110)}
        >
          meetings
        </span>
      </span>
      .
    </Para>
  )
}

export const meetingTrio = MeetingTrio
