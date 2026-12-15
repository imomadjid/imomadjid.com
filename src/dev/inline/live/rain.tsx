import { play } from 'cuelume'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { useCalm } from './shared'

// "Jakarta" as a button that makes it rain on the word: a short monsoon shower in two planes, one
// behind the letters and one in front, the letters darkening and swelling as they get wet, then
// drying. A pure discovery: nothing at rest but a faint dotted underline.

type Drop = { id: number; x: number; drift: number; delay: number; length: number; front: boolean }

const SHOWER = 1600
const PER_PRESS = 40
const MOST = 80

let nextDrop = 0
function shower(count: number): Drop[] {
  return Array.from({ length: count }, () => {
    nextDrop += 1
    return {
      id: nextDrop,
      x: Math.random() * 110 - 5,
      drift: Math.random() * 0.2,
      delay: Math.random() * (SHOWER - 500),
      length: 0.35 + Math.random() * 0.35,
      front: Math.random() < 0.4,
    }
  })
}

function Plane({ drops, front }: { drops: Drop[]; front: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -inset-x-[0.2em] -top-[1.2em] bottom-[0.28em] block',
        front ? 'z-10' : '-z-10',
      )}
    >
      {drops
        .filter((drop) => drop.front === front)
        .map((drop) => {
          // SAFETY: CSSProperties has no index for custom properties; these are strings.
          const vars = {
            '--drop': `${drop.x}%`,
            '--drift': `${drop.drift}em`,
            '--delay': `${drop.delay}ms`,
            '--length': `${drop.length}em`,
          } as CSSProperties
          return (
            <span key={drop.id} style={vars}>
              <span className="live-drop" />
              <span className="live-ripple" />
            </span>
          )
        })}
    </span>
  )
}

export function RainDemo() {
  const calm = useCalm()
  const [drops, setDrops] = useState<Drop[]>([])
  const [wet, setWet] = useState(false)
  const clear = useRef(0)
  const dry = useRef(0)

  useEffect(
    () => () => {
      window.clearTimeout(clear.current)
      window.clearTimeout(dry.current)
    },
    [],
  )

  const rain = () => {
    play('select')
    setWet(true)
    window.clearTimeout(dry.current)
    dry.current = window.setTimeout(() => setWet(false), SHOWER - 300)
    if (calm) return
    setDrops((current) => [...current, ...shower(Math.min(PER_PRESS, MOST - current.length))])
    window.clearTimeout(clear.current)
    clear.current = window.setTimeout(() => setDrops([]), SHOWER + 700)
  }

  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in{' '}
      <button
        type="button"
        aria-label="Make it rain in Jakarta"
        className={cn(
          'live-rain relative isolate inline-block cursor-pointer rounded-sm underline decoration-neutral-300 decoration-dotted underline-offset-[0.22em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:decoration-neutral-600',
          wet && 'live-rain-wet',
        )}
        onClick={rain}
      >
        <Plane drops={drops} front={false} />
        {/* The word keeps its wet width, so the line never moves as it swells and dries. */}
        <span aria-hidden="true" className="inline-grid [&>*]:[grid-area:1/1]">
          <span className="invisible font-[520]">Jakarta</span>
          <span className="live-rain-word">Jakarta</span>
        </span>
        <Plane drops={drops} front />
      </button>
      , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
      engineering, and product makes me worthy of being called a design engineer.
    </Lead>
  )
}
