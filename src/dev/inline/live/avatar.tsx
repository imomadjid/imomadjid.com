import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { spring, toMotion } from '#/lib/transition'

import { Lead, aboutCopy, labAsset } from '../kit'
import { useCalm } from './shared'

// An easter egg on the homepage's avatar, built here on a stand-in for it: poke Imo's photo and it
// wobbles, a little more each time. Keep poking and two hands grab it, lunge out of the page at
// you and are gone.

const hands = labAsset('egg/hands-cutout.webp')
/** Pokes in a row, each within `GAP` ms of the last, that bring the hands. */
const POKES = 5
const GAP = 700
/** The hands' width against the avatar's, as they close on it. */
const REACH = 4.2
const bounces = [0.15, 0.25, 0.35, 0.45]

/** The whole scare, seconds. */
const LUNGE = 0.66

type Scare = { x: number; y: number; width: number; dx: number; dy: number }

export function AvatarDemo() {
  const calm = useCalm()
  const rotate = useMotionValue(0)
  const squash = useMotionValue(1)
  const [scare, setScare] = useState<Scare | null>(null)
  const streak = useRef({ count: 0, at: 0 })
  const busy = useRef(false)
  const loaded = useRef(false)

  // However the hands leave (the animation ending, or the card unmounting), pokes count again.
  useEffect(
    () => () => {
      busy.current = false
    },
    [],
  )

  const poke = (button: HTMLButtonElement) => {
    // The photo is fetched at the first poke, so a page that never pokes never loads it.
    if (!loaded.current) {
      loaded.current = true
      new Image().src = hands
    }
    // While the hands are out, more pokes do nothing: one scare at a time.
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
    // The box's middle holds still while the photo wobbles; its width doesn't, so take the layout's.
    setScare({
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      width: button.offsetWidth * REACH,
      dx: window.innerWidth / 2 - (box.left + box.width / 2),
      dy: window.innerHeight / 2 - (box.top + box.height / 2),
    })
    if (!calm) {
      // Grabbed: the photo is squeezed, then springs back once it is let go.
      animate(squash, 0.84, { duration: 0.1, ease: 'easeOut' })
      window.setTimeout(() => {
        animate(squash, 1, toMotion(spring(0.5, 0.4)))
      }, 260)
    }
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
          <img
            src="/images/imo-avatar.webp"
            alt="Imo smiling in a field of blue flowers"
            width={144}
            height={144}
            draggable={false}
            className="block size-full rounded-full bg-surface-1 select-none"
          />
        </motion.button>
      </div>
      <Lead>{aboutCopy.intro}</Lead>
      {scare &&
        createPortal(
          // Fixed to the viewport and unclipped, so the hands can outgrow the card and the page.
          <span
            aria-hidden="true"
            className="pointer-events-none fixed top-0 left-0 z-[70] block size-0"
            style={{ translate: `${scare.x}px ${scare.y}px` }}
          >
            <motion.img
              src={hands}
              alt=""
              draggable={false}
              className="absolute block max-w-none origin-[50%_56%] will-change-transform select-none"
              style={{
                width: scare.width,
                left: -scare.width / 2,
                top: -scare.width * (379 / 640) * 0.56,
              }}
              initial={{ scale: calm ? 1 : 0.55, opacity: 0 }}
              animate={
                calm
                  ? { opacity: [0, 1, 1, 0] }
                  : {
                      scale: [0.55, 1, 1.07, 20],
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
                      times: [0, 0.17, 0.42, 1],
                      // A quick grab, a held breath, then the lunge, gathering speed to the end.
                      ease: [[0.2, 0.9, 0.3, 1], 'linear', [0.7, 0, 0.95, 0.5]],
                      opacity: { duration: LUNGE, times: [0, 0.1, 0.9, 1], ease: 'linear' },
                    }
              }
              onAnimationComplete={gone}
            />
          </span>,
          document.body,
        )}
    </>
  )
}
