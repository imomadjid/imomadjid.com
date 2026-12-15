import { play } from 'cuelume'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import { wakeSound } from '#/lib/sound'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, useGoogleFonts } from '../kit'
import { useAfter, useCanHover } from './shared'

// "wow" with a tin toy's wind-up key in its last letter. Wind the key (drag it round, or hold it)
// and let go: the letters come alive, bouncing and hopping, as the key unwinds.

const maxTurns = 4
const letters = ['w', 'o', 'w']
const restSettings = "'BNCE' 0, 'INFM' 0"

function WindUpWow() {
  useGoogleFonts(
    'Shantell Sans:ital,wght,BNCE,INFM,SPAC@0,300..800,-100..100,0..100,0..100;1,300..800,-100..100,0..100,0..100',
  )
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  const out = useAfter(1000)
  const bow = useRef<HTMLSpanElement>(null)
  const hub = useRef<HTMLButtonElement>(null)
  const glyphs = useRef<(HTMLSpanElement | null)[]>([])
  // The key's turn in degrees; the turns stored are what's been wound and not yet run down.
  const angle = useRef(0)
  const wound = useRef(0)
  const held = useRef<{ last: number; pointer: number | null; at: number | null } | null>(null)
  const frame = useRef(0)
  const [hinted, setHinted] = useState(false)

  const paintKey = () => {
    if (bow.current) bow.current.style.transform = `rotateX(${angle.current}deg)`
  }
  const paintLetters = (energy: number, time: number, bounce: number) => {
    glyphs.current.forEach((glyph, index) => {
      if (!glyph) return
      const phase = time * 4.2 - index * 0.08 * 4.2
      const hop = Math.max(0, Math.sin(phase * Math.PI)) * 0.18 * energy
      glyph.style.transform = `translateY(${-hop}em)`
      glyph.style.fontVariationSettings = `'BNCE' ${(Math.sin(time * 9 + index) * bounce).toFixed(1)}, 'INFM' ${(100 * energy).toFixed(0)}`
    })
  }
  const rest = () => {
    for (const glyph of glyphs.current) {
      if (!glyph) continue
      glyph.style.transform = ''
      glyph.style.fontVariationSettings = restSettings
    }
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /** Adds `degrees` of winding, ticking each quarter turn, up to four turns. */
  const wind = (degrees: number) => {
    const before = wound.current
    wound.current = Math.max(0, Math.min(maxTurns * 360, wound.current + degrees))
    angle.current += wound.current - before
    if (Math.floor(wound.current / 90) !== Math.floor(before / 90))
      play('tap', { emphasis: 'subtle' })
    paintKey()
  }

  const startHold = (pointer: number | null, x: number, y: number) => {
    cancelAnimationFrame(frame.current)
    rest()
    wakeSound()
    held.current = { last: pointerAngle(x, y), pointer, at: null }
    // Held still, it winds itself at a turn a second.
    const tick = (now: number) => {
      const state = held.current
      if (!state) return
      if (state.at !== null) wind(((now - state.at) / 1000) * 360)
      state.at = now
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  const pointerAngle = (x: number, y: number) => {
    const box = hub.current?.getBoundingClientRect()
    if (!box) return 0
    return (
      (Math.atan2(y - (box.top + box.height / 2), x - (box.left + box.width / 2)) * 180) / Math.PI
    )
  }

  const release = () => {
    if (!held.current) return
    held.current = null
    cancelAnimationFrame(frame.current)
    const turns = wound.current / 360
    if (turns < 0.1) return
    if (reduce) {
      for (const glyph of glyphs.current)
        if (glyph) glyph.style.fontVariationSettings = "'BNCE' 60, 'INFM' 0"
      setTimeout(rest, 1000)
      wound.current = 0
      return
    }
    // Let go: the letters live for 1.5 s a turn while the key unwinds, slowing as it runs down.
    const duration = turns * 1.5
    const startAngle = angle.current
    const startWound = wound.current
    let start: number | null = null
    const run = (now: number) => {
      start ??= now
      const t = Math.min(1, (now - start) / 1000 / duration)
      const unwound = 1 - (1 - t) * (1 - t)
      angle.current = startAngle - startWound * unwound
      wound.current = startWound * (1 - unwound)
      paintKey()
      const energy = 1 - t
      paintLetters(energy, (now - start) / 1000, 80 * energy)
      if (t < 1) {
        frame.current = requestAnimationFrame(run)
        return
      }
      wound.current = 0
      lastHop()
    }
    frame.current = requestAnimationFrame(run)
  }

  /** A last little hop as the spring runs out, and a final tap. */
  const lastHop = () => {
    let start: number | null = null
    play('tap', { emphasis: 'subtle' })
    const hop = (now: number) => {
      start ??= now
      const t = Math.min(1, (now - start) / 320)
      glyphs.current.forEach((glyph) => {
        if (glyph) glyph.style.transform = `translateY(${-Math.sin(t * Math.PI) * 0.08}em)`
      })
      if (t < 1) frame.current = requestAnimationFrame(hop)
      else rest()
    }
    frame.current = requestAnimationFrame(hop)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    startHold(event.pointerId, event.clientX, event.clientY)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const state = held.current
    if (!state || state.pointer !== event.pointerId) return
    const next = pointerAngle(event.clientX, event.clientY)
    let delta = next - state.last
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
    state.last = next
    // Dragging round the hub turns it 1:1, either way (back unwinds).
    wind(delta)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    if (!held.current && !event.repeat) startHold(null, 0, 0)
  }
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    release()
  }

  return (
    <span
      className="relative mr-[0.55em] inline-block"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHinted(true)}
      onPointerLeave={() => setHinted(false)}
    >
      <span
        className="relative z-10 font-medium text-neutral-900 dark:text-neutral-100"
        style={{ fontFamily: "'Shantell Sans', var(--font-sans)", fontSizeAdjust: '0.52' }}
      >
        {letters.map((letter, index) => (
          <span
            key={index}
            ref={(element) => {
              glyphs.current[index] = element
            }}
            className="inline-block will-change-transform"
            style={{ fontVariationSettings: restSettings }}
          >
            {letter}
          </span>
        ))}
      </span>
      {/* The key: a stem out of the last letter and a clay bow that turns about it. */}
      <motion.span
        aria-hidden="true"
        className="absolute top-[58%] left-[calc(100%-0.12em)] z-0 block"
        initial={reduce ? false : { x: '-0.3em', rotate: 12, opacity: 0 }}
        animate={
          out || reduce ? { x: 0, rotate: 0, opacity: 1 } : { x: '-0.3em', rotate: 12, opacity: 0 }
        }
        transition={toMotion(swiftui.snappy)}
      >
        <span className="objects-clay absolute top-[-1px] left-0 block h-[2px] w-[0.26em] rounded-full [--clay:#a8a29e] dark:[--clay:#78716c]" />
        <span className="absolute top-[-0.45em] left-[0.18em] block h-[0.9em] w-[0.34em] [perspective:40px]">
          <span ref={bow} className="absolute inset-0 block [transform-style:preserve-3d]">
            <span className="objects-key-lobe absolute inset-x-0 top-0 block h-[46%] rounded-[50%]" />
            <span className="objects-key-lobe absolute inset-x-0 bottom-0 block h-[46%] rounded-[50%]" />
            <span className="objects-clay absolute top-1/2 left-1/2 block size-[0.16em] -translate-1/2 rounded-full [--clay:#a8a29e] dark:[--clay:#78716c]" />
          </span>
        </span>
      </motion.span>
      <button
        ref={hub}
        type="button"
        aria-label="Wind up the wow: hold Space, then let go"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={release}
        className="absolute top-[58%] left-[calc(100%+0.1em)] z-20 block h-[1.1em] w-[0.7em] -translate-y-1/2 cursor-grab touch-none rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring active:cursor-grabbing"
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -top-[0.9em] left-[calc(100%+0.35em)] font-hand text-[0.95em] whitespace-nowrap text-neutral-400 transition-[opacity,translate] duration-300 dark:text-neutral-500',
          hinted ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0',
        )}
      >
        wind me
      </span>
    </span>
  )
}

function WindUpDemo() {
  return (
    <Para>
      I want you to guess my taste in design and engineering from just playing around with this
      site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to make
      it leave a lasting impression, something that inspires people and genuinely makes them say “
      <WindUpWow />
      .”
    </Para>
  )
}

export const windUpDemo = WindUpDemo
