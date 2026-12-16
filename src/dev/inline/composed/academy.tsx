import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { useFinePointer } from '../stickers/shared'
import { HelloooSticker, PixelClarusSticker } from '../stickers/wwdc25-stickers'

// `.stickers-b-cut`, the die-cut edge the stickers wear.
import '../stickers/b.css'

// WWDC25's “hellllllo” and pixel Clarus on the Academy pill's corner (stickers-academy-corner),
// round whatever pill it is given. The concept's own component holds its whole paragraph and the
// homepage's pill, so this is its two stickers, the concept's own drawings, with both taken off:
// they land once `land` says the pill is there, and sit where the concept sets them.

const HELLO_REST = -7
const CLARUS_REST = 8
const HELLO_WIDTH = 5
const CLARUS_WIDTH = 2.3
const writeHello = { duration: 1.6, ease: [0.45, 0, 0.25, 1] } as const

/** True `ms` after `on` turns true. */
function useAfterOn(on: boolean, ms: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!on) return
    const timer = window.setTimeout(() => setDone(true), ms)
    return () => window.clearTimeout(timer)
  }, [on, ms])
  return done
}

export function AcademyStickers({
  land,
  after = 0,
  children,
}: {
  /** The pill is on its way in. */
  land: boolean
  /** How long after that it is there (ms), and the first sticker lands. */
  after?: number
  children: ReactNode
}) {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const landed = useAfterOn(land, after)
  const clarusIn = useAfterOn(land, after + 240)
  const [fanned, setFanned] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const drawn = useMotionValue(reduced ? 1 : 0)
  const writing = useRef(false)

  // One pass of the pen at a time: a press while it writes is left alone.
  const write = useCallback(() => {
    if (writing.current) return
    writing.current = true
    drawn.set(0)
    void animate(drawn, 1, writeHello).then(() => {
      writing.current = false
    })
  }, [drawn])
  useEffect(() => {
    if (landed && !reduced) write()
  }, [landed, reduced, write])

  const fan = toMotion(swiftui.snappy)
  const slapIn = toMotion(spring(0.45, 0.25))
  const shown = (on: boolean) =>
    on || reduced
      ? { opacity: 1, scale: 1, filter: 'blur(0px)' }
      : { opacity: 0, scale: 1.25, filter: 'blur(3px)' }
  const lift = reduced || !fine ? undefined : { scale: 1.07, transition: fan }
  const press = { scale: 0.95, transition: toMotion(swiftui.interactive) }

  return (
    // The concept leaves 0.45em after the pill for Clarus, which set the comma off by a space;
    // she overhangs above the line, where a comma never reaches, so here it is a hair.
    <span
      className="relative mr-[0.14em] inline-block"
      onPointerEnter={() => fine && setFanned(true)}
      onPointerLeave={() => setFanned(false)}
    >
      {children}
      <motion.span
        className="absolute -top-[1.12em] right-[1.55em]"
        initial={{ ...shown(false), rotate: HELLO_REST }}
        animate={{
          ...shown(landed),
          rotate: fanned ? HELLO_REST - 3 : HELLO_REST,
          x: fanned ? -3 : 0,
          y: fanned ? -1.5 : 0,
        }}
        transition={{ default: slapIn, rotate: fan, x: fan, y: fan }}
      >
        <motion.button
          type="button"
          aria-label="hello, written again"
          className="block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
          whileHover={lift}
          whileTap={press}
          onClick={() => {
            play('tap')
            if (!reduced) write()
          }}
        >
          <HelloooSticker
            width={HELLO_WIDTH}
            drawn={drawn}
            className="stickers-b-cut block h-auto"
          />
        </motion.button>
      </motion.span>
      <motion.span
        className="absolute -top-[1.2em] -right-[0.85em]"
        initial={{ ...shown(false), rotate: CLARUS_REST }}
        animate={{
          ...shown(clarusIn),
          rotate: fanned ? CLARUS_REST + 3 : CLARUS_REST,
          x: fanned ? 3 : 0,
          y: fanned ? -1.5 : 0,
        }}
        transition={{ default: slapIn, rotate: fan, x: fan, y: fan }}
      >
        <motion.button
          type="button"
          aria-label="Clarus the dogcow, turned round"
          aria-pressed={flipped}
          className="block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
          whileHover={lift}
          whileTap={press}
          onClick={() => {
            play('select')
            setFlipped((now) => !now)
          }}
        >
          {/* She turns to face the other way, as she did in the Page Setup dialog. */}
          <motion.span
            className="block"
            initial={false}
            animate={{ scaleX: flipped ? -1 : 1 }}
            transition={reduced ? { duration: 0 } : toMotion(swiftui.snappy)}
          >
            <PixelClarusSticker width={CLARUS_WIDTH} className="stickers-b-cut block h-auto" />
          </motion.span>
        </motion.button>
      </motion.span>
    </span>
  )
}
