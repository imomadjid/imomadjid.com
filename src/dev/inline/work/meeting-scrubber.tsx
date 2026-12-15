import { play } from 'cuelume'
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react'
import type { AnimationPlaybackControls } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { Chip, Chips } from './chips'
import { LAND_AT, Pill, mono, useCalm, useMono } from './shared'

// “before, during, and after” as a meeting's timeline: a hairline under the phrase, a tick under
// each word and a playhead that walks them as the paragraph lands, brightening each word it
// reaches. Drag it to scrub; it snaps to the nearest word.

const words = ['before', 'during', 'after'] as const
const LENGTH = 45

/** A word whose weight can change without moving the line: its boldest self reserves the room. */
function Word({ children, reached }: { children: string; reached: boolean }) {
  return (
    <span className="inline-grid [&>*]:[grid-area:1/1]">
      <span aria-hidden="true" className="invisible font-medium">
        {children}
      </span>
      <span
        className={cn(
          'transition-[color,font-weight] duration-200 motion-reduce:transition-none',
          reached
            ? 'font-medium text-neutral-900 dark:text-neutral-100'
            : 'text-neutral-400 dark:text-neutral-500',
        )}
      >
        {children}
      </span>
    </span>
  )
}

const stamp = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

function Timeline({ speaker }: { speaker: boolean }) {
  const calm = useCalm()
  const phrase = useRef<HTMLSpanElement>(null)
  const refs = [
    useRef<HTMLSpanElement>(null),
    useRef<HTMLSpanElement>(null),
    useRef<HTMLSpanElement>(null),
  ]
  const baseline = useRef<HTMLSpanElement>(null)
  const [layout, setLayout] = useState<{
    ticks: number[]
    line: number
    from: number
    to: number
  } | null>(null)
  const [reached, setReached] = useState(0)
  const [index, setIndex] = useState(2)
  const [drawn, setDrawn] = useState(calm)
  const [shown, setShown] = useState(calm)
  const [time, setTime] = useState('00:00')
  const x = useMotionValue(0)
  const running = useRef<AnimationPlaybackControls | null>(null)
  const drag = useRef<{ id: number } | null>(null)

  useLayoutEffect(() => {
    const measure = () => {
      const root = phrase.current
      const mark = baseline.current
      if (!root || !mark) return
      const ticks = refs.map((ref) => {
        const el = ref.current
        return el ? el.offsetLeft + el.offsetWidth / 2 : 0
      })
      setLayout({ ticks, line: mark.offsetTop + 4, from: 0, to: root.offsetWidth })
    }
    measure()
    void document.fonts.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
    // The word refs are stable.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])

  // Which words the playhead has passed, and the speaker's time.
  const update = (value: number) => {
    if (!layout) return
    const passed = layout.ticks.filter((tick) => value >= tick - 1).length
    setReached(passed)
    const share = (value - layout.ticks[0]) / Math.max(1, layout.ticks[2] - layout.ticks[0])
    setTime(stamp(Math.max(0, Math.min(1, share)) * LENGTH))
  }
  useMotionValueEvent(x, 'change', update)

  // The entrance: the line draws, then the playhead walks the words and rests on “after”.
  useEffect(() => {
    if (!layout) return
    const { ticks } = layout
    if (calm) {
      x.set(ticks[2])
      update(ticks[2])
      return
    }
    x.set(ticks[0])
    update(ticks[0])
    let live = true
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    void (async () => {
      await wait(LAND_AT)
      if (!live) return
      setDrawn(true)
      await wait(420)
      if (!live) return
      setShown(true)
      setIndex(0)
      for (const step of [1, 2]) {
        await wait(160)
        if (!live) return
        setIndex(step)
        const move = animate(x, ticks[step], toMotion(swiftui.snappy))
        running.current = move
        await move.finished
      }
    })()
    return () => {
      live = false
      running.current?.stop()
    }
    // Runs once the words are measured.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [layout?.ticks.join()])

  const goTo = (step: number, velocity = 0) => {
    if (!layout) return
    const next = Math.max(0, Math.min(2, step))
    setIndex(next)
    running.current?.stop()
    if (calm) x.set(layout.ticks[next])
    else running.current = animate(x, layout.ticks[next], { ...toMotion(swiftui.smooth), velocity })
    play('select', { emphasis: 'subtle' })
  }

  const localX = (event: ReactPointerEvent) => {
    const root = phrase.current
    if (!root || !layout) return 0
    const value = event.clientX - root.getBoundingClientRect().left
    return Math.max(layout.ticks[0], Math.min(layout.ticks[2], value))
  }

  const down = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (!layout || event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    drag.current = { id: event.pointerId }
    running.current?.stop()
    setDrawn(true)
    setShown(true)
    x.set(localX(event))
  }
  const move = (event: ReactPointerEvent) => {
    if (drag.current?.id !== event.pointerId) return
    x.set(localX(event))
  }
  const up = (event: ReactPointerEvent) => {
    if (drag.current?.id !== event.pointerId || !layout) return
    drag.current = null
    const value = x.get()
    const nearest = layout.ticks.reduce(
      (best, tick, step) =>
        Math.abs(tick - value) < Math.abs(layout.ticks[best] - value) ? step : best,
      0,
    )
    goTo(nearest, x.getVelocity())
  }
  const key = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]
    if (event.key === 'Home') goTo(0)
    else if (event.key === 'End') goTo(2)
    else if (step) goTo(index + step)
    else return
    event.preventDefault()
  }

  const chipX = useTransform(x, (value) => value)

  return (
    <span
      ref={phrase}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the slider is the phrase itself, words that wrap with the line
      role="slider"
      tabIndex={0}
      aria-label="Meeting timeline"
      aria-valuemin={0}
      aria-valuemax={2}
      aria-valuenow={index}
      aria-valuetext={words[index]}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className="group/scrub relative inline-block cursor-ew-resize touch-none whitespace-nowrap outline-none select-none focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
    >
      <span ref={baseline} aria-hidden="true" className="inline-block h-0 w-0" />
      <span ref={refs[0]}>
        <Word reached={reached > 0}>before,</Word>
      </span>{' '}
      <span ref={refs[1]}>
        <Word reached={reached > 1}>during,</Word>
      </span>{' '}
      and{' '}
      <span ref={refs[2]}>
        <Word reached={reached > 2}>after</Word>
      </span>
      {layout && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0"
          style={{ top: layout.line }}
        >
          <span
            className={cn(
              'absolute inset-x-0 top-0 h-px origin-left bg-neutral-200 transition-[scale,background-color] duration-[420ms,200ms] ease-out group-hover/scrub:bg-neutral-400 dark:bg-neutral-700 dark:group-hover/scrub:bg-neutral-500',
              drawn ? 'scale-x-100' : 'scale-x-0',
            )}
          />
          {layout.ticks.map((tick) => (
            <span
              key={tick}
              className={cn(
                'absolute top-px size-[3px] -translate-1/2 rounded-full bg-neutral-300 transition-opacity duration-300 dark:bg-neutral-600',
                drawn ? 'opacity-100' : 'opacity-0',
              )}
              style={{ left: tick }}
            />
          ))}
          <motion.span
            className={cn(
              'absolute top-px size-1.5 -translate-1/2 rounded-full bg-neutral-900 shadow-[0_0_0_2px_var(--surface-1)] transition-opacity duration-200 dark:bg-white',
              shown ? 'opacity-100' : 'opacity-0',
            )}
            style={{ x }}
          />
          {speaker && (
            <motion.span
              className={cn(
                mono,
                'absolute top-[7px] -translate-x-1/2 rounded-full bg-surface-3 px-1.5 py-px text-[10px] leading-[14px] text-neutral-600 shadow-surface-3 transition-opacity duration-200 dark:text-neutral-300',
                shown ? 'opacity-100' : 'opacity-0',
              )}
              style={{ x: chipX }}
            >
              Imo {time}
            </motion.span>
          )}
        </span>
      )}
    </span>
  )
}

export function MeetingScrubber() {
  useMono()
  const [speaker, setSpeaker] = useState(false)
  return (
    <div>
      <Para>
        I’m a software engineer at <Pill company="docdraft" />, building experiences that help
        Americans through high-stress, anxious legal situations. Before that, I was a UX engineer at{' '}
        <Pill company="meetingAi" />, where I designed and built apps across web and mobile that use
        AI <Timeline speaker={speaker} /> meetings.
      </Para>
      <Chips>
        <Chip on={speaker} onToggle={() => setSpeaker((on) => !on)}>
          speaker
        </Chip>
      </Chips>
    </div>
  )
}
