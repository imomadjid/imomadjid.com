import { play } from 'cuelume'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import type { InlineConcept } from '../kit'
import { useOnScreen } from '../stickers/on-screen'
import {
  LAND_AT,
  readFlag,
  stickerSrc,
  useAfter,
  useFinePointer,
  useSessionState,
  writeFlag,
} from '../stickers/shared'
import { shade, slap } from '../stickers/sticker'

import '../stickers/vivid.css'

// ---------------------------------------------------------------------------------------------
// Sticker-bomb on "messy": two stickers are stuck by the word already, and a hover bombs it like
// a laptop lid.

// The three stuck on at rest: one at each end of the word, in room the sentence keeps for them,
// and a small one on its top corner, in the gap between the lines. `x` is the sticker's middle
// from the word's left or right edge and `y` from the top of its 1.8em line, in em; `rock` is
// how far each rocks and `time` how long a rock takes.
export const restStickers = [
  {
    name: 'laptop',
    edge: 'left',
    x: -0.6,
    y: 0.94,
    size: 1.5,
    turn: -9,
    rock: '2.5deg',
    time: '6.4s',
  },
  { name: 'rocket', edge: 'right', x: 0.64, y: 1, size: 1.45, turn: 8, rock: '3deg', time: '7.8s' },
  {
    name: 'sparkles',
    edge: 'right',
    x: -0.12,
    y: 0.2,
    size: 1,
    turn: 14,
    rock: '5deg',
    time: '5.2s',
  },
] as const
export const restRoom = { before: 1.22, after: 1.16 }

const bombStickers = [
  'camera-with-flash',
  'balance-scale',
  'red-apple',
  'graduation-cap',
  'film-frames',
] as const
// Places above and below the word, clear of its x-height: x as a share of the word's width, y
// in em from the top of its 1.8em line.
const bombSlots = [
  { x: 0.02, y: 0.06 },
  { x: 0.5, y: -0.08 },
  { x: 0.98, y: 0.02 },
  { x: 0.08, y: 1.8 },
  { x: 0.54, y: 1.9 },
  { x: 1.08, y: 1.86 },
]

/** A small seeded random, so a pile can be dealt again. */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function dealBomb(seed: number) {
  const random = seeded(seed)
  const slots = [...bombSlots].sort(() => random() - 0.5)
  return bombStickers.map((name, index) => ({
    name,
    x: slots[index].x,
    y: slots[index].y + (random() - 0.5) * 0.2,
    nudge: (random() - 0.5) * 0.3,
    rotate: (random() - 0.5) * 50,
    size: 1.15 + random() * 0.35,
  }))
}

function MessyBomb() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const landed = useAfter(LAND_AT)
  const root = useRef<HTMLSpanElement>(null)
  const onScreen = useOnScreen(root)
  const [seed, setSeed] = useState(7)
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useSessionState('messy-pinned', false, writeFlag, readFlag)
  const shown = open || pinned
  const pile = useMemo(() => dealBomb(seed), [seed])
  const bouncy = toMotion(swiftui.bouncy)
  // A new pile is dealt only once the last has peeled off, so stickers on their way out are
  // caught where they are, never dealt twice.
  const cleared = useRef(true)

  const show = () => {
    if (shown) return
    if (cleared.current) setSeed((n) => n + 1)
    cleared.current = false
    setOpen(true)
  }

  return (
    <div>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced,{' '}
        <span
          ref={root}
          className="inline-block whitespace-nowrap"
          style={{ paddingLeft: `${restRoom.before}em`, paddingRight: `${restRoom.after}em` }}
          data-stickers-resting={onScreen ? undefined : ''}
          onPointerEnter={(event) => event.pointerType === 'mouse' && fine && show()}
          onPointerLeave={(event) => event.pointerType === 'mouse' && setOpen(false)}
        >
          <span className="relative inline-block">
            <button
              type="button"
              aria-pressed={pinned}
              className="relative cursor-pointer rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
              onFocus={show}
              onBlur={() => setOpen(false)}
              onClick={() => {
                // A tap on a touch screen opens the pile first.
                if (!fine && !shown) {
                  show()
                  return
                }
                play('select')
                setPinned(pinned ? undefined : true)
                if (pinned) setOpen(false)
              }}
            >
              messy
              <span
                aria-hidden="true"
                className={cn(
                  'stickers-dotted absolute inset-x-0 -bottom-[3px] h-[2px] text-neutral-400 transition-[clip-path] duration-500 ease-out motion-reduce:transition-none dark:text-neutral-600',
                  landed || reduced ? '[clip-path:inset(0)]' : '[clip-path:inset(0_100%_0_0)]',
                )}
              />
            </button>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0">
              {restStickers.map((sticker, index) => (
                <motion.span
                  key={sticker.name}
                  className="absolute block"
                  style={{
                    width: `${sticker.size}em`,
                    height: `${sticker.size}em`,
                    top: `${sticker.y - sticker.size / 2}em`,
                    left: `calc(${sticker.edge === 'left' ? 0 : 100}% + ${sticker.x - sticker.size / 2}em)`,
                  }}
                  initial={reduced ? slap.rest(sticker.turn) : slap.hidden(sticker.turn)}
                  animate={landed || reduced ? slap.rest(sticker.turn) : slap.hidden(sticker.turn)}
                  transition={{ ...slap.spring, delay: landed ? index * 0.12 : 0 }}
                >
                  <img
                    src={stickerSrc(sticker.name)}
                    alt=""
                    className="stickers-rock size-full dark:brightness-[.92]"
                    style={
                      // SAFETY: custom properties, which CSSProperties doesn't list.
                      {
                        '--stickers-rock': sticker.rock,
                        '--stickers-rock-time': sticker.time,
                      } as CSSProperties
                    }
                  />
                </motion.span>
              ))}
              <AnimatePresence
                onExitComplete={() => {
                  cleared.current = true
                }}
              >
                {shown &&
                  pile.map((sticker, index) => (
                    <motion.img
                      key={sticker.name}
                      src={stickerSrc(sticker.name)}
                      alt=""
                      className="absolute dark:brightness-[.92]"
                      style={{
                        width: `${sticker.size}em`,
                        height: `${sticker.size}em`,
                        left: `calc(${sticker.x * 100}% + ${sticker.nudge - sticker.size / 2}em)`,
                        top: `${sticker.y - sticker.size / 2}em`,
                        zIndex: index + 1,
                      }}
                      initial={
                        reduced
                          ? { opacity: 0, rotate: sticker.rotate }
                          : {
                              opacity: 0,
                              scale: 1.3,
                              rotate: sticker.rotate * 1.5,
                              filter: `blur(3px) ${shade(6, 8, 0.2)}`,
                            }
                      }
                      animate={
                        reduced
                          ? { opacity: 1, rotate: sticker.rotate, transition: { duration: 0.2 } }
                          : {
                              opacity: 1,
                              scale: 1,
                              rotate: sticker.rotate,
                              y: 0,
                              filter: `blur(0px) ${shade(1.5, 2, 0.16)}`,
                              transition: {
                                ...bouncy,
                                delay: index * 0.045,
                                opacity: { duration: 0.08, delay: index * 0.045 },
                              },
                            }
                      }
                      exit={
                        reduced
                          ? { opacity: 0, transition: { duration: 0.2 } }
                          : {
                              opacity: 0,
                              scale: 1.06,
                              y: -6,
                              filter: `blur(1px) ${shade(6, 8, 0.12)}`,
                              transition: {
                                duration: 0.18,
                                ease: 'easeIn',
                                delay: (pile.length - 1 - index) * 0.03,
                              },
                            }
                      }
                    />
                  ))}
              </AnimatePresence>
            </span>
          </span>
        </span>{' '}
        world of tech we’re in, my love for design, engineering, and product is why I’d call myself
        a design engineer.
      </Lead>
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-messy-bomb',
    name: 'Sticker-bomb on “messy”',
    lens: 'Stickers',
    note: 'Two stickers are already stuck by “messy”, rocking a little. Hover or focus it and it gets sticker-bombed, like a laptop lid, with things from Imo’s own work. Leave and they peel off; click to keep the pile, and again to take it off.',
    credits: 'Stickers from Fluent UI Emoji 3D (MIT).',
    Demo: MessyBomb,
  },
]
