import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { useCanHover } from './shared'

// One outline that is a browser window or a phone: a single rounded rect whose box and corner
// morph between the two, the title bar giving way to the island.

// Each shape in a 20 x 20 frame: the browser landscape, the phone portrait.
const browser = { x: 2, y: 4.5, width: 16, height: 11, rx: 2 }
const phone = { x: 6, y: 3, width: 8, height: 14, rx: 3 }
const mix = (key: keyof typeof browser) => (t: number) =>
  browser[key] + (phone[key] - browser[key]) * t

function MorphGlyph({ shape }: { shape: number }) {
  const reduce = useReducedMotion()
  const t = useMotionValue(shape)
  useEffect(() => {
    if (reduce) return t.set(shape)
    const controls = animate(t, shape, toMotion(swiftui.snappy))
    return () => controls.stop()
  }, [shape, reduce, t])

  const x = useTransform(t, mix('x'))
  const y = useTransform(t, mix('y'))
  const width = useTransform(t, mix('width'))
  const height = useTransform(t, mix('height'))
  const rx = useTransform(t, mix('rx'))
  // The title bar: a line under the top, with two dots; it fades as the island comes in.
  const barOpacity = useTransform(t, [0, 0.6], [1, 0])
  const barY = useTransform(() => y.get() + 3)
  const barX2 = useTransform(() => x.get() + width.get())
  const dotY = useTransform(() => y.get() + 1.5)
  const dot1 = useTransform(() => x.get() + 2)
  const dot2 = useTransform(() => x.get() + 3.8)
  const islandOpacity = useTransform(t, [0.4, 1], [0, 1])
  const islandY = useTransform(() => y.get() + 1.1)

  if (reduce)
    return (
      <svg viewBox="0 0 20 20" aria-hidden="true" className="block size-full">
        {[browser, phone].map((box, index) => (
          <g
            key={index}
            className="transition-opacity duration-300"
            style={{ opacity: index === shape ? 1 : 0 }}
          >
            <rect {...box} fill="none" stroke="currentColor" strokeWidth="1.25" />
            {index === 0 ? (
              <path
                d={`M${box.x} ${box.y + 3} H${box.x + box.width}`}
                stroke="currentColor"
                strokeWidth="1"
              />
            ) : (
              <rect x="8.5" y={box.y + 1.1} width="3" height="1.1" rx="0.55" fill="currentColor" />
            )}
          </g>
        ))}
      </svg>
    )

  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="block size-full overflow-visible">
      <motion.rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={rx}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <motion.g style={{ opacity: barOpacity }}>
        <motion.line x1={x} x2={barX2} y1={barY} y2={barY} stroke="currentColor" strokeWidth="1" />
        <motion.circle cx={dot1} cy={dotY} r="0.6" fill="currentColor" />
        <motion.circle cx={dot2} cy={dotY} r="0.6" fill="currentColor" />
      </motion.g>
      <motion.rect
        x="8.5"
        y={islandY}
        width="3"
        height="1.1"
        rx="0.55"
        fill="currentColor"
        style={{ opacity: islandOpacity }}
      />
    </svg>
  )
}

function WebMobileMorph() {
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  // 0 is the browser, 1 the phone.
  const [shape, setShape] = useState(canHover ? 0 : 1)
  const [hovering, setHovering] = useState<'web' | 'mobile' | null>(null)

  // As the paragraph lands: browser to phone and back, once, as if saying "both".
  useEffect(() => {
    if (reduce) return
    const timers = [setTimeout(() => setShape(1), 700), setTimeout(() => setShape(0), 1500)]
    return () => timers.forEach(clearTimeout)
  }, [reduce])

  const word = (which: 'web' | 'mobile') => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      setHovering(which)
      setShape(which === 'web' ? 0 : 1)
    },
    onPointerLeave: () => setHovering(null),
    className: cn(
      'cursor-default transition-colors duration-200',
      hovering === which && 'text-neutral-900 dark:text-neutral-100',
    ),
  })

  return (
    <Para>
      I’m a software engineer at DocDraft, building experiences that help Americans through
      high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where I
      designed and built apps across <span {...word('web')}>web</span> and{' '}
      <span {...word('mobile')}>mobile</span>{' '}
      <button
        type="button"
        aria-label={shape === 0 ? 'Browser window; switch to phone' : 'Phone; switch to browser'}
        onClick={() => setShape((current) => (current === 0 ? 1 : 0))}
        className="relative mx-px -my-2 inline-block size-[1.1em] cursor-pointer touch-manipulation rounded-[4px] p-0 align-[-0.18em] text-neutral-500 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <MorphGlyph shape={shape} />
      </button>{' '}
      that use AI before, during, and after meetings.
    </Para>
  )
}

export const webMobileMorph = WebMobileMorph
