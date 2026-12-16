import { play } from 'cuelume'
import { motion, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { HoloFilmDefs, HoloFilmPaint, useHoloFilm, useSvgRest } from './holo-film'
import { useOnScreen } from './on-screen'
import { LAND_AT, useAfter, useFinePointer, useSvgId } from './shared'

import './b.css'

// A die-cut company sticker: the mark and the name printed on vinyl that is cut along the
// outline of the two together, as a print shop's die-cut stickers are. The link's own image and
// text are the ink. Behind them an SVG draws the same mark and name again as a mask, grown by a
// few pixels and smoothed into one outline, and fills it with the vinyl: matte white, or
// holographic film (./holo-film), or the film inside a white printed edge.
//
// Everything is placed in em from the link's own box, so nothing is measured: the SVG reaches
// `PAD` past the box on every side, and the mask's text sits on the link's baseline, which is
// `RISE` below the middle of a line whose height is 1em (half of Allo's ascent less its descent).

const PAD = 0.7
const GAP = 0.3
const RISE = 745 / 2048
const em = (value: number) => `${Math.round(value * 1000) / 1000}em`

/**
 * How far the vinyl reaches past the ink, in px at the paragraph's 16px: about 5% of a
 * sticker's width, as die-cut borders are. The film of a white-edged sticker stops `EDGE` short.
 */
const GROW = 3.2
const EDGE = 1.2

export const vinyls = ['holographic, white edge', 'holographic', 'white vinyl'] as const
export type Vinyl = (typeof vinyls)[number]

/**
 * The mark and the name grown by `grow` px into one smooth white shape, for a mask. `crisp` cuts
 * its edge harder, for print that ends inside the vinyl: ink has a sharper edge than a cutter's.
 */
function CutFilter({ id, grow, crisp = false }: { id: string; grow: number; crisp?: boolean }) {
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
      {/* A blur cut back to an edge rounds the square corners a dilate leaves and fills the
          small gaps between letters, as a cutter's path does. */}
      <feGaussianBlur in="grown" stdDeviation="1.6" result="soft" />
      <feComponentTransfer in="soft" result="cut">
        <feFuncA type="linear" slope={crisp ? 14 : 6} intercept={crisp ? -6.27 : -2.4} />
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
  vinyl,
  tilt,
  index,
  children,
}: {
  href: string
  logo: string
  /** The mark's height in em: taller than the name, so the cut has a shape to follow. */
  logoSize?: number
  vinyl: Vinyl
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
  const onScreen = useOnScreen(link)
  const { film, turn: slide, lightAt } = useHoloFilm()
  // Where the pointer is across the sticker, -1 to 1: it slides the film, as tilting one does.
  const turn = useSpring(0, toMotion(swiftui.snappy))
  const foil = vinyl !== 'white vinyl'

  useEffect(() => {
    slide(turn.get())
    return turn.on('change', slide)
    // `foil` too: the film's gradients are new elements when the vinyl changes.
  }, [turn, slide, foil])

  // The film's slow tilt rests while no one can see it.
  useSvgRest(art, !onScreen)

  const onMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (!fine || !foil) return
    const box = event.currentTarget.getBoundingClientRect()
    const frame = art.current?.getBoundingClientRect()
    if (frame) lightAt(event.clientX - frame.left, event.clientY - frame.top)
    if (!reduced) turn.set(((event.clientX - box.left) / box.width) * 2 - 1)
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
      className="stickers-b-holo stickers-b-film-host relative isolate inline-block rounded-md leading-none font-semibold whitespace-nowrap text-[#171717] select-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-focus-ring"
      style={{ paddingLeft: em(logoSize + GAP), marginInline: em(0.45) }}
      initial={
        reduced
          ? { opacity: 1, scale: 1, rotate: tilt }
          : { opacity: 0, scale: 1.3, rotate: tilt * 2.5 }
      }
      animate={
        shown
          ? { opacity: 1, scale: 1, rotate: tilt }
          : { opacity: 0, scale: 1.3, rotate: tilt * 2.5 }
      }
      transition={toMotion(spring(0.42, 0.25))}
      whileHover={
        reduced || !fine
          ? undefined
          : { rotate: 0, scale: 1.05, transition: toMotion(swiftui.snappy) }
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
          {vinyl === 'holographic, white edge' && (
            <>
              <CutFilter id={`${id}-inner`} grow={GROW - EDGE} crisp />
              <mask
                id={`${id}-film`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="0"
                width="100%"
                height="100%"
              >
                <g filter={`url(#${id}-inner)`}>{ink}</g>
              </mask>
            </>
          )}
          {foil && (
            <>
              {/* White ink under the mark, as a print shop lays under colour on film. */}
              <filter id={`${id}-under`} x="-20%" y="-20%" width="140%" height="140%">
                <feMorphology in="SourceAlpha" operator="dilate" radius="1" result="grown" />
                <feGaussianBlur in="grown" stdDeviation="0.45" result="soft" />
                <feComponentTransfer in="soft" result="cut">
                  <feFuncA type="linear" slope="3" intercept="-0.6" />
                </feComponentTransfer>
                <feFlood floodColor="#fff" />
                <feComposite in2="cut" operator="in" />
              </filter>
              <HoloFilmDefs
                id={id}
                film={film}
                still={reduced}
                delay={index * 3.1}
                offset={index * 150}
              />
            </>
          )}
        </defs>
        {vinyl !== 'holographic' && (
          <rect width="100%" height="100%" fill="#fff" mask={`url(#${id}-vinyl)`} />
        )}
        {foil && (
          <>
            <g mask={`url(#${id}-${vinyl === 'holographic' ? 'vinyl' : 'film'})`}>
              <HoloFilmPaint id={id} />
            </g>
            <g filter={`url(#${id}-under)`}>{mark}</g>
          </>
        )}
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
