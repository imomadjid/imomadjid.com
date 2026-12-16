import { play } from 'cuelume'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { Lead, aboutCopy, labAsset } from '../kit'
import { useCalm } from './shared'

// An easter egg on the homepage's avatar, built here on a stand-in for it: poke Imo's photo and it
// wobbles, a little more each time. Keep poking and two hands grab it and lunge out of the page at
// you, his face with them: it comes right up to the screen, holds there a moment, and goes back.

const photo = '/images/imo-avatar.webp'
const hands = labAsset('egg/hands-cutout.webp')
/** Pokes in a row, each within `GAP` ms of the last, that bring the hands. */
const POKES = 5
const GAP = 700
/** The hands' width against the avatar's, as they close on it. */
const REACH = 4.2
const bounces = [0.15, 0.25, 0.35, 0.45]

/** The hands' whole part, seconds: the grab and a held breath (`GRAB` of it), then the lunge. */
const LUNGE = 0.66
const GRAB = 0.42
/** The lunge gathers speed to its end, for the hands and the face alike. */
const rush = [0.7, 0, 0.95, 0.5] as const
/** How long the face stays up close before it goes back, seconds. */
const CLOSE = 0.5
/** The face up close, against the shorter side of the screen, and its limits in px. */
const NEAR = 0.56
const nearest = (side: number) => Math.min(520, Math.max(200, side * NEAR))

type Scare = {
  /** The avatar's middle on screen, and its width. */
  x: number
  y: number
  size: number
  /** From there to the middle of the screen. */
  dx: number
  dy: number
  /** The face's width up close. */
  near: number
}

/**
 * The scare, fixed to the viewport and unclipped, so it can outgrow the card and the page: the
 * hands, and under them a copy of the photo that takes the photo's place while it is away.
 */
function Scared({
  scare,
  rotate,
  squash,
  away,
  onGone,
}: {
  scare: Scare
  /** The photo's wobble and squeeze, which its copy shares, so the two lie exactly together. */
  rotate: MotionValue<number>
  squash: MotionValue<number>
  /** The photo's own opacity: 0 while its copy is out. */
  away: MotionValue<number>
  onGone: () => void
}) {
  const calm = useCalm()
  /** The copy's size against the photo's, and how far it has come toward the screen's middle. */
  const zoom = useMotionValue(1)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const reach = scare.near / scare.size
  // The copy is laid out at its largest and scaled down to the photo, so up close it is drawn
  // from the whole file, not from a 48 px layer blown up.
  const scale = useTransform(
    [zoom, squash],
    ([by = 1, squeeze = 1]: number[]) => (by * squeeze) / reach,
  )
  // Its shadow comes with it: none in the page, deep up close.
  const boxShadow = useTransform(zoom, (by) => {
    const near = Math.min(1, Math.max(0, (by - 1) / (reach - 1)))
    return `0 ${24 * near}px ${72 * near}px rgb(0 0 0 / ${0.4 * near})`
  })

  const gone = useRef(onGone)
  useEffect(() => {
    gone.current = onGone
  })
  useEffect(() => {
    if (calm) return
    let live = true
    const hold = LUNGE * GRAB
    const dash = LUNGE * (1 - GRAB)
    const running = [
      // Let go of, the photo springs back from its squeeze as it leaves.
      animate(squash, 1, { ...toMotion(spring(0.5, 0.4)), delay: hold }),
      // The copy has lain over the photo since the grab; now it alone is the face.
      animate(away, 0, { duration: 0, delay: hold }),
    ]
    const go = async () => {
      // It rushes most of the way with the hands, and its own spring takes the speed it has
      // gathered on to the stop: up against the screen, with a little give.
      const rushing = { duration: dash, ease: rush, delay: hold }
      const out = [
        animate(zoom, reach * 0.88, rushing),
        animate(x, scare.dx, rushing),
        animate(y, scare.dy, rushing),
      ]
      running.push(...out)
      await Promise.all(out)
      if (!live) return
      const arrived = performance.now()
      const settle = animate(zoom, reach, toMotion(spring(0.3, 0.3)))
      running.push(settle)
      await settle
      if (!live) return
      // Then back to its place on `.smooth`: a spring that lands a thing has no bounce. A new
      // animation takes a value over at once, even one that waits, so the wait starts only now.
      const back = {
        ...toMotion(swiftui.smooth),
        delay: Math.max(0, CLOSE - (performance.now() - arrived) / 1000),
      }
      const home = [
        animate(zoom, 1, { ...back, restDelta: 0.01, restSpeed: 0.05 }),
        animate(x, 0, { ...back, restDelta: 0.5, restSpeed: 5 }),
        animate(y, 0, { ...back, restDelta: 0.5, restSpeed: 5 }),
      ]
      running.push(...home)
      await Promise.all(home)
      if (!live) return
      away.set(1)
      gone.current()
    }
    void go()
    return () => {
      live = false
      for (const each of running) each.stop()
      // However it ends (the card unmounting mid-scare too), the photo is back and at rest.
      away.set(1)
      squash.set(1)
    }
  }, [calm, scare, reach, zoom, x, y, squash, away])

  const width = scare.size * REACH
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
          style={{
            width: scare.near,
            height: scare.near,
            left: -scare.near / 2,
            top: -scare.near / 2,
            x,
            y,
            scale,
            rotate,
            boxShadow,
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
                times: [0, 0.17, GRAB, 1],
                // A quick grab, a held breath, then the lunge, gathering speed to the end.
                ease: [[0.2, 0.9, 0.3, 1], 'linear', [...rush]],
                opacity: { duration: LUNGE, times: [0, 0.1, 0.9, 1], ease: 'linear' },
              }
        }
        // With reduced motion the hands are all of it; otherwise the face's return ends it.
        onAnimationComplete={() => calm && onGone()}
      />
    </span>,
    document.body,
  )
}

export function AvatarDemo() {
  const calm = useCalm()
  const rotate = useMotionValue(0)
  const squash = useMotionValue(1)
  const away = useMotionValue(1)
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
      near: nearest(Math.min(window.innerWidth, window.innerHeight)),
    })
    // Grabbed: the photo is squeezed. It springs back as it is carried off.
    if (!calm) animate(squash, 0.84, { duration: 0.1, ease: 'easeOut' })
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
            style={{ opacity: away }}
          />
        </motion.button>
      </div>
      <Lead>{aboutCopy.intro}</Lead>
      {scare && <Scared scare={scare} rotate={rotate} squash={squash} away={away} onGone={gone} />}
    </>
  )
}
