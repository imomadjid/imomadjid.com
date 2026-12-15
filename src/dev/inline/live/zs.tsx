import { motion } from 'motion/react'
import { useCallback, useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { useWallColor } from './shared'

// Sleep Z's for inline use, after the avatar's (src/components/sleep-flight.ts): each floats up
// along a heading right of straight up, drifting on and slowing only a little, growing the whole
// way and fading over its last fifth, with a ring in the wall's colour under its fill so it cuts
// the text away as a badge does an avatar.

export type Z = { id: number; heading: number; sway: number }

/** A stream of Z's to send, each removed once it has floated away. */
export function useZs() {
  const [zs, setZs] = useState<Z[]>([])
  const next = useRef(0)
  const send = useCallback((heading = 20 + Math.random() * 10) => {
    next.current += 1
    const id = next.current
    setZs((current) => [...current, { id, heading, sway: (Math.random() - 0.5) * 6 }])
  }, [])
  const done = useCallback((id: number) => {
    setZs((current) => current.filter((z) => z.id !== id))
  }, [])
  return { zs, send, done }
}

/** One Z, as SVG text for its round stroke joins. */
function Glyph({ ring }: { ring: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-full overflow-visible">
      <text
        x="12"
        y="12"
        fontSize="20"
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        stroke={ring}
        strokeWidth={5}
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        Z
      </text>
    </svg>
  )
}

/**
 * The Z's in flight from a point (its parent's `left`/`top` origin): `distance` px over
 * `duration` s, from `from` to `to` em in size.
 */
export function ZLayer({
  zs,
  done,
  distance,
  duration,
  size = 0.55,
  className,
}: {
  zs: Z[]
  done: (id: number) => void
  distance: number
  duration: number
  size?: number
  className?: string
}) {
  const ring = useWallColor()
  return (
    <span aria-hidden="true" className={cn('pointer-events-none absolute block', className)}>
      {zs.map((z) => {
        const radians = (z.heading * Math.PI) / 180
        const dx = Math.sin(radians) * distance
        const dy = -Math.cos(radians) * distance
        return (
          <motion.span
            key={z.id}
            className="absolute block -translate-1/2 font-semibold text-purple-500 select-none dark:text-purple-400"
            style={{ width: `${size}em`, height: `${size}em`, left: 0, top: 0 }}
            initial={{ x: 0, y: 0, scale: 0.55, opacity: 0, rotate: 0 }}
            animate={{
              x: [0, dx * 0.5 + z.sway, dx],
              y: [0, dy * 0.52, dy],
              scale: [0.55, 0.85, 1.15],
              opacity: [0, 1, 1, 0],
              rotate: [0, z.heading * 0.4, z.heading * 0.5],
            }}
            transition={{
              duration,
              ease: [0.25, 0.6, 0.55, 1],
              opacity: { duration, times: [0, 0.08, 0.8, 1], ease: 'linear' },
            }}
            onAnimationComplete={() => done(z.id)}
          >
            <Glyph ring={ring} />
          </motion.span>
        )
      })}
    </span>
  )
}
