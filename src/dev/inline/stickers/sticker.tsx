import { motion, useReducedMotion } from 'motion/react'
import type { CSSProperties } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'
import type { SpringConfig } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { LAND_AT, useAfter } from './shared'

/**
 * The die-cut filter (public/inline-lab/stickers/die-cut-filter.svg) as a live SVG filter: the
 * artwork's alpha grown by `rim` px into a white rim, anti-aliased, over a soft contact shadow.
 * Render it once beside what it filters and point `filter: url(#id)` at it; `id` must be unique.
 */
export function DieCutDefs({
  id,
  rim = 2.5,
  shadow = 0.18,
}: {
  id: string
  rim?: number
  shadow?: number
}) {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <defs>
        <filter
          id={id}
          x="-25%"
          y="-50%"
          width="150%"
          height="200%"
          colorInterpolationFilters="sRGB"
        >
          <feMorphology in="SourceAlpha" operator="dilate" radius={rim} result="grown" />
          <feGaussianBlur in="grown" stdDeviation="0.6" result="soft" />
          <feComponentTransfer in="soft" result="rim-alpha">
            <feFuncA type="linear" slope="3" intercept="-1" />
          </feComponentTransfer>
          <feFlood floodColor="#fff" />
          <feComposite in2="rim-alpha" operator="in" result="rim" />
          <feGaussianBlur in="rim-alpha" stdDeviation="2" result="shadow-blur" />
          <feOffset in="shadow-blur" dy="1.5" result="shadow-offset" />
          <feFlood floodColor="#000" floodOpacity={shadow} />
          <feComposite in2="shadow-offset" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="rim" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    </svg>
  )
}

/** A drop shadow as motion can tween it: always the same functions, so only numbers change. */
export const shade = (y: number, blur: number, alpha = 0.22) =>
  `drop-shadow(0px ${y}px ${blur}px rgba(0, 0, 0, ${alpha}))`

/** The slap-on: from a touch large and soft onto the page, its shadow pressing in. */
export const slap = {
  spring: toMotion(spring(0.42, 0.25)),
  hidden: (rotate: number, from = 1.28, blur = 4) => ({
    opacity: 0,
    scale: from,
    rotate: rotate * 2,
    filter: `blur(${blur}px) ${shade(6, 8)}`,
  }),
  rest: (rotate: number) => ({
    opacity: 1,
    scale: 1,
    rotate,
    filter: `blur(0px) ${shade(3, 4)}`,
  }),
}

const press = { scale: 0.94, filter: `blur(0px) ${shade(1.5, 2)}` }

/**
 * A sticker in a sentence: an inline-block that reserves its own width, so the line never
 * reflows, and never adds to the line's height (`margin-block`). It slaps on `delay` ms after
 * mount, lifts under a hovering pointer and squashes as it's pressed, playing `onPress` as it
 * springs back. The image is decoration; the words stay in the sentence.
 */
export function Sticker({
  src,
  size = '1.45em',
  rotate = -7,
  align = '-0.28em',
  margin = '-0.2em 0.1em',
  delay = LAND_AT,
  entrance = slap.spring,
  filterId,
  dim = true,
  onPress,
  onLanded,
  className,
  style,
}: {
  src: string
  size?: string
  rotate?: number
  align?: string
  margin?: string
  delay?: number
  entrance?: SpringConfig
  /** A live die-cut filter's id, for art without a baked rim. */
  filterId?: string
  /** Dim the art a little in dark mode, as the baked stickers want. */
  dim?: boolean
  onPress?: () => void
  onLanded?: () => void
  className?: string
  style?: CSSProperties
}) {
  const reduced = useReducedMotion() ?? false
  const landed = useAfter(delay)
  const rest = slap.rest(rotate)
  return (
    <motion.span
      aria-hidden="true"
      className={cn('relative inline-block select-none', onPress && 'cursor-pointer', className)}
      style={{ width: size, height: size, verticalAlign: align, margin, ...style }}
      initial={reduced ? rest : slap.hidden(rotate)}
      animate={landed || reduced ? rest : slap.hidden(rotate)}
      transition={entrance}
      onAnimationComplete={() => {
        if (landed) onLanded?.()
      }}
      whileHover={
        reduced
          ? undefined
          : {
              rotate: 0,
              scale: 1.08,
              filter: `blur(0px) ${shade(7, 10)}`,
              transition: toMotion(swiftui.snappy),
            }
      }
      whileTap={onPress ? { ...press, transition: toMotion(swiftui.interactive) } : undefined}
      onTap={onPress}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className={cn('size-full object-contain', dim && 'dark:brightness-[.92]')}
        style={filterId ? { filter: `url(#${filterId})` } : undefined}
      />
    </motion.span>
  )
}
