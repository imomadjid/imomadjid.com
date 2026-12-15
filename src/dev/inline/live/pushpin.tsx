import { play } from 'cuelume'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import jakartaMarkup from '../../../../public/inline-lab/map/osm-jakarta-outline.svg?raw'
import { Lead } from '../kit'
import { LAND_AT, clampedLeft, firstPath, useAfter, useCalm, useCanHover } from './shared'

// A code-drawn pushpin stuck into the end of "Jakarta", its needle going in behind the last 'a'.
// Pull it out and it pops free onto a little die-cut map of DKI Jakarta.

const jakarta = firstPath(jakartaMarkup)
const LEAN = 30
const POP = 14
const CARD = { width: 150, height: 138 }

/** One layer of the pin: the needle behind the letters, or the head (and needle) in front. */
function PinLayer({
  front,
  needle,
  x,
  y,
  rotate,
  out,
}: {
  front: boolean
  needle: boolean
  x: MotionValue<number>
  y: MotionValue<number>
  rotate: MotionValue<number>
  out: MotionValue<number>
}) {
  const lift = useTransform(out, (value) => -value)
  return (
    <motion.span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute top-[1em] left-[52%] block size-0',
        front ? 'z-10' : '-z-10',
      )}
      style={{ x, y, rotate, originX: 0, originY: 0 }}
    >
      <motion.span className="absolute block" style={{ y: lift }}>
        {needle && (
          <span className="live-needle absolute bottom-0 left-[-1px] block h-[0.72em] w-[2px] rounded-b-full" />
        )}
        {front && (
          <>
            <span className="live-pin-shadow absolute bottom-[0.5em] left-[0.05em] block size-[0.5em] rounded-full" />
            <span className="live-pin-head absolute bottom-[0.6em] left-[-0.275em] block size-[0.55em] rounded-full" />
          </>
        )}
      </motion.span>
    </motion.span>
  )
}

export function PushpinDemo() {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const [free, setFree] = useState(false)
  const word = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLSpanElement>(null)
  const target = useRef<HTMLSpanElement>(null)
  const [left, setLeft] = useState(0)

  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useMotionValue(LEAN)
  const out = useMotionValue(calm ? 0 : 8)
  const [dent, setDent] = useState(false)
  const drag = useRef<{ y: number; pulled: boolean } | null>(null)

  // It pokes in as the paragraph lands, stopping dead, and the 'a' gives a little.
  useEffect(() => {
    if (!landed || calm) return
    const run = animate(out, 0, toMotion(swiftui.snappy))
    const dentAt = window.setTimeout(() => setDent(true), 220)
    const dentEnd = window.setTimeout(() => setDent(false), 300)
    return () => {
      run.stop()
      window.clearTimeout(dentAt)
      window.clearTimeout(dentEnd)
    }
  }, [landed, calm, out])

  // Free, it flies to the middle of the card's map; home, back into the word.
  useEffect(() => {
    if (!free) {
      const motion = calm ? { duration: 0 } : toMotion(swiftui.smooth)
      animate(x, 0, motion)
      animate(y, 0, motion)
      animate(rotate, LEAN, motion)
      animate(out, 0, motion)
      return
    }
    const frame = requestAnimationFrame(() => {
      const from = tip.current?.getBoundingClientRect()
      const to = target.current?.getBoundingClientRect()
      if (!from || !to) return
      const motion = calm ? { duration: 0 } : toMotion(swiftui.smooth)
      animate(x, x.get() + to.left - from.left, motion)
      animate(y, y.get() + to.top - from.top, motion)
      animate(rotate, 18, motion)
      animate(out, 0, motion)
    })
    return () => cancelAnimationFrame(frame)
  }, [free, calm, x, y, rotate, out])

  useEffect(() => {
    if (!free) return
    const close = () => {
      play('close')
      setFree(false)
    }
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && word.current?.contains(event.target)) return
      close()
    }
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && close()
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [free])

  // The card's place is set with it, so the pin flies to where the card will be.
  const release = () => {
    setLeft(clampedLeft(word.current, CARD.width))
    setFree(true)
  }

  const wiggle = () => {
    if (calm || free || drag.current) return
    animate(rotate, LEAN, { ...toMotion(swiftui.bouncy), velocity: 120 })
  }

  const onDown = (event: ReactPointerEvent) => {
    if (free) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { y: event.clientY, pulled: false }
  }
  const onMove = (event: ReactPointerEvent) => {
    if (!drag.current || free) return
    const pull = Math.max(0, drag.current.y - event.clientY)
    if (pull > 2) drag.current.pulled = true
    // It comes out with resistance, and pops free past POP px.
    const offset = pull * 0.5
    if (offset > POP) {
      drag.current = null
      play('open')
      release()
      return
    }
    out.set(offset)
  }
  const onUp = () => {
    if (!drag.current) return
    const { pulled } = drag.current
    drag.current = null
    if (pulled) {
      animate(out, 0, toMotion(swiftui.snappy))
      return
    }
  }

  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in{' '}
      <span ref={word} className="relative isolate inline-block whitespace-nowrap">
        Jakart
        <span
          className={cn(
            'relative inline-block transition-transform duration-75',
            dent && 'translate-y-[0.5px]',
          )}
        >
          a
          <span
            ref={tip}
            className="pointer-events-none absolute top-[1em] left-[52%] block size-0"
          />
          <PinLayer front={false} needle={!free} x={x} y={y} rotate={rotate} out={out} />
          <PinLayer front needle={free} x={x} y={y} rotate={rotate} out={out} />
          {/* The head is the handle: press and pull up, or click, or Enter. */}
          <motion.button
            type="button"
            aria-label={free ? 'Put the pin back' : 'Pull the pin out of Jakarta to see the map'}
            aria-expanded={free}
            className="absolute top-[-0.18em] left-[calc(52%+0.04em)] z-20 block size-[0.8em] cursor-grab touch-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring active:cursor-grabbing"
            style={{ x, y }}
            onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && wiggle()}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={(event) => {
              // A drag that pulled it handles itself; a click (or Enter) toggles.
              if (event.detail > 0 && out.get() > 0.5 && !free) return
              play(free ? 'close' : 'open')
              if (free) setFree(false)
              else release()
            }}
          />
        </span>
        <AnimatePresence>
          {free && (
            <motion.span
              className="absolute bottom-[calc(100%+4px)] z-0 block"
              style={{ left, width: CARD.width, height: CARD.height }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.18, delay: calm ? 0 : 0.12 } }}
              transition={{ duration: 0.12 }}
            >
              <motion.span
                className="live-tile absolute inset-0 block rounded-[12px]"
                style={{ originY: 1 }}
                initial={calm ? false : { scaleY: 0.2, scaleX: 0.9 }}
                animate={{ scaleY: 1, scaleX: 1 }}
                exit={calm ? undefined : { scaleY: 0.2, scaleX: 0.9 }}
                transition={toMotion(swiftui.smooth)}
              >
                <svg
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                  className="absolute top-3 left-1/2 h-[96px] w-[96px] -translate-x-1/2 text-neutral-700 dark:text-neutral-300"
                >
                  <path d={jakarta} fill="currentColor" fillRule="evenodd" opacity={0.9} />
                </svg>
                <span className="absolute inset-x-0 bottom-1.5 text-center text-[9px] leading-none text-neutral-400 dark:text-neutral-500">
                  © OpenStreetMap contributors
                </span>
              </motion.span>
              {/* Central Jakarta, where the pin goes, on the outline's own scale. */}
              <span
                ref={target}
                className="absolute block size-0"
                style={{ left: CARD.width / 2 + 0.8, top: 12 + 96 * 0.58 }}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
      engineering, and product makes me worthy of being called a design engineer.
    </Lead>
  )
}
