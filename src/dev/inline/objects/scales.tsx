import { play } from 'cuelume'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { Para } from '../kit'
import { curlToward, localPoint, PeelArt } from '../stickers/peel'
import { useSvgId } from '../stickers/shared'
import { DieCutDefs } from '../stickers/sticker'
import { useLive } from './ambient'
import { useAfter, useCanHover } from './shared'

// A balance scale after "legal situations", as a die-cut sticker: gold on indigo with a white
// rim and a soft shadow, stuck on a little askew. Its beam is live: it starts tipped (stress)
// and springs level as the paragraph lands (calm), then barely sways. The words around it tip
// and level it, a pointer tips it and curls the sticker's nearest corner, a click drops a weight.

// The drawing's frame: 40 x 34, the beam pivoting at (20, 9), its arms 12 long.
const frame = { width: 40, height: 34 }
const pivot = { x: 20, y: 9 }
const arm = 12
const stringLength = 9.5
const rotate = -5

type Weight = { side: -1 | 1; key: number }

/** The scale itself, drawn once for each layer of the sticker (its face, its outline). */
function ScaleArt({
  id,
  angle,
  lagging,
  weight,
}: {
  id: string
  angle: MotionValue<number>
  lagging: MotionValue<number>
  weight: Weight | null
}) {
  const beamGroup = useRef<SVGGElement>(null)
  const pans = useRef<(SVGGElement | null)[]>([])

  const draw = () => {
    const turn = angle.get()
    // The pans lag the beam a little and swing back, as hanging pans do.
    const swing = (turn - lagging.get()) * 0.9
    beamGroup.current?.setAttribute('transform', `rotate(${turn} ${pivot.x} ${pivot.y})`)
    const radians = (turn * Math.PI) / 180
    for (const [index, side] of [-1, 1].entries()) {
      const x = pivot.x + side * arm * Math.cos(radians)
      const y = pivot.y + side * arm * Math.sin(radians)
      pans.current[index]?.setAttribute('transform', `translate(${x} ${y}) rotate(${swing})`)
    }
  }
  useMotionValueEvent(angle, 'change', draw)
  useMotionValueEvent(lagging, 'change', draw)
  useEffect(draw)

  const gold = `url(#${id}-gold)`
  const ink = `url(#${id}-ink)`
  return (
    <g filter={`url(#${id}-cut)`}>
      {/* Foot and post. */}
      <path d="M13 30.5 Q20 25.6 27 30.5 Z" fill={ink} />
      <rect x="18.8" y="8" width="2.4" height="20.5" rx="1.2" fill={ink} />
      {[-1, 1].map((side, index) => (
        <g
          key={side}
          ref={(element) => {
            pans.current[index] = element
          }}
        >
          <path
            d={`M0 0 L-4.4 ${stringLength} M0 0 L4.4 ${stringLength}`}
            stroke="#4338ca"
            strokeWidth="0.9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M-5.6 ${stringLength} Q0 ${stringLength + 6} 5.6 ${stringLength} Z`}
            fill={gold}
            stroke="#f59e0b"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
          <AnimatePresence>
            {weight?.side === side && (
              <motion.circle
                key={weight.key}
                cx="0"
                r="2.3"
                fill="#fb5a3c"
                initial={{ cy: -12, opacity: 0 }}
                animate={{ cy: stringLength - 1.6, opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
                transition={{
                  cy: { type: 'spring', stiffness: 520, damping: 26 },
                  opacity: { duration: 0.1 },
                }}
              />
            )}
          </AnimatePresence>
        </g>
      ))}
      <g ref={beamGroup}>
        <rect
          x={pivot.x - arm - 1}
          y={pivot.y - 1.25}
          width={2 * arm + 2}
          height="2.5"
          rx="1.25"
          fill={gold}
        />
      </g>
      <circle cx={pivot.x} cy={pivot.y} r="2.5" fill={gold} stroke="#f59e0b" strokeWidth="0.5" />
      <circle cx={pivot.x - 0.7} cy={pivot.y - 0.8} r="0.8" fill="#fff" fillOpacity="0.85" />
    </g>
  )
}

export function Scales({ tipTo }: { tipTo: number | null }) {
  const reduce = useReducedMotion()
  const canHover = useCanHover()
  const entered = useAfter(700)
  const id = useSvgId('objects-scales')
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  // Where the words, the pointer or a weight hold the beam, and its own slow sway on top.
  const beam = useMotionValue(12)
  const sway = useMotionValue(0)
  const angle = useTransform(() => beam.get() + sway.get())
  const lagging = useSpring(angle, toMotion(spring(0.6, 0.3)))
  // The corner a pointer lifts, in the drawing's units.
  const pullX = useSpring(0, toMotion(swiftui.snappy))
  const pullY = useSpring(0, toMotion(swiftui.snappy))
  const [hoverTip, setHoverTip] = useState<number | null>(null)
  const [lifted, setLifted] = useState(false)
  const [weight, setWeight] = useState<Weight | null>(null)
  const [load, setLoad] = useState<-1 | 1 | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Where the beam wants to be: tipped by a weight, the pointer or the words, else level.
  const target = load ? load * 9 : (hoverTip ?? tipTo ?? 0)
  useEffect(() => {
    // Under reduced motion it rests where it is held, with no swing on the way.
    if (reduce) return beam.jump(target)
    if (!entered) return
    // Level is calm and bouncy; tipping follows the hand.
    const controls = animate(
      beam,
      target,
      toMotion(target === 0 ? swiftui.bouncy : swiftui.interactive),
    )
    return () => controls.stop()
  }, [entered, reduce, target, beam])

  // Left alone it is never quite still: two degrees either way, every six seconds.
  const idle = entered && target === 0 && !weight
  useEffect(() => {
    if (!live || !idle) return
    let frame = 0
    let start: number | null = null
    const tick = (now: number) => {
      start ??= now
      sway.set(Math.sin(((now - start) / 6000) * Math.PI * 2) * 2)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      void animate(sway, 0, toMotion(swiftui.smooth))
    }
  }, [live, idle, sway])

  const drop = () => {
    // One weight at a time: more clicks while it is on the pan do nothing.
    if (reduce || weight) return
    const side: -1 | 1 = beam.get() > 0 ? -1 : 1
    setHoverTip(null)
    const key = Date.now()
    setWeight({ side, key })
    timers.current = [
      setTimeout(() => {
        play('tap')
        setLoad(side)
      }, 170),
      setTimeout(() => {
        setLoad(null)
        setWeight(null)
      }, 1000),
    ]
  }

  const settle = () => {
    setHoverTip(null)
    setLifted(false)
    pullX.set(0)
    pullY.set(0)
  }

  const art = <ScaleArt id={id} angle={angle} lagging={lagging} weight={weight} />
  return (
    <button
      ref={button}
      type="button"
      aria-label="Balance scale"
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || !canHover || reduce) return
        setLifted(true)
        const point = localPoint(event, event.currentTarget, rotate, frame.width, frame.height)
        const pull = curlToward(point, frame.width, frame.height, 0.17)
        pullX.set(pull.x)
        pullY.set(pull.y)
        if (!weight) setHoverTip((point.x / frame.width - 0.5) * 20)
      }}
      onPointerLeave={settle}
      onClick={drop}
      className="relative mx-[0.1em] -my-[0.4em] inline-block h-[1.53em] w-[1.8em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.46em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe066" />
            <stop offset="1" stopColor="#fbb024" />
          </linearGradient>
          <linearGradient id={`${id}-ink`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6d6af7" />
            <stop offset="1" stopColor="#3f37c9" />
          </linearGradient>
        </defs>
      </svg>
      <DieCutDefs id={`${id}-cut`} rim={1.9} shadow={0.3} />
      <motion.span
        aria-hidden="true"
        className="block size-full"
        initial={false}
        animate={{ rotate: lifted ? 0 : rotate, scale: lifted ? 1.1 : 1 }}
        transition={toMotion(swiftui.snappy)}
      >
        <PeelArt
          width={frame.width}
          height={frame.height}
          pullX={pullX}
          pullY={pullY}
          face={art}
          silhouette={art}
          mark={false}
          shadowUnit={0.8}
          className="size-full dark:brightness-[.96]"
        />
      </motion.span>
    </button>
  )
}

function ScalesDemo() {
  const [tipTo, setTipTo] = useState<number | null>(null)
  const hoverWords = (tip: number) => ({
    onPointerEnter: () => setTipTo(tip),
    onPointerLeave: () => setTipTo(null),
  })
  return (
    <Para>
      I’m a software engineer at DocDraft, building experiences that{' '}
      <span
        className="transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
        {...hoverWords(0)}
      >
        help Americans
      </span>{' '}
      through{' '}
      <span
        className="transition-colors hover:text-neutral-900 dark:hover:text-neutral-100"
        {...hoverWords(10)}
      >
        high-stress, anxious
      </span>{' '}
      legal situations
      <Scales tipTo={tipTo} />. Before that, I was a UX engineer at Meeting.ai, where I designed and
      built apps across web and mobile that use AI before, during, and after meetings.
    </Para>
  )
}

export const scalesDemo = ScalesDemo
