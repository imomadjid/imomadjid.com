import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '#/lib/utils'

import { Para, labAsset } from '../kit'

// Before, during, after: a calendar, a mic and a chat bubble in one clay, each with a live detail
// that plays once as the paragraph lands (the calendar flashes, the mic's levels bounce, the
// bubble types), as one story from left to right.

type Part = 'calendar' | 'mic' | 'bubble'
type Takes = Record<Part, number>

/** A run of the story: each part replays by bumping its take, which remounts its animation. */
function useStory() {
  const reduce = useReducedMotion()
  const [takes, setTakes] = useState<Takes>({ calendar: 0, mic: 0, bubble: 0 })
  const [micLength, setMicLength] = useState(600)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const bump = (part: Part) => setTakes((current) => ({ ...current, [part]: current[part] + 1 }))
  const playStory = (stagger: number, delay = 0) => {
    if (reduce) return
    ;(['calendar', 'mic', 'bubble'] as const).forEach((part, index) => {
      timers.current.push(setTimeout(() => bump(part), delay + index * stagger))
    })
  }
  const playPart = (part: Part, length?: number) => {
    if (reduce) return
    if (part === 'mic') setMicLength(length ?? 600)
    bump(part)
  }
  return { takes, micLength, playStory, playPart }
}

function ObjectBox({
  children,
  label,
  onHover,
  onClick,
}: {
  children: ReactNode
  label: string
  onHover: () => void
  onClick?: () => void
}) {
  const content = (
    <span
      aria-hidden="true"
      className="relative block size-full"
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover()}
    >
      {children}
    </span>
  )
  const box =
    'relative ml-0.5 inline-block size-[1.1em] rounded-md p-0 align-[-0.2em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring'
  if (!onClick)
    return (
      <span className={box}>
        {content}
        <span className="sr-only">{label}</span>
      </span>
    )
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(box, 'cursor-pointer touch-manipulation')}
    >
      {content}
    </button>
  )
}

/** A clay desk calendar: a rounded tile, a header strip and two binder rings. */
function Calendar({ take }: { take: number }) {
  return (
    <span className="absolute inset-[8%] top-[14%] block">
      <span className="objects-clay absolute inset-0 block overflow-hidden rounded-[22%]">
        <span
          key={take}
          className={cn(
            'objects-cal-header absolute inset-x-0 top-0 block h-[30%] bg-neutral-300',
            take > 0 && 'objects-cal-flash',
          )}
        />
        {/* Two rows of days, pressed into the clay. */}
        <span className="absolute inset-x-[18%] top-[48%] block h-[9%] rounded-full bg-neutral-300/70 dark:bg-neutral-500/50" />
        <span className="absolute inset-x-[18%] top-[68%] right-[40%] block h-[9%] rounded-full bg-neutral-300/70 dark:bg-neutral-500/50" />
      </span>
      {[28, 72].map((left) => (
        <span
          key={left}
          className="objects-clay absolute -top-[14%] block h-[30%] w-[12%] rounded-full [--clay:#e5e5e5] dark:[--clay:#a3a3a3]"
          style={{ left: `${left}%`, translate: '-50% 0' }}
        />
      ))}
    </span>
  )
}

function MicLevels({ take, length }: { take: number; length: number }) {
  return (
    <span className="absolute top-[30%] right-[2%] flex h-[42%] items-end gap-[1.5px]">
      {[0.55, 1, 0.75].map((height, index) => (
        <span
          key={`${take}-${index}`}
          className={cn(
            'block w-[2px] rounded-full bg-neutral-500 dark:bg-neutral-400',
            take > 0 ? 'objects-mic-bar' : 'scale-y-0',
          )}
          // SAFETY: --objects-dur is a custom property, which CSSProperties has no key for.
          style={
            {
              height: `${height * 100}%`,
              animationDelay: `${index * 70}ms`,
              '--objects-dur': `${length}ms`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  )
}

function TypingDots({ take }: { take: number }) {
  return (
    <span className="absolute top-[38%] left-1/2 flex -translate-x-1/2 gap-[1.5px]">
      {[0, 1, 2].map((index) => (
        <span
          key={`${take}-${index}`}
          className={cn(
            'block size-[2px] rounded-full bg-neutral-500 dark:bg-neutral-300',
            take > 0 ? 'objects-typing-dot' : 'opacity-0',
          )}
          style={{ animationDelay: `${index * 120}ms` }}
        />
      ))}
    </span>
  )
}

function MeetingTrio() {
  const { takes, micLength, playStory, playPart } = useStory()
  // The story plays once as the paragraph lands.
  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(() => playStory(120, 700), [])
  const clay = 'objects-clay-png absolute inset-0 size-full object-contain saturate-[0.8]'
  return (
    <Para>
      I’m a software engineer at DocDraft, building experiences that help Americans through
      high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where I
      designed and built apps across web and mobile that use AI before{' '}
      <ObjectBox label="Calendar" onHover={() => playPart('calendar')}>
        <Calendar take={takes.calendar} />
      </ObjectBox>
      , during{' '}
      <ObjectBox
        label="Microphone"
        onHover={() => playPart('mic')}
        onClick={() => {
          play('tap')
          playPart('mic', 1000)
        }}
      >
        <img src={labAsset('3d/3dicons/mic-clay.png')} alt="" draggable={false} className={clay} />
        <MicLevels take={takes.mic} length={micLength} />
      </ObjectBox>
      , and after{' '}
      <ObjectBox label="Chat bubble" onHover={() => playPart('bubble')}>
        <img
          src={labAsset('3d/3dicons/chat-bubble-clay.png')}
          alt=""
          draggable={false}
          className={clay}
        />
        <TypingDots take={takes.bubble} />
      </ObjectBox>{' '}
      <span
        className="transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
        onPointerEnter={(event) => event.pointerType === 'mouse' && playStory(80)}
      >
        meetings
      </span>
      .
    </Para>
  )
}

export const meetingTrio = MeetingTrio
