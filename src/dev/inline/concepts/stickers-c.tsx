import { play } from 'cuelume'
import {
  AnimatePresence,
  animate,
  motion,
  type MotionStyle,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import { useOnScreen } from '../stickers/on-screen'
import {
  ChoiceChips,
  LAND_AT,
  readFlag,
  stickerSrc,
  useAfter,
  useFinePointer,
  useSessionState,
  useSvgId,
  writeFlag,
} from '../stickers/shared'
import { DieCutDefs, shade, slap } from '../stickers/sticker'

import '../stickers/vivid.css'

const leadAfterJakarta =
  ', but in the fast-paced, messy world of tech we’re in, my love for design, engineering, and product is why I’d call myself a design engineer.'

// ---------------------------------------------------------------------------------------------
// Holo-foil word: the phrase printed in holographic foil, its spectrum drifting slowly past.

// Safari adds requestPermission to DeviceOrientationEvent; other browsers don't.
type Orientable = { prototype: unknown; requestPermission?: () => Promise<'granted' | 'denied'> }

// How far the pointer turns the foil across the phrase, and a press rushes it on, as
// background-position: 300% is the whole spectrum.
const FOIL_TURN = 150
const FOIL_RUSH = 150
const BAND_AWAY = -30
const foilPass = { duration: 0.9, ease: [0.16, 1, 0.3, 1] } as const

export function FoilWord({ children, rim }: { children: ReactNode; rim: boolean }) {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const turn = useMotionValue(0)
  const rush = useMotionValue(0)
  const band = useMotionValue(BAND_AWAY)
  const shift = useTransform(() => turn.get() + rush.get())
  const cut = useSvgId('stickers-foil-cut')
  const word = useRef<HTMLSpanElement>(null)
  const onScreen = useOnScreen(word)
  const near = useRef(false)
  const caughtAt = useRef(0)
  // SAFETY: motion sets CSS variables from motion values in style; MotionStyle doesn't list them.
  const vars = {
    '--stickers-holo-turn': useMotionTemplate`${shift}%`,
    '--stickers-holo-x': useMotionTemplate`${band}%`,
  } as MotionStyle

  // The specular band crosses the phrase once and the spectrum rushes on under it.
  const sweep = useCallback(() => {
    if (reduced) return
    band.set(BAND_AWAY)
    void animate(band, 130, foilPass)
    void animate(rush, rush.get() + FOIL_RUSH, foilPass)
  }, [band, reduced, rush])

  const landed = useAfter(LAND_AT)
  useEffect(() => {
    if (landed) sweep()
  }, [landed, sweep])

  // The pointer's place across the phrase, within 80 px of it, turns the foil and carries the
  // band; as it leaves, the foil turns back and the band slides off.
  useEffect(() => {
    if (reduced || !fine || !onScreen) return
    const spring = toMotion(swiftui.interactive)
    const follow = (event: PointerEvent) => {
      const box = word.current?.getBoundingClientRect()
      if (!box) return
      const isNear =
        event.clientX > box.left - 80 &&
        event.clientX < box.right + 80 &&
        event.clientY > box.top - 80 &&
        event.clientY < box.bottom + 80
      if (!isNear) {
        if (!near.current) return
        near.current = false
        void animate(turn, 0, toMotion(swiftui.smooth))
        void animate(band, band.get() > 50 ? 130 : BAND_AWAY, toMotion(swiftui.smooth))
        return
      }
      near.current = true
      const across = (event.clientX - box.left) / box.width
      void animate(turn, (across - 0.5) * FOIL_TURN, spring)
      void animate(band, across * 100, spring)
    }
    window.addEventListener('pointermove', follow)
    return () => window.removeEventListener('pointermove', follow)
  }, [band, fine, onScreen, reduced, turn])

  // On a phone, tilting it turns the foil, once asked.
  const tilting = useRef<(event: DeviceOrientationEvent) => void>(undefined)
  const tilt = async () => {
    if (tilting.current || reduced) return
    const orientation: Orientable = DeviceOrientationEvent
    if (orientation.requestPermission && (await orientation.requestPermission()) !== 'granted')
      return
    if (tilting.current) return
    tilting.current = (event) => {
      const across = Math.max(0, Math.min(1, ((event.gamma ?? 0) + 40) / 80))
      turn.set((across - 0.5) * FOIL_TURN)
      band.set(across * 100)
    }
    window.addEventListener('deviceorientation', tilting.current)
  }
  useEffect(
    () => () => {
      if (tilting.current) window.removeEventListener('deviceorientation', tilting.current)
    },
    [],
  )

  // One pass at a time: presses that land while the band is still crossing are let go.
  const catchLight = () => {
    const now = performance.now()
    if (now - caughtAt.current < 450) return
    caughtAt.current = now
    play('open', { emphasis: 'subtle' })
    sweep()
  }

  return (
    <>
      {rim && <DieCutDefs id={cut} rim={1.8} />}
      <motion.span
        ref={word}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <button> can't break across lines, and the phrase must wrap as prose does
        role="button"
        tabIndex={0}
        className="stickers-holo cursor-pointer rounded-sm font-semibold outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring"
        data-rim={rim ? '' : undefined}
        data-resting={onScreen ? undefined : ''}
        style={{ ...vars, filter: rim ? `url(#${cut})` : undefined }}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') void tilt()
        }}
        onClick={catchLight}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          if (!event.repeat) catchLight()
        }}
      >
        {children}
      </motion.span>
    </>
  )
}

function HoloFoil() {
  const [where, setWhere] = useState<'design engineer' | '“wow.”'>('design engineer')
  const [rim, setRim] = useState<'off' | 'rim'>('off')
  return (
    <div>
      {where === 'design engineer' ? (
        <Lead>
          Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
          of tech we’re in, my love for design, engineering, and product is why I’d call myself a{' '}
          <FoilWord key={rim} rim={rim === 'rim'}>
            design engineer
          </FoilWord>
          .
        </Lead>
      ) : (
        <Para>
          I want you to guess my taste in design and engineering from just playing around with this
          site. I’m the type of guy who cares less about what I’m building and more how to make it
          leave a lasting impression, something that inspires people and genuinely makes them say{' '}
          <FoilWord key={rim} rim={rim === 'rim'}>
            “wow.”
          </FoilWord>
        </Para>
      )}
      <ChoiceChips
        label="Phrase"
        options={['design engineer', '“wow.”'] as const}
        value={where}
        onChange={setWhere}
      />
      <ChoiceChips label="Rim" options={['off', 'rim'] as const} value={rim} onChange={setRim} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Sticker-bomb on "messy": two stickers are stuck by the word already, and a hover bombs it like
// a laptop lid.

// The three stuck on at rest: one at each end of the word, in room the sentence keeps for them,
// and a small one on its top corner, in the gap between the lines. `x` is the sticker's middle
// from the word's left or right edge and `y` from the top of its 1.8em line, in em; `rock` is
// how far each rocks and `time` how long a rock takes.
const restStickers = [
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
const restRoom = { before: 1.22, after: 1.16 }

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

function dealBomb(seed: number) {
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

// ---------------------------------------------------------------------------------------------
// Fridge-magnet "Imo": three plastic letters stuck on one by one, which you can rearrange.

// `from` is where each is held before it's stuck on: its offset and turn off the door. `gap`
// evens out the face's side bearings, so the three sit as one word.
const magnets = [
  {
    letter: 'I',
    gap: '0em',
    tone: 'stickers-magnet-red',
    rest: -4,
    lift: 0.04,
    from: { x: '-0.7em', y: '-0.9em', turn: '-20deg' },
  },
  {
    letter: 'm',
    gap: '0.05em',
    tone: 'stickers-magnet-yellow',
    rest: 2,
    lift: -0.03,
    from: { x: '0.1em', y: '-1.15em', turn: '14deg' },
  },
  {
    letter: 'o',
    gap: '-0.05em',
    tone: 'stickers-magnet-cobalt',
    rest: -1,
    lift: 0.02,
    from: { x: '0.8em', y: '-0.85em', turn: '22deg' },
  },
] as const
const inOrder = [0, 1, 2]
const STICK_AT = 350
const STICK_EVERY = 190
const STICK_FOR = 520

function FridgeMagnets() {
  useGoogleFonts('Corben:wght@400;700')
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const [order, setOrder] = useState(inOrder)
  const [dragging, setDragging] = useState<number | undefined>(undefined)
  // The magnet picked up by a click or a key, waiting for the one it swaps with.
  const [held, setHeld] = useState<number | undefined>(undefined)
  const letters = useRef<(HTMLElement | null)[]>([])
  const [wiggle, setWiggle] = useState<{ index: number; side: number } | undefined>(undefined)
  // A click that ends a drag isn't a press.
  const dragged = useRef(false)
  // Once all three are on, the entrance is dropped: a swap moves the letters in the DOM, which
  // would start it again.
  const stuck = useAfter(STICK_AT + STICK_EVERY * (magnets.length - 1) + STICK_FOR + 80)

  const swap = (a: number, b: number) => {
    const next = [...order]
    const at = next.indexOf(a)
    const over = next.indexOf(b)
    next[at] = b
    next[over] = a
    setOrder(next)
  }

  const drop = (from: number, clientX: number, clientY: number) => {
    play('tap')
    const over = order.find((which) => {
      if (which === from) return false
      const box = letters.current[which]?.getBoundingClientRect()
      return (
        !!box &&
        clientX > box.left &&
        clientX < box.right &&
        clientY > box.top - 8 &&
        clientY < box.bottom + 8
      )
    })
    if (over !== undefined) swap(from, over)
  }

  // A press picks a magnet up; a press on another swaps the two, and on itself puts it back.
  const press = (which: number) => {
    play('tap')
    if (held === undefined) {
      setHeld(which)
      return
    }
    if (held !== which) swap(held, which)
    setHeld(undefined)
  }

  const onKeyDown = (event: ReactKeyboardEvent, which: number) => {
    if (event.key === 'Escape') {
      if (held === undefined) setOrder(inOrder)
      setHeld(undefined)
      return
    }
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const neighbour = order[order.indexOf(which) + step]
    if (step === 0 || neighbour === undefined) return
    event.preventDefault()
    play('tap')
    swap(which, neighbour)
  }

  return (
    <div>
      <Lead>
        Hey, I’m <span className="sr-only">Imo</span>
        <span
          className="relative -my-[0.2em] inline-flex align-baseline"
          style={{ fontSizeAdjust: 'ex-height from-font' }}
        >
          {order.map((which) => {
            const magnet = magnets[which]
            const up = dragging === which || held === which
            const tilt = wiggle?.index === which ? wiggle.side * 1.5 : 0
            return (
              <motion.button
                key={magnet.letter}
                ref={(element) => {
                  letters.current[which] = element
                }}
                type="button"
                aria-label={`Magnet ${magnet.letter}`}
                aria-pressed={held === which}
                layout={!reduced}
                className={cn(
                  'relative inline-block cursor-grab touch-none rounded-sm px-[0.03em] outline-offset-2 select-none focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing',
                  up && 'z-10',
                )}
                style={{ top: `${magnet.lift}em`, marginLeft: magnet.gap }}
                drag
                dragSnapToOrigin
                dragElastic={0.2}
                dragTransition={
                  reduced
                    ? { bounceStiffness: 2000, bounceDamping: 100 }
                    : { bounceStiffness: 320, bounceDamping: 18 }
                }
                initial={false}
                animate={{ scale: up ? 1.1 : 1, rotate: up ? 0 : magnet.rest + tilt }}
                transition={toMotion(reduced ? swiftui.smooth : swiftui.bouncy)}
                onPointerDown={() => {
                  dragged.current = false
                }}
                onPointerMove={(event) => {
                  if (!fine || reduced || dragging !== undefined) return
                  const box = event.currentTarget.getBoundingClientRect()
                  const side = event.clientX < box.left + box.width / 2 ? -1 : 1
                  if (wiggle?.index !== which || wiggle.side !== side)
                    setWiggle({ index: which, side })
                }}
                onPointerLeave={() => setWiggle(undefined)}
                onDragStart={() => {
                  dragged.current = true
                  setDragging(which)
                  setHeld(undefined)
                  setWiggle(undefined)
                }}
                onDragEnd={(_event, info) => {
                  setDragging(undefined)
                  drop(which, info.point.x - window.scrollX, info.point.y - window.scrollY)
                }}
                onClick={(event) => {
                  // A keyboard press arrives as a click with no pointer.
                  if (event.detail !== 0 && dragged.current) return
                  press(which)
                }}
                onDoubleClick={() => {
                  setOrder(inOrder)
                  setHeld(undefined)
                }}
                onKeyDown={(event) => onKeyDown(event, which)}
                onBlur={(event) => {
                  // Focus moving to another magnet is the press that swaps them.
                  const next = event.relatedTarget
                  if (next instanceof HTMLElement && letters.current.includes(next)) return
                  setHeld(undefined)
                }}
              >
                <span
                  className={cn('block', !stuck && 'stickers-magnet-stick')}
                  style={
                    // SAFETY: custom properties, which CSSProperties doesn't list.
                    {
                      '--stickers-from-x': magnet.from.x,
                      '--stickers-from-y': magnet.from.y,
                      '--stickers-from-turn': magnet.from.turn,
                      '--stickers-stick-delay': `${STICK_AT + which * STICK_EVERY}ms`,
                      '--stickers-stick-for': `${STICK_FOR}ms`,
                    } as CSSProperties
                  }
                >
                  <span
                    className={cn('stickers-magnet-body stickers-magnet-lift block', magnet.tone)}
                    data-lifted={up ? '' : undefined}
                  >
                    <span
                      className="stickers-magnet block text-[1.15em] leading-[1.1]"
                      style={{ fontFamily: 'Corben, serif', fontWeight: 700 }}
                    >
                      {magnet.letter}
                    </span>
                  </span>
                </span>
              </motion.button>
            )
          })}
        </span>
        . I’m a software engineer based in Jakarta{leadAfterJakarta}
      </Lead>
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-holo-foil',
    name: 'Holo-foil word',
    lens: 'Colour & material',
    note: 'The phrase is printed in holographic foil: a bright spectrum that drifts slowly through it. Pass a pointer near and the foil turns under a glint that follows it (or tilt a phone after a tap); click or press Enter to catch the light. Try the die-cut rim.',
    changed:
      'The colours are no longer mixed with ink: a saturated spectrum by day, a brighter, still saturated one at night. It now shows and drifts at rest, and the phrase wraps as prose does.',
    Demo: HoloFoil,
  },
  {
    id: 'stickers-messy-bomb',
    name: 'Sticker-bomb on “messy”',
    lens: 'Stickers',
    note: 'Two stickers are already stuck by “messy”, rocking a little. Hover or focus it and it gets sticker-bombed, like a laptop lid, with things from Imo’s own work. Leave and they peel off; click to keep the pile, and again to take it off.',
    changed:
      'It no longer rests as plain text: a rocket and sparkles are stuck at the word’s ends, in room the sentence keeps for them. The Reset chip is gone (a second click takes the pile off), and quick hovers catch the same stickers.',
    credits: 'Stickers from Fluent UI Emoji 3D (MIT).',
    Demo: MessyBomb,
  },
  {
    id: 'stickers-fridge-magnets',
    name: 'Fridge-magnet “Imo”',
    lens: 'Wildcards',
    note: 'The name as three plastic fridge magnets, stuck on one after another. Drag one onto another to swap them, or click one then another, or use the arrow keys on a focused one (spell “Mio”). Double-click or Escape tidies up.',
    changed:
      'Each letter is now pulled onto the page and clacks flat, I then m then o, assembling the name. The magnets are primary colours, swap by click and by arrow keys as well as by drag, and the Reset chip and its caption are gone.',
    credits: 'Corben by Vernon Adams (OFL, Google Fonts).',
    Demo: FridgeMagnets,
  },
]
