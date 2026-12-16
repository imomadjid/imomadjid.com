import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { spring, toMotion } from '#/lib/transition'

import { GAP, POKES, SQUEEZE, Scared, bounces, hands, photo } from '../live/avatar'
import type { Scare } from '../live/avatar'
import { useCalm } from '../live/shared'

/**
 * The avatar row with its poke easter egg (live-inline-avatar), as the row alone: the concept's
 * own component holds the row and the intro under it, so this is its poke with the intro taken
 * off it. The scare (the hands, and the face they carry off) is the concept's own, imported.
 */
export function PokeAvatar() {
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
    setScare({
      x,
      y,
      size: button.offsetWidth,
      dx: window.innerWidth / 2 - x,
      dy: window.innerHeight / 2 - y,
    })
    if (!calm) animate(squash, SQUEEZE, { duration: 0.1, ease: 'easeOut' })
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
      {scare && (
        <Scared
          scare={scare}
          rotate={rotate}
          squash={squash}
          onGone={() => {
            busy.current = false
            setScare(null)
          }}
        />
      )}
    </>
  )
}
