import { play } from 'cuelume'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, labAsset } from '../kit'
import { Chip, Chips, useAfter } from './shared'

// A balance scale after "legal situations": it starts tipped (stress) and springs level as the
// paragraph lands (calm). The words around it tip and level it, and a click drops a weight.

type Look = 'clay' | 'hairline' | 'sticker'

// The drawing's frame: a 32 x 24 box, the beam pivoting at (16, 6), its arms 11 long.
const pivot = { x: 16, y: 6 }
const arm = 11
const stringLength = 8.5

function ScaleDrawing({
  look,
  beam,
  weight,
}: {
  look: Exclude<Look, 'sticker'>
  beam: ReturnType<typeof useMotionValue<number>>
  weight: { side: -1 | 1; key: number } | null
}) {
  const id = useId()
  // The pans lag the beam a little and swing back, as hanging pans do.
  const lagging = useSpring(beam, toMotion(spring(0.6, 0.3)))
  const beamGroup = useRef<SVGGElement>(null)
  const pans = useRef<(SVGGElement | null)[]>([])

  const draw = () => {
    const angle = beam.get()
    const swing = (angle - lagging.get()) * 0.9
    beamGroup.current?.setAttribute('transform', `rotate(${angle} ${pivot.x} ${pivot.y})`)
    const radians = (angle * Math.PI) / 180
    for (const [index, side] of [-1, 1].entries()) {
      const x = pivot.x + side * arm * Math.cos(radians)
      const y = pivot.y + side * arm * Math.sin(radians)
      pans.current[index]?.setAttribute('transform', `translate(${x} ${y}) rotate(${swing})`)
    }
  }
  useMotionValueEvent(beam, 'change', draw)
  useMotionValueEvent(lagging, 'change', draw)
  useEffect(draw)

  const clay = look === 'clay'
  const fill = clay ? `url(#${id}-clay)` : 'none'
  const stroke = clay ? 'var(--objects-scale-stroke)' : 'currentColor'
  const width = clay ? 0.9 : 1.25

  return (
    <svg
      viewBox="0 0 32 24"
      aria-hidden="true"
      className={cn(
        'block size-full overflow-visible',
        clay
          ? '[--objects-scale-stroke:#8a8a8a] dark:[--objects-scale-stroke:#a3a3a3]'
          : 'text-neutral-500',
      )}
    >
      <defs>
        <radialGradient id={`${id}-clay`} cx="30%" cy="25%" r="80%">
          <stop offset="0" className="[stop-color:#ffffff] dark:[stop-color:#e5e5e5]" />
          <stop offset="0.45" className="[stop-color:#f5f5f5] dark:[stop-color:#d4d4d4]" />
          <stop offset="1" className="[stop-color:#d4d4d4] dark:[stop-color:#a3a3a3]" />
        </radialGradient>
      </defs>
      {/* Post and foot. */}
      <path
        d="M12 22.5 Q16 20.2 20 22.5 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={width}
        strokeLinejoin="round"
      />
      <rect
        x="15.2"
        y="6"
        width="1.6"
        height="15.5"
        rx="0.8"
        fill={fill}
        stroke={stroke}
        strokeWidth={width}
      />
      <g ref={beamGroup}>
        <rect
          x={pivot.x - arm - 0.6}
          y={pivot.y - 0.7}
          width={2 * arm + 1.2}
          height="1.4"
          rx="0.7"
          fill={fill}
          stroke={stroke}
          strokeWidth={width}
        />
      </g>
      {/* The pivot, with a gold hairline. */}
      <circle cx={pivot.x} cy={pivot.y} r="1.5" fill={fill} stroke={stroke} strokeWidth={width} />
      <circle
        cx={pivot.x}
        cy={pivot.y}
        r="1.5"
        fill="none"
        stroke="oklch(0.78 0.09 85)"
        strokeWidth="0.5"
      />
      {[-1, 1].map((side, index) => (
        <g
          key={side}
          ref={(element) => {
            pans.current[index] = element
          }}
        >
          <path
            d={`M0 0 L-3.6 ${stringLength} M0 0 L3.6 ${stringLength}`}
            stroke={stroke}
            strokeWidth={clay ? 0.5 : 0.75}
            fill="none"
          />
          <path
            d={`M-4.6 ${stringLength} Q0 ${stringLength + 4.2} 4.6 ${stringLength} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth={width}
            strokeLinejoin="round"
          />
          <AnimatePresence>
            {weight?.side === side && (
              <motion.circle
                key={weight.key}
                cx="0"
                r="1.5"
                fill={clay ? `url(#${id}-clay)` : 'currentColor'}
                stroke={stroke}
                strokeWidth={clay ? 0.5 : 0}
                initial={{ cy: -10, opacity: 0 }}
                animate={{ cy: stringLength + 0.5, opacity: 1 }}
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
    </svg>
  )
}

function Scales({ look, tipTo }: { look: Look; tipTo: number | null }) {
  const reduce = useReducedMotion()
  const entered = useAfter(700)
  const beam = useMotionValue(reduce ? 0 : 12)
  const [hoverTip, setHoverTip] = useState<number | null>(null)
  const [weight, setWeight] = useState<{ side: -1 | 1; key: number } | null>(null)
  const [load, setLoad] = useState<-1 | 1 | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Where the beam wants to be: tipped by the pointer or the words, else level.
  const target = load ? load * 9 : (hoverTip ?? tipTo ?? 0)
  useEffect(() => {
    if (!entered || reduce) return
    // Level is calm and bouncy; tipping follows the hand.
    void animate(beam, target, toMotion(target === 0 ? swiftui.bouncy : swiftui.interactive))
  }, [entered, reduce, target, beam])

  const drop = () => {
    if (reduce) return
    const side: -1 | 1 = beam.get() > 0 ? -1 : 1
    setHoverTip(null)
    const key = Date.now()
    setWeight({ side, key })
    timers.current.push(
      setTimeout(() => {
        play('tap')
        setLoad(side)
      }, 170),
      setTimeout(() => {
        setLoad(null)
        setWeight((current) => (current?.key === key ? null : current))
      }, 1000),
    )
  }

  const tilt = look === 'sticker'
  return (
    <button
      type="button"
      aria-label="Balance scale"
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || weight) return
        const box = event.currentTarget.getBoundingClientRect()
        setHoverTip(((event.clientX - box.left) / box.width - 0.5) * 20)
      }}
      onPointerLeave={() => setHoverTip(null)}
      onClick={drop}
      className={cn(
        'relative -my-2 ml-0.5 inline-block cursor-pointer touch-manipulation rounded-md p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
        tilt ? 'size-[1.4em] align-[-0.32em]' : 'h-[1.12em] w-[1.5em] align-[-0.2em]',
      )}
    >
      {tilt ? (
        <span className="block size-full -rotate-6">
          <motion.img
            src={labAsset('stickers/balance-scale-sticker.png')}
            alt=""
            draggable={false}
            className="block size-full"
            style={{ rotate: beam }}
          />
        </span>
      ) : (
        <ScaleDrawing look={look} beam={beam} weight={weight} />
      )}
    </button>
  )
}

function ScalesDemo() {
  const [look, setLook] = useState<Look>('clay')
  const [tipTo, setTipTo] = useState<number | null>(null)
  const hoverWords = (tip: number) => ({
    onPointerEnter: () => setTipTo(tip),
    onPointerLeave: () => setTipTo(null),
  })
  return (
    <div>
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
        legal situations <Scales look={look} tipTo={tipTo} />. Before that, I was a UX engineer at
        Meeting.ai, where I designed and built apps across web and mobile that use AI before,
        during, and after meetings.
      </Para>
      <Chips>
        {(['clay', 'hairline', 'sticker'] as const).map((each) => (
          <Chip key={each} on={look === each} onToggle={() => setLook(each)}>
            {each}
          </Chip>
        ))}
      </Chips>
    </div>
  )
}

export const scalesDemo = ScalesDemo
