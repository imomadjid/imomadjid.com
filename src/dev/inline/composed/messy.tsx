import { play } from 'cuelume'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { dealBomb, restRoom, restStickers } from '../concepts/stickers-c'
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

/**
 * “messy”, sticker-bombed (stickers-messy-bomb), as the word alone: the concept's own component
 * holds its whole paragraph, so this is its word with the paragraph taken off it. The stickers,
 * their places and the deal are the concept's own, imported; it shares the concept's session
 * pin, so a pile kept on one card is kept on the other.
 */
export function MessyBomb() {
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
    </span>
  )
}
