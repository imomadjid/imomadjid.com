import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { ClarusSticker, HelloSticker } from '../stickers/apple-stickers'
import { useOnScreen } from '../stickers/on-screen'
import { useFinePointer } from '../stickers/shared'

// `.stickers-b-cut` and the film's hover, which the stickers wear.
import '../stickers/b.css'

// “hello” and Clarus on the Academy pill's corner (stickers-academy-corner), round whatever pill
// it is given. The concept's own component holds its whole paragraph and the homepage's pill, so
// this is its two stickers with both taken off: they land once `land` says the pill is there.

const HELLO_REST = -7
const CLARUS_REST = 8
const HELLO_WIDTH = 3.2
const CLARUS_WIDTH = 1.95
const writeHello = { duration: 1.25, ease: [0.45, 0, 0.25, 1] } as const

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
  const root = useRef<HTMLSpanElement>(null)
  const onScreen = useOnScreen(root)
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
      ref={root}
      className="relative mr-[0.14em] inline-block"
      onPointerEnter={() => fine && setFanned(true)}
      onPointerLeave={() => setFanned(false)}
    >
      {children}
      <motion.span
        className="absolute -top-[0.98em] right-[1.42em]"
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
          className="stickers-b-film-host block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
          whileHover={lift}
          whileTap={press}
          onClick={() => {
            play('tap')
            if (!reduced) write()
          }}
        >
          <HelloSticker
            width={HELLO_WIDTH}
            drawn={drawn}
            still={reduced}
            resting={!onScreen}
            className="stickers-b-cut block h-auto"
          />
        </motion.button>
      </motion.span>
      <motion.span
        className="absolute -top-[1.12em] -right-[0.82em]"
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
            <ClarusSticker width={CLARUS_WIDTH} className="stickers-b-cut block h-auto" />
          </motion.span>
        </motion.button>
      </motion.span>
    </span>
  )
}
