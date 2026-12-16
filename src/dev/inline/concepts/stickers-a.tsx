import { play } from 'cuelume'
import {
  animate,
  motion,
  type MotionStyle,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import type { InlineConcept } from '../kit'
import { useOnScreen } from '../stickers/on-screen'
import { PeelArt, localVector, peelGeometry } from '../stickers/peel'
import {
  LAND_AT,
  readFlag,
  stickerSrc,
  useAfter,
  useFinePointer,
  useSessionState,
  writeFlag,
} from '../stickers/shared'
import { shade } from '../stickers/sticker'

import '../stickers/vivid.css'

// ---------------------------------------------------------------------------------------------
// Peel the sticker off "wow.": the word turns a slow rainbow, and the sticker beside it peels
// away by a drag, a click or a key.

const WOW_ROTATE = 9
const WOW_AWAY_ROTATE = -6
const WOW_UNITS = 256
// The bottom-left corner, the one by the word, lifted a little: it says the sticker peels.
const restPull = { x: 0.7071 * 62, y: -0.7071 * 62 }
const WOW_ROUND = 0.86
const wowShade = { rest: shade(2, 3, 0.2), lifted: shade(10, 14, 0.2) }
const tasteLead =
  'I want you to guess my taste in design and engineering from just playing around with this site. I’m the type of guy who cares less about what I’m building and more how to make it leave a lasting impression, something that inspires people and genuinely makes them say “'

export function WowPeel() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const [peeled, setPeeled] = useSessionState('wow-peeled', false, writeFlag, readFlag)
  const landed = useAfter(LAND_AT)
  const root = useRef<HTMLDivElement>(null)
  const sticker = useRef<HTMLButtonElement>(null)
  const onScreen = useOnScreen(root)

  // The peel, as a drag or a press sets it, and the breath that lifts the corner a little more.
  const pullX = useMotionValue(restPull.x)
  const pullY = useMotionValue(restPull.y)
  const breath = useMotionValue(0)
  const artX = useTransform(() => pullX.get() * (1 + breath.get() * 0.3))
  const artY = useTransform(() => pullY.get() * (1 + breath.get() * 0.3))
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useMotionValue(WOW_ROTATE)
  const scale = useMotionValue(1.3)
  const opacity = useMotionValue(0)
  const filter = useMotionValue(`blur(4px) ${shade(6, 8, 0.2)}`)
  // The rainbow's extra turn, a whole one each time the sticker comes off.
  const boost = useMotionValue(0)
  // SAFETY: motion sets CSS variables from motion values in style; MotionStyle doesn't list them.
  const rainbow = { '--stickers-rainbow-boost': useMotionTemplate`${boost}deg` } as MotionStyle

  const [busy, setBusy] = useState(false)
  const drag = useRef<{ x: number; y: number; samples: { t: number; x: number; y: number }[] }>(
    undefined,
  )
  // A click that ends a drag isn't a press, and presses wait while the corner is being lifted.
  const dragged = useRef(false)
  const lifting = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Where the sticker rests once it's off, as an offset from its place by the word: out in the
  // margin where the card has one, else just under the paragraph's last line.
  const awaySpot = useCallback(() => {
    const column = root.current?.getBoundingClientRect()
    const card = root.current?.closest('article')?.getBoundingClientRect()
    const button = sticker.current
    const slot = button?.offsetParent?.getBoundingClientRect()
    if (!column || !button || !slot) return { x: 0, y: 28 }
    const centre = slot.left + button.offsetLeft + button.offsetWidth / 2
    if (card && card.right - column.right > 110) return { x: column.right + 56 - centre, y: 0 }
    return { x: Math.min(4, column.right - 16 - centre), y: button.offsetWidth * 1.05 }
  }, [])

  // A stored peel puts the sticker straight where it was left.
  useLayoutEffect(() => {
    if (!peeled) return
    const spot = awaySpot()
    x.set(spot.x)
    y.set(spot.y)
    rotate.set(WOW_AWAY_ROTATE)
    pullX.set(0)
    pullY.set(0)
  }, [awaySpot, peeled, pullX, pullY, rotate, x, y])

  // The slap-on.
  useEffect(() => {
    if (!reduced && !landed) return
    const spring = toMotion(spring045)
    void animate(scale, 1, reduced ? { duration: 0 } : spring)
    void animate(opacity, 1, reduced ? { duration: 0 } : { duration: 0.12 })
    void animate(filter, `blur(0px) ${wowShade.rest}`, reduced ? { duration: 0 } : spring)
  }, [filter, landed, opacity, reduced, scale])

  // At rest the lifted corner breathes, slowly, while it's stuck on, in view and left alone.
  const breathing = onScreen && landed && !reduced && !peeled && !busy
  useEffect(() => {
    const controls = breathing
      ? animate(breath, [0, 1, 0], { duration: 5.2, ease: 'easeInOut', repeat: Infinity })
      : animate(breath, 0, { duration: 0.2 })
    return () => controls.stop()
  }, [breath, breathing])

  const comeAway = (velocity: { x: number; y: number }) => {
    play('open')
    const spot = awaySpot()
    if (reduced) {
      void animate(opacity, 0, { duration: 0.15 }).then(() => {
        x.set(spot.x)
        y.set(spot.y)
        rotate.set(WOW_AWAY_ROTATE)
        pullX.set(0)
        pullY.set(0)
        void animate(opacity, 1, { duration: 0.2 })
      })
    } else {
      const flatten = { duration: 0.28, ease: [0.2, 0, 0, 1] as const }
      void animate(pullX, 0, flatten)
      void animate(pullY, 0, flatten)
      const flight = toMotion({ type: 'spring', visualDuration: 0.62, bounce: 0.18 })
      void animate(x, spot.x, { ...flight, velocity: velocity.x })
      void animate(y, spot.y, { ...flight, velocity: velocity.y })
      // It tumbles the way it was thrown, a whole turn if thrown hard.
      const turns = Math.abs(velocity.x) > 500 ? Math.sign(velocity.x) * 360 : 0
      void animate(rotate, WOW_AWAY_ROTATE + turns, { ...flight, velocity: velocity.x * 0.4 })
      const hop = { duration: 0.75, times: [0, 0.15, 0.7, 1] }
      void animate(scale, [1, 1.08, 1.08, 1], hop)
      void animate(
        filter,
        [wowShade.rest, wowShade.lifted, wowShade.lifted, wowShade.rest].map(
          (shadow) => `blur(0px) ${shadow}`,
        ),
        hop,
      )
      // The word catches the light as the sticker leaves it: one quick turn of its rainbow.
      void animate(boost, boost.get() + 360, { duration: 1.1, ease: [0.33, 0, 0.2, 1] })
    }
    setPeeled(true)
  }

  const stickBack = () => {
    play('select')
    setPeeled(undefined)
    const spring = toMotion(swiftui.smooth)
    // A tumble's whole turns are dropped, so it doesn't spin back through them.
    const turned = rotate.get()
    rotate.set(turned - 360 * Math.round((turned - WOW_AWAY_ROTATE) / 360))
    void animate(x, 0, spring)
    void animate(y, 0, spring)
    void animate(rotate, WOW_ROTATE, spring)
    void animate(pullX, restPull.x, spring)
    void animate(pullY, restPull.y, spring)
    void animate(scale, 1, spring)
    void animate(filter, `blur(0px) ${wowShade.rest}`, spring)
  }

  // A press (a click, Enter or Space) peels it as a drag would, or sticks it back on.
  const press = () => {
    if (lifting.current) return
    if (peeled) {
      stickBack()
      return
    }
    if (reduced) {
      comeAway({ x: 0, y: 0 })
      return
    }
    lifting.current = true
    const lift = { duration: 0.32, ease: [0.3, 0, 0.2, 1] as const }
    void animate(pullX, 150, lift)
    void animate(pullY, -150, lift).then(() => {
      lifting.current = false
      if (alive.current) comeAway({ x: 420, y: -60 })
    })
  }

  // Under a hovering pointer the corner lifts further.
  const hover = (on: boolean) => {
    if (!fine || drag.current) return
    setBusy(on)
    if (peeled || lifting.current || reduced) return
    const spring = toMotion(swiftui.snappy)
    void animate(pullX, restPull.x * (on ? 1.7 : 1), spring)
    void animate(pullY, restPull.y * (on ? 1.7 : 1), spring)
  }

  const units = () => WOW_UNITS / (sticker.current?.offsetWidth ?? 27)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    if (peeled || reduced || lifting.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setBusy(true)
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      samples: [{ t: performance.now(), x: event.clientX, y: event.clientY }],
    }
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    if (!start) return
    const t = performance.now()
    start.samples = [
      ...start.samples.filter((sample) => t - sample.t < 90),
      { t, x: event.clientX, y: event.clientY },
    ]
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 3) return
    dragged.current = true
    const pull = localVector(event.clientX - start.x, event.clientY - start.y, WOW_ROTATE, units())
    // The corner already lifted gives way to the pull as it grows.
    const blend = Math.max(0, 1 - Math.hypot(pull.x, pull.y) / 120)
    pullX.set(pull.x + restPull.x * blend)
    pullY.set(pull.y + restPull.y * blend)
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    drag.current = undefined
    if (!start) return
    setBusy(false)
    if (!dragged.current) return
    const first = start.samples[0]
    const dt = Math.max(16, performance.now() - first.t) / 1000
    const velocity = { x: (event.clientX - first.x) / dt, y: (event.clientY - first.y) / dt }
    const { progress } = peelGeometry(WOW_UNITS, WOW_UNITS, pullX.get(), pullY.get(), WOW_ROUND)
    if (progress >= 0.4) {
      comeAway(velocity)
      return
    }
    const spring = toMotion(swiftui.smooth)
    const local = localVector(velocity.x, velocity.y, WOW_ROTATE, units())
    void animate(pullX, restPull.x, { ...spring, velocity: local.x })
    void animate(pullY, restPull.y, { ...spring, velocity: local.y })
  }

  return (
    <div ref={root}>
      <Para>
        {tasteLead}
        {/* The word, its closing mark and the sticker's place wrap as one, so the sticker never
            hangs off the column, and its place stays reserved once it has gone. */}
        <span className="whitespace-nowrap">
          <motion.span
            className="stickers-rainbow font-bold"
            data-resting={onScreen ? undefined : ''}
            style={rainbow}
          >
            wow.
          </motion.span>
          ”
          <span className="relative inline-block h-0 w-[1.5em] align-baseline">
            <motion.button
              ref={sticker}
              type="button"
              aria-label={peeled ? 'Stick the sticker back on' : 'Peel the sticker off'}
              className={cn(
                'group absolute -bottom-[0.42em] -left-[0.14em] size-[1.7em] touch-none rounded-full outline-offset-0 select-none focus-visible:outline-2 focus-visible:outline-focus-ring',
                peeled ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing',
              )}
              style={{ x, y, rotate, scale, opacity, filter }}
              onPointerEnter={() => hover(true)}
              onPointerLeave={() => hover(false)}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(event) => {
                // A keyboard press arrives as a click with no pointer; a drag's click isn't one.
                if (event.detail !== 0 && dragged.current) return
                press()
              }}
            >
              <PeelArt
                width={WOW_UNITS}
                height={WOW_UNITS}
                pullX={artX}
                pullY={artY}
                mark={false}
                shadowUnit={8}
                round={WOW_ROUND}
                // Off the word it lifts a little under the pointer, ready to go back.
                className={cn(
                  'size-full transition-transform duration-200 ease-out motion-reduce:transition-none',
                  peeled && 'group-hover:scale-[1.08] group-hover:rotate-3',
                )}
                face={
                  <image
                    href={stickerSrc('star-struck')}
                    width={WOW_UNITS}
                    height={WOW_UNITS}
                    className="dark:brightness-[.92]"
                  />
                }
                silhouette={
                  <image href={stickerSrc('star-struck')} width={WOW_UNITS} height={WOW_UNITS} />
                }
              />
            </motion.button>
          </span>
        </span>
      </Para>
    </div>
  )
}

const spring045 = { type: 'spring', visualDuration: 0.45, bounce: 0.3 } as const

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-wow-peel',
    name: 'Peel the sticker off “wow”',
    lens: 'Stickers',
    note: '“wow.” turns a slow rainbow, with a star-struck sticker stuck by it, one corner lifted and breathing. Click it, press Enter on it or drag it: it peels, tumbles into the margin, and the rainbow spins once. Click it there to stick it back.',
    credits: 'Star-struck sticker from Fluent UI Emoji 3D (MIT).',
    Demo: WowPeel,
  },
]
