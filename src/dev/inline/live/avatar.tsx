import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { spring, toMotion } from '#/lib/transition'

import { Lead, aboutCopy, labAsset } from '../kit'
import { useCalm } from './shared'

// An easter egg on the homepage's avatar, built here on a stand-in for it: poke Imo's photo and it
// wobbles, a little more each time. Keep poking and two hands grab it and lunge out of the page at
// you, his face with them: it grows on exactly the hands' curve, never stops, and fades out on its
// way, so no one gets a long look at it. The photo itself never leaves the row.

export const photo = '/images/imo-avatar.webp'
export const hands = labAsset('egg/hands-cutout.webp')
/** Pokes in a row, each within `GAP` ms of the last, that bring the hands. */
export const POKES = 5
export const GAP = 700
/** The hands' width against the avatar's, as they close on it. */
const REACH = 4.2
export const bounces = [0.15, 0.25, 0.35, 0.45]

/** The whole scare, seconds: the grab and a held breath (`GRAB` of it), then the lunge. */
const LUNGE = 0.66
const GRAB = 0.42
/** The lunge gathers speed to its end, for the hands and the face alike. */
const rush = [0.7, 0, 0.95, 0.5] as const
/** The hands' scale as the lunge starts and ends; the face grows by the same ratio. */
const HELD = 1.07
const FLOWN = 20
const GROWS = FLOWN / HELD
/** Where in the scare the face starts to fade, so it is gone as the hands are. */
const FADE = 0.86
/** How tight the hands squeeze the photo as they grab it. */
export const SQUEEZE = 0.84

export type Scare = {
  /** The avatar's middle on screen, and its width. */
  x: number
  y: number
  size: number
  /** From there to the middle of the screen. */
  dx: number
  dy: number
}

/**
 * The scare, fixed to the viewport and unclipped, so it can outgrow the card and the page: the
 * hands, and under them a copy of the face that they carry off while the photo stays put.
 */
export function Scared({
  scare,
  rotate,
  squash,
  onGone,
}: {
  scare: Scare
  /** The photo's wobble, which its copy shares, so the two lie exactly together as it leaves. */
  rotate: MotionValue<number>
  /** The photo's squeeze, which springs back as the face is carried off. */
  squash: MotionValue<number>
  onGone: () => void
}) {
  const calm = useCalm()

  useEffect(() => {
    if (calm) return
    // Let go of, the photo springs back from its squeeze as its face is carried off.
    const back = animate(squash, 1, { ...toMotion(spring(0.5, 0.4)), delay: LUNGE * GRAB })
    return () => {
      back.stop()
      // However it ends (the card unmounting mid-scare too), the photo is at rest.
      squash.set(1)
    }
  }, [calm, squash])

  const width = scare.size * REACH
  // The face is laid out at its largest and scaled down to the photo, so as it comes at you it
  // is drawn from the whole file, not from a 48 px layer blown up.
  const face = scare.size * GROWS
  const small = 1 / GROWS
  return createPortal(
    <span
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-[70] block size-0"
      style={{ translate: `${scare.x}px ${scare.y}px` }}
    >
      {!calm && (
        <motion.img
          src={photo}
          alt=""
          draggable={false}
          className="absolute block max-w-none rounded-full bg-surface-1 will-change-transform select-none"
          style={{ width: face, height: face, left: -face / 2, top: -face / 2, rotate }}
          initial={{ scale: SQUEEZE * small, opacity: 0, x: 0, y: 0 }}
          // The hands' own keyframes and curves: it lies on the photo, unseen, through the grab,
          // takes its place as the lunge starts, and rushes at you with the hands, fading out
          // over their last stretch. Nothing holds and nothing comes back.
          animate={{
            scale: [SQUEEZE * small, SQUEEZE * small, SQUEEZE],
            x: [0, 0, scare.dx],
            y: [0, 0, scare.dy],
            opacity: [0, 0, 1, 1, 0],
          }}
          transition={{
            duration: LUNGE,
            times: [0, GRAB, 1],
            ease: ['linear', [...rush]],
            opacity: {
              duration: LUNGE,
              times: [0, GRAB - 0.001, GRAB, FADE, 1],
              ease: 'linear',
            },
          }}
        />
      )}
      <motion.img
        src={hands}
        alt=""
        draggable={false}
        className="absolute block max-w-none origin-[50%_56%] will-change-transform select-none"
        style={{ width, left: -width / 2, top: -width * (379 / 640) * 0.56 }}
        initial={{ scale: calm ? 1 : 0.55, opacity: 0 }}
        animate={
          calm
            ? { opacity: [0, 1, 1, 0] }
            : {
                scale: [0.55, 1, HELD, FLOWN],
                // The lunge heads for the middle of the screen, so both hands come at you.
                x: [0, 0, 0, scare.dx],
                y: [0, 0, 0, scare.dy],
                opacity: [0, 1, 1, 0],
              }
        }
        transition={
          calm
            ? { duration: 1.1, times: [0, 0.2, 0.7, 1], ease: 'linear' }
            : {
                duration: LUNGE,
                times: [0, 0.17, GRAB, 1],
                // A quick grab, a held breath, then the lunge, gathering speed to the end.
                ease: [[0.2, 0.9, 0.3, 1], 'linear', [...rush]],
                opacity: { duration: LUNGE, times: [0, 0.1, 0.9, 1], ease: 'linear' },
              }
        }
        // The hands and the face end together; either way the hands' end is the scare's.
        onAnimationComplete={onGone}
      />
    </span>,
    document.body,
  )
}

export function AvatarDemo() {
  const calm = useCalm()
  const rotate = useMotionValue(0)
  const squash = useMotionValue(1)
  const [scare, setScare] = useState<Scare | null>(null)
  const streak = useRef({ count: 0, at: 0 })
  const busy = useRef(false)
  const loaded = useRef(false)

  // However the scare ends (its animation, or the card unmounting), pokes count again.
  useEffect(
    () => () => {
      busy.current = false
    },
    [],
  )

  const poke = (button: HTMLButtonElement) => {
    // The hands are fetched at the first poke, so a page that never pokes never loads them.
    if (!loaded.current) {
      loaded.current = true
      new Image().src = hands
    }
    // While the scare is on, more pokes do nothing: one at a time.
    if (busy.current) return
    play('select')
    const now = performance.now()
    const count = now - streak.current.at < GAP ? streak.current.count + 1 : 1
    streak.current = { count, at: now }
    if (!calm) {
      const bounce = bounces[Math.min(bounces.length - 1, count - 1)] ?? 0.15
      animate(rotate, 0, {
        ...toMotion(spring(0.45, bounce)),
        velocity: (count % 2 ? 1 : -1) * (240 + count * 90),
      })
    }
    if (count < POKES) return
    streak.current = { count: 0, at: 0 }
    busy.current = true
    const box = button.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    // The box's middle holds still while the photo wobbles; its width doesn't, so take the layout's.
    setScare({
      x,
      y,
      size: button.offsetWidth,
      dx: window.innerWidth / 2 - x,
      dy: window.innerHeight / 2 - y,
    })
    // Grabbed: the photo is squeezed. It springs back as its face is carried off.
    if (!calm) animate(squash, SQUEEZE, { duration: 0.1, ease: 'easeOut' })
  }
  const gone = () => {
    busy.current = false
    setScare(null)
  }

  return (
    <>
      {/* A stand-in for the homepage's avatar row (src/components/profile-avatar.tsx). */}
      <div className="mb-10 flex items-center">
        <motion.button
          type="button"
          aria-label="Imo"
          className="relative block size-12 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          style={{ rotate, scale: squash }}
          onClick={(event) => poke(event.currentTarget)}
        >
          <motion.img
            src={photo}
            alt="Imo smiling in a field of blue flowers"
            width={144}
            height={144}
            draggable={false}
            className="block size-full rounded-full bg-surface-1 select-none"
          />
        </motion.button>
      </div>
      <Lead>{aboutCopy.intro}</Lead>
      {scare && <Scared scare={scare} rotate={rotate} squash={squash} onGone={gone} />}
    </>
  )
}
