import { play } from 'cuelume'
import { motion, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { useOnScreen } from './on-screen'
import { LAND_AT, useAfter, useFinePointer, useSvgId } from './shared'

import './b.css'

// A contour-cut holographic sticker: a company's mark and its name printed on holographic vinyl
// that is cut along the outline of the two together, as a print shop's die-cut stickers are. The
// link's own image and text are the ink. Behind them an SVG draws the same mark and name again
// as a mask, grown by a few pixels and smoothed, and fills that outline with the foil: a rainbow
// that repeats along a slanted line and drifts along it, under a white streak of glare.
//
// Everything is placed in em from the link's own box, so nothing is measured: the SVG reaches
// `PAD` past the box on every side, and the mask's text sits on the link's baseline, which is
// `RISE` below the middle of a line whose height is 1em (half of Allo's ascent less its descent).

const PAD = 0.7
const GAP = 0.3
const RISE = 745 / 2048
const em = (value: number) => `${Math.round(value * 1000) / 1000}em`

/** How far the vinyl reaches past the ink, in px at the paragraph's 16px, and its white edge. */
const GROW = 3.6
const EDGE = 1.3

/** One repeat of the foil, as a vector in px, and how long it takes to drift that far. */
const FOIL = { x: 104, y: 40, seconds: 18 }
/** The glare's repeat, long enough that a sticker carries one streak. */
const GLARE = { x: 150, y: 52 }
/** How far the pointer slides the foil and the glare across a sticker, in px. */
const TURN = 46

// Light enough for dark ink to read on, and saturated enough to show on a white page, with two
// pale flashes where the foil's silver shows through.
const foilStops = [
  '#ff6fc4',
  '#ffb347',
  '#fff6a8',
  '#7df0a0',
  '#4fd0ff',
  '#eaf1ff',
  '#a487ff',
  '#ff6fc4',
]

/** The mark and the name grown by `grow` px into one smooth white shape, for a mask. */
function CutFilter({ id, grow }: { id: string; grow: number }) {
  return (
    <filter
      id={id}
      filterUnits="userSpaceOnUse"
      x="0"
      y="0"
      width="100%"
      height="100%"
      colorInterpolationFilters="sRGB"
    >
      <feMorphology in="SourceAlpha" operator="dilate" radius={grow} result="grown" />
      {/* A blur cut back to an edge rounds the square corners a dilate leaves. */}
      <feGaussianBlur in="grown" stdDeviation="1.7" result="soft" />
      <feComponentTransfer in="soft" result="cut">
        <feFuncA type="linear" slope="5" intercept="-1.9" />
      </feComponentTransfer>
      <feFlood floodColor="#fff" />
      <feComposite in2="cut" operator="in" />
    </filter>
  )
}

export function HoloSticker({
  href,
  logo,
  logoSize = 1.3,
  tilt,
  index,
  children,
}: {
  href: string
  logo: string
  /** The mark's height in em: taller than the name, so the cut has a shape to follow. */
  logoSize?: number
  tilt: number
  index: number
  children: string
}) {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const landed = useAfter(LAND_AT + index * 110)
  const id = useSvgId('stickers-b-holo')
  const link = useRef<HTMLAnchorElement>(null)
  const art = useRef<SVGSVGElement>(null)
  const foil = useRef<SVGLinearGradientElement>(null)
  const glare = useRef<SVGLinearGradientElement>(null)
  const onScreen = useOnScreen(link)
  // Where the pointer is across the sticker, -1 to 1: it slides the foil, as tilting one does.
  const turn = useSpring(0, toMotion(swiftui.snappy))

  useEffect(() => {
    const place = (value: number) => {
      foil.current?.setAttribute('gradientTransform', `translate(${value * TURN} 0)`)
      glare.current?.setAttribute('gradientTransform', `translate(${value * TURN * 1.6} 0)`)
    }
    place(turn.get())
    return turn.on('change', place)
  }, [turn])

  // The foil's drift rests while no one can see it.
  useEffect(() => {
    const svg = art.current
    if (!svg) return
    if (onScreen) svg.unpauseAnimations()
    else svg.pauseAnimations()
  }, [onScreen])

  const onMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (!fine || reduced) return
    const box = event.currentTarget.getBoundingClientRect()
    turn.set(((event.clientX - box.left) / box.width) * 2 - 1)
  }

  const shown = landed || reduced
  const markX = PAD
  const markY = PAD + 0.5 - logoSize / 2
  const mark = (
    <image
      href={logo}
      x={em(markX)}
      y={em(markY)}
      width={em(logoSize)}
      height={em(logoSize)}
      preserveAspectRatio="xMidYMid meet"
    />
  )
  const ink = (
    <>
      {mark}
      <text x={em(PAD + logoSize + GAP)} y="50%" dy={em(RISE)} fill="#fff">
        {children}
      </text>
    </>
  )

  return (
    <motion.a
      ref={link}
      href={href}
      className="stickers-b-holo relative isolate inline-block rounded-md leading-none font-semibold whitespace-nowrap text-neutral-900 select-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-focus-ring"
      style={{ paddingLeft: em(logoSize + GAP), marginInline: em(0.5) }}
      initial={
        reduced
          ? { opacity: 1, scale: 1, rotate: tilt }
          : { opacity: 0, scale: 1.3, rotate: tilt * 2.5 }
      }
      animate={
        shown
          ? { opacity: 1, scale: 1, rotate: tilt }
          : { opacity: 0, scale: 1.3, rotate: tilt * 3 }
      }
      transition={toMotion(spring(0.42, 0.25))}
      whileHover={
        reduced || !fine
          ? undefined
          : { rotate: 0, scale: 1.06, transition: toMotion(swiftui.snappy) }
      }
      whileTap={{ scale: 0.96, transition: toMotion(swiftui.interactive) }}
      onTapStart={() => play('tap')}
      onPointerMove={onMove}
      onPointerLeave={() => turn.set(0)}
    >
      <svg
        ref={art}
        aria-hidden="true"
        className="stickers-b-holo-vinyl pointer-events-none absolute -z-10 overflow-visible"
        style={{
          inset: em(-PAD),
          width: `calc(100% + ${em(PAD * 2)})`,
          height: `calc(100% + ${em(PAD * 2)})`,
        }}
      >
        <defs>
          <CutFilter id={`${id}-cut`} grow={GROW} />
          <CutFilter id={`${id}-edge`} grow={GROW + EDGE} />
          {/* White ink under the mark, as a print shop lays under colour on foil. */}
          <filter id={`${id}-under`} x="-20%" y="-20%" width="140%" height="140%">
            <feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="grown" />
            <feGaussianBlur in="grown" stdDeviation="0.5" result="soft" />
            <feComponentTransfer in="soft" result="cut">
              <feFuncA type="linear" slope="3" intercept="-0.6" />
            </feComponentTransfer>
            <feFlood floodColor="#fff" />
            <feComposite in2="cut" operator="in" />
          </filter>
          <mask
            id={`${id}-vinyl`}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="100%"
            height="100%"
          >
            <g filter={`url(#${id}-cut)`}>{ink}</g>
          </mask>
          <mask id={`${id}-rim`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <g filter={`url(#${id}-edge)`}>{ink}</g>
          </mask>
          <linearGradient
            id={`${id}-foil`}
            ref={foil}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2={FOIL.x}
            y2={FOIL.y}
            spreadMethod="repeat"
          >
            {foilStops.map((color, at) => (
              // The stops never reorder.
              // eslint-disable-next-line react/no-array-index-key
              <stop key={at} offset={at / (foilStops.length - 1)} stopColor={color} />
            ))}
            {!reduced && (
              <animateTransform
                attributeName="gradientTransform"
                type="translate"
                additive="sum"
                from="0 0"
                to={`${FOIL.x} ${FOIL.y}`}
                begin={`${-index * 3}s`}
                dur={`${FOIL.seconds}s`}
                repeatCount="indefinite"
              />
            )}
          </linearGradient>
          <linearGradient
            id={`${id}-glare`}
            ref={glare}
            gradientUnits="userSpaceOnUse"
            x1={index * 37}
            y1="0"
            x2={index * 37 + GLARE.x}
            y2={GLARE.y}
            spreadMethod="repeat"
          >
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.42" stopColor="#fff" stopOpacity="0.7" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.15" />
            <stop offset="0.56" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.68" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="#fff" mask={`url(#${id}-rim)`} />
        <g mask={`url(#${id}-vinyl)`}>
          <rect width="100%" height="100%" fill={`url(#${id}-foil)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-glare)`} />
        </g>
        <g filter={`url(#${id}-under)`}>{mark}</g>
      </svg>
      <img
        src={logo}
        alt=""
        draggable={false}
        className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 object-contain"
        style={{ width: em(logoSize), height: em(logoSize) }}
      />
      {children}
    </motion.a>
  )
}
