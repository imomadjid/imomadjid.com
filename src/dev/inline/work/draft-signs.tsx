import { play } from 'cuelume'
import { useAnimate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { signatureStrokes, signatureViewBox } from '#/components/signature-strokes'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import {
  GrowLayer,
  LAND_AT,
  Pill,
  companies,
  ink,
  mono,
  useCalm,
  useHoverCard,
  useMono,
} from './shared'

// A tiny document after DocDraft. Hover it and it lifts into a sheet above the text whose lines
// fill in before Imo's own signature draws itself on the dotted line.

const SHEET = { w: 120, h: 156 }

// The signature draws in the pen's order, each stroke given time for its length.
const totalLength = signatureStrokes.reduce((sum, { length }) => sum + length, 0)
const SIGN = 0.9
const strokeTimes = (() => {
  let at = 0
  return signatureStrokes.map(({ length }) => {
    const slot = { start: at, duration: (SIGN * length) / totalLength }
    at += slot.duration
    return slot
  })
})()

const jakartaDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const bars = ['w-[78%]', 'w-[92%]', 'w-[86%]', 'w-[60%]', 'w-[90%]', 'w-[72%]']
const BARS_AT = 280
const SIGN_AT = BARS_AT + bars.length * 40 + 160

function Sheet({ calm }: { calm: boolean }) {
  const delay = (ms: number): CSSProperties => ({ animationDelay: calm ? '0ms' : `${ms}ms` })
  return (
    <a
      href={companies.docdraft.href}
      onPointerDown={() => play('open')}
      aria-label="DocDraft, signed"
      className="work-sheet relative block size-full px-3 pt-3.5 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring"
    >
      <span className="work-sheet-flap absolute top-0 right-0 size-[14px]" />
      <span
        className={cn(
          'work-bar block h-[5px] w-[46%] rounded-full bg-neutral-300',
          calm && 'work-bar-done',
        )}
        style={delay(BARS_AT - 40)}
      />
      <span className="mt-2.5 block space-y-[5px]">
        {bars.map((width, index) => (
          <span
            key={width}
            className={cn(
              'work-bar block h-[3px] rounded-full bg-neutral-200',
              width,
              calm && 'work-bar-done',
            )}
            style={delay(BARS_AT + index * 40)}
          />
        ))}
      </span>
      {/* The signature line, and Imo's hand on it. */}
      <span className="absolute inset-x-3 bottom-[30px] block border-b border-dotted border-neutral-400" />
      <span className="absolute bottom-[31px] left-3 text-[8px] leading-none text-neutral-400">
        ×
      </span>
      <svg
        aria-hidden="true"
        viewBox={signatureViewBox}
        className="absolute bottom-[26px] left-[22px] h-[34px] w-[83px] overflow-visible text-neutral-500"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      >
        {signatureStrokes.map(({ d, width }, index) => (
          <path
            key={d}
            d={d}
            strokeWidth={width * 1.15}
            pathLength={1}
            className={cn('work-pen work-sign', calm && 'work-sign-done')}
            style={{
              animationDelay: `${SIGN_AT + strokeTimes[index].start * 1000}ms`,
              animationDuration: `${Math.max(1, strokeTimes[index].duration * 1000)}ms`,
            }}
          />
        ))}
      </svg>
      <span
        className={`${mono} absolute right-2.5 bottom-2 rotate-[-4deg] rounded-[3px] px-1 py-px text-[8px] leading-[10px] tracking-[0.08em] text-rose-700/45 uppercase ring-1 ring-rose-700/30`}
      >
        {jakartaDate.format(new Date()).toUpperCase()}
      </span>
    </a>
  )
}

/** The little sheet on the text line, its corner folded over. */
function Glyph({ calm }: { calm: boolean }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  useEffect(() => {
    if (calm) return
    let live = true
    const flip = async () => {
      if (!scope.current) return
      await animate(scope.current, { rotateY: 30 }, { duration: 0.16, ease: 'easeOut' })
      if (live && scope.current)
        void animate(scope.current, { rotateY: 0 }, toMotion(swiftui.bouncy))
    }
    const timer = setTimeout(() => void flip(), LAND_AT)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [animate, scope, calm])
  return (
    <span className="work-glyph relative block h-[18px] w-[14px] [perspective:60px]">
      <span className="absolute inset-x-[3px] top-[6px] block space-y-[2px]">
        {[1, 0.7, 0.9, 0.55].map((width) => (
          <span
            key={width}
            className="block h-px rounded-full bg-neutral-300 dark:bg-neutral-400"
            style={{ width: `${width * 100}%` }}
          />
        ))}
      </span>
      <span ref={scope} className="work-glyph-flap absolute top-0 right-0 size-[5px] origin-left" />
    </span>
  )
}

export function DraftSigns() {
  useMono()
  const calm = useCalm()
  const frame = useRef<HTMLDivElement>(null)
  const hover = useHoverCard<'sheet'>()
  // Each open signs a fresh sheet.
  const [take, setTake] = useState(0)
  const [wasOpen, setWasOpen] = useState(false)
  if (hover.open !== wasOpen) {
    setWasOpen(hover.open)
    if (hover.open) setTake(take + 1)
  }
  return (
    <div ref={frame} className="relative">
      <Para>
        I’m a software engineer at <Pill company="docdraft" />{' '}
        <a
          href={companies.docdraft.href}
          aria-label="A draft at DocDraft"
          className="-my-1 mr-0.5 inline-block rounded-[3px] align-[-0.2em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          {...hover.anchor('sheet')}
        >
          <Glyph calm={calm} />
        </a>
        , building experiences that help Americans through high-stress, anxious legal situations.
        Before that, I was a UX engineer at <Pill company="meetingAi" />, where I designed and built
        apps across web and mobile that use AI before, during, and after meetings.
      </Para>
      <GrowLayer
        frame={frame}
        anchor={hover.anchorEl}
        open={hover.open}
        size={SHEET}
        radius={3}
        gap={10}
        contentFrom={0}
        className={cn('work-sheet-shadow', ink)}
        cardProps={hover.card}
      >
        <Sheet key={take} calm={calm} />
      </GrowLayer>
    </div>
  )
}
