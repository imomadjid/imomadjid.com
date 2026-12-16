import { LazyMotion, animate, domAnimation, m } from 'motion/react'
import type { MotionValue, Transition } from 'motion/react'
import { useEffect, useState } from 'react'

import hands from '#/assets/about/play/hands.webp'
import { spring, toMotion } from '#/lib/transition'

// The poke's scare, loaded at the first poke: two hands grab the photo and lunge out of the page
// at you, the face with them. It grows on exactly the hands' curve, never stops, and fades out on
// its way, so no one gets a long look at it. The photo itself never leaves the row: the face that
// flies is a copy, laid out at its largest and scaled down to the photo, so as it comes at you it
// is drawn from the whole file, not from a 48 px layer blown up.

export { hands }

/** Where the scare starts: the avatar's middle on screen and its width, and from there to the
    middle of the screen. */
export type Scare = { x: number; y: number; size: number; dx: number; dy: number }

/** The hands' width against the avatar's, as they close on it. */
const REACH = 4.2
/** The whole scare, seconds: the grab and a held breath (`GRAB` of it), then the lunge. */
const LUNGE = 0.66
const GRAB = 0.42
/** The lunge gathers speed to its end, for the hands and the face alike. */
const rush = [0.7, 0, 0.95, 0.5] as const
/** The hands' scale as the lunge starts and ends; the face grows by the same ratio. */
const HELD = 1.07
const FLOWN = 20
const GROWS = FLOWN / HELD
/** The face's grab and lunge, on the hands' times and curves from the grab on. */
const faceFlight: Transition = {
  duration: LUNGE,
  times: [0, GRAB, 1],
  ease: ['linear', [...rush]],
}
/** Where in the scare the face starts to fade, so it is gone as the hands are. */
const FADE = 0.86
/** The hands' box: the file's height over its width, and where the grip sits down it. */
const ASPECT = 379 / 640
const GRIP = 0.56

export default function AvatarScare({
  scare,
  photo,
  rotate,
  squash,
  squeeze,
  calm,
  onGone,
}: {
  scare: Scare
  /** The photo's own address, so the copy is the file already loaded. */
  photo: string
  /** The photo's wobble, which its copy shares, so the two lie exactly together as it leaves. */
  rotate: MotionValue<number>
  /** The photo's squeeze, which springs back as the face is carried off. */
  squash: MotionValue<number>
  /** How tight the hands squeeze the photo as they grab it. */
  squeeze: number
  calm: boolean
  onGone: () => void
}) {
  // Both are their own layers only while they move: the scare unmounts as they land.
  const [flying, setFlying] = useState(true)

  useEffect(() => {
    if (calm) return
    // Let go of, the photo springs back from its squeeze as its face is carried off.
    const back = animate(squash, 1, { ...toMotion(spring(0.5, 0.4)), delay: LUNGE * GRAB })
    return () => {
      back.stop()
      // However it ends (unmounting mid-scare too), the photo is at rest.
      squash.set(1)
    }
  }, [calm, squash])

  const width = scare.size * REACH
  const face = scare.size * GROWS
  const small = 1 / GROWS
  return (
    // A point at the avatar's middle, sized to nothing, so it covers nothing it doesn't draw.
    <LazyMotion features={domAnimation}>
      <span
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-50 block size-0"
        style={{ translate: `${scare.x}px ${scare.y}px` }}
      >
        {!calm && (
          <m.img
            src={photo}
            alt=""
            draggable={false}
            className="absolute block max-w-none rounded-full bg-surface-1 select-none"
            style={{
              width: face,
              height: face,
              left: -face / 2,
              top: -face / 2,
              rotate,
              willChange: flying ? 'transform' : undefined,
            }}
            initial={{ scale: squeeze * small, opacity: 0, x: 0, y: 0 }}
            // The hands' own keyframes and curves: it lies on the photo, unseen, through the grab,
            // takes its place as the lunge starts, and rushes at you with the hands, fading out
            // over their last stretch. Nothing holds and nothing comes back.
            animate={{
              scale: [squeeze * small, squeeze * small, squeeze],
              x: [0, 0, scare.dx],
              y: [0, 0, scare.dy],
              opacity: [0, 0, 1, 1, 0],
            }}
            transition={{
              scale: faceFlight,
              x: faceFlight,
              y: faceFlight,
              opacity: { duration: LUNGE, times: [0, GRAB - 0.001, GRAB, FADE, 1], ease: 'linear' },
            }}
          />
        )}
        <m.img
          src={hands}
          alt=""
          draggable={false}
          className="absolute block max-w-none origin-[50%_56%] select-none"
          style={{
            width,
            left: -width / 2,
            top: -width * ASPECT * GRIP,
            willChange: !calm && flying ? 'transform' : undefined,
          }}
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
          onAnimationComplete={() => {
            setFlying(false)
            onGone()
          }}
        />
      </span>
    </LazyMotion>
  )
}
