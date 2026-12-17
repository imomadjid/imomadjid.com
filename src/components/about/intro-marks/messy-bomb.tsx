import { AnimatePresence, LazyMotion, domAnimation, m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { bombStickers, dealBomb, restRoom, restStickers, stickerSrc } from './messy-stickers'

// “messy”, sticker-bombed: three stickers are stuck by the word already, slapped on once it has
// come into focus and rocking a little; hovering or focusing it bombs it like a laptop lid. Leave
// and they peel off; a click keeps the pile, and another takes it off. On a touch screen a tap
// puts the pile on and the next takes it off. Escape takes it off too.

/** A drop shadow as motion can tween it: always the same functions, so only numbers change. */
const shade = (y: number, blur: number, alpha = 0.22) =>
  `drop-shadow(0px ${y}px ${blur}px rgba(0, 0, 0, ${alpha}))`

/** The slap-on: from a touch large and soft onto the page, its shadow pressing in. */
const slap = {
  spring: toMotion(spring(0.42, 0.25)),
  hidden: (rotate: number) => ({
    opacity: 0,
    scale: 1.28,
    rotate: rotate * 2,
    filter: `blur(4px) ${shade(6, 8)}`,
  }),
  rest: (rotate: number) => ({
    opacity: 1,
    scale: 1,
    rotate,
    filter: `blur(0px) ${shade(3, 4)}`,
  }),
}
const bouncy = toMotion(swiftui.bouncy)
// A blur and a shadow can't overshoot: a blur below nothing isn't a filter.
const settle = toMotion(swiftui.smooth)
const still = { duration: 0 }

/** Fetches the bomb's stickers while the page is idle, so the first hover shows them at once. */
function warmBomb() {
  const load = () => {
    for (const name of bombStickers) new Image().src = stickerSrc(name)
  }
  // Safari has no idle callback: a timer stands in.
  if (!('requestIdleCallback' in globalThis)) {
    const timer = setTimeout(load, 1500)
    return () => clearTimeout(timer)
  }
  const id = requestIdleCallback(load, { timeout: 3000 })
  return () => cancelIdleCallback(id)
}

/** “messy”, for the anchor `messy`. */
export function MessyBomb() {
  const calm = useCalm()
  const canHover = useCanHover()
  const root = useRef<HTMLSpanElement>(null)
  const landed = useInFocus(root)
  const onScreen = useOnScreen(root)
  const [seed, setSeed] = useState(7)
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const shown = open || pinned
  const pile = useMemo(() => dealBomb(seed), [seed])
  // A new pile is dealt only once the last has peeled off, so stickers on their way out are
  // caught where they are, never dealt twice.
  const cleared = useRef(true)

  useEffect(() => (landed ? warmBomb() : undefined), [landed])

  const show = () => {
    if (shown) return
    if (cleared.current) setSeed((n) => n + 1)
    cleared.current = false
    setOpen(true)
  }
  const clear = () => {
    setPinned(false)
    setOpen(false)
  }

  const resting = landed || calm
  return (
    <span
      ref={root}
      className="inline-block whitespace-nowrap"
      // SAFETY: a custom property, which an inline style takes as a string value.
      style={
        {
          paddingLeft: `${restRoom.before}em`,
          paddingRight: `${restRoom.after}em`,
          '--intro-marks-play': onScreen && !calm ? 'running' : 'paused',
        } as CSSProperties
      }
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && canHover) show()
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setOpen(false)
      }}
    >
      <span className="relative inline-block">
        <button
          type="button"
          aria-pressed={pinned}
          data-cuelume-toggle
          className="relative cursor-pointer rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
          onFocus={(event) => {
            if (event.target.matches(':focus-visible')) show()
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && shown) {
              event.stopPropagation()
              clear()
            }
          }}
          // A press keeps the pile (on a touch screen, which has no hover, it puts it on), and
          // the next takes it off.
          onClick={() => {
            if (pinned) {
              clear()
            } else {
              show()
              setPinned(true)
            }
          }}
        >
          messy
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-x-0 -bottom-[3px] h-[2px] bg-[radial-gradient(circle,currentColor_0.6px,transparent_0.8px)] bg-size-[3px_2px] bg-repeat-x text-neutral-400 transition-[clip-path] duration-500 ease-out motion-reduce:transition-none dark:text-neutral-600',
              resting ? '[clip-path:inset(0)]' : '[clip-path:inset(0_100%_0_0)]',
            )}
          />
        </button>
        <LazyMotion features={domAnimation}>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0">
            {restStickers.map((sticker, index) => (
              <m.span
                key={sticker.name}
                className="absolute block"
                style={{
                  width: `${sticker.size}em`,
                  height: `${sticker.size}em`,
                  top: `${sticker.y - sticker.size / 2}em`,
                  left: `calc(${sticker.edge === 'left' ? 0 : 100}% + ${sticker.x - sticker.size / 2}em)`,
                }}
                initial={slap.hidden(sticker.turn)}
                animate={resting ? slap.rest(sticker.turn) : slap.hidden(sticker.turn)}
                transition={
                  calm
                    ? still
                    : {
                        ...slap.spring,
                        delay: index * 0.12,
                        filter: { ...settle, delay: index * 0.12 },
                      }
                }
              >
                <img
                  src={stickerSrc(sticker.name)}
                  alt=""
                  width={80}
                  height={80}
                  draggable={false}
                  className="intro-marks-rock size-full dark:brightness-[.92]"
                  // SAFETY: custom properties, which an inline style takes as string values.
                  style={
                    {
                      '--intro-marks-rock': `${sticker.rock}deg`,
                      '--intro-marks-rock-time': `${sticker.time}s`,
                    } as CSSProperties
                  }
                />
              </m.span>
            ))}
            <AnimatePresence
              onExitComplete={() => {
                cleared.current = true
              }}
            >
              {shown &&
                pile.map((sticker, index) => (
                  <m.img
                    key={sticker.name}
                    src={stickerSrc(sticker.name)}
                    alt=""
                    width={80}
                    height={80}
                    draggable={false}
                    className="absolute dark:brightness-[.92]"
                    style={{
                      width: `${sticker.size}em`,
                      height: `${sticker.size}em`,
                      left: `calc(${sticker.x * 100}% + ${sticker.nudge - sticker.size / 2}em)`,
                      top: `${sticker.y - sticker.size / 2}em`,
                      zIndex: index + 1,
                    }}
                    initial={
                      calm
                        ? { opacity: 0, rotate: sticker.rotate }
                        : {
                            opacity: 0,
                            scale: 1.3,
                            rotate: sticker.rotate * 1.5,
                            filter: `blur(3px) ${shade(6, 8, 0.2)}`,
                          }
                    }
                    animate={
                      calm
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
                              filter: { ...settle, delay: index * 0.045 },
                            },
                          }
                    }
                    exit={
                      calm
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
        </LazyMotion>
      </span>
    </span>
  )
}
