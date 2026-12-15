import { motion, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'

import { appleSixColours } from '../scout/style-refs'
import { useSvgId } from './shared'

// Stickers in the spirit of the ones that came in Apple's boxes, drawn for this page: "hello" as
// one round-capped line of script, and a graduation cap whose board carries the six colours as
// the 1977 mark stacked them. Neither is Apple's artwork; the script is its own lettering.

/** "hello" as one stroke: an h, an e, two looped l's and an o whose tail runs on. */
const helloPath =
  'M4 38 C 13 37, 24 27, 26.5 15 C 28 8, 24 4.5, 20.5 7 C 17 9.5, 16.5 18, 16.5 26 L 16.5 41 C 17 32, 22 26, 27 26 C 32.5 26, 31.5 33, 32 37 C 32.4 41, 36.5 41.5, 40 38.5 C 45 34, 49 30, 47.5 27 C 46 24, 39.5 25.5, 39.5 33 C 39.5 41, 48 43, 54 37 C 60 31, 66 22, 66.5 14 C 67 7, 62.5 4.5, 60 8 C 57.5 12, 57.5 30, 60 37 C 61.5 41.5, 67 41.5, 71 36 C 76 29, 80.5 21, 81 14 C 81.5 7, 77 4.5, 74.5 8 C 72 12, 72 30, 74.5 37 C 76 41.5, 81.5 41.5, 85 37 C 87.5 33.5, 88.5 28, 93 26.5 C 99 24.5, 103.5 29, 103 34.5 C 102.5 40, 97.5 43, 93 41 C 88 38.5, 88.5 30.5, 93 26.5 C 96.5 30.5, 104.5 31, 112 26'

export const HELLO = { width: 116, height: 48 }
/** How long the six colours take to run once along the script. */
const FLOW_SECONDS = 26
/** How much of a band blends into the next, as a share of the whole run. */
const BLEND = 0.022

/**
 * The script sticker. `drawn` is how much of the line is written, 0 to 1; the six colours run
 * slowly along it unless `still`, and rest while `resting`.
 */
export function HelloScript({
  drawn,
  still,
  resting,
  className,
}: {
  drawn: MotionValue<number>
  still: boolean
  resting: boolean
  className?: string
}) {
  const id = useSvgId('stickers-b-hello')
  const svg = useRef<SVGSVGElement>(null)
  // A round cap leaves a dot where an unwritten line starts.
  const opacity = useTransform(drawn, (value) => (value > 0.004 ? 1 : 0))
  const bands = appleSixColours.length

  useEffect(() => {
    if (resting) svg.current?.pauseAnimations()
    else svg.current?.unpauseAnimations()
  }, [resting])

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${HELLO.width} ${HELLO.height}`}
      aria-hidden="true"
      className={className}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="0"
          x2={HELLO.width}
          y2="0"
          spreadMethod="repeat"
        >
          {appleSixColours.flatMap((color, band) => [
            <stop key={`${color}-from`} offset={band / bands + BLEND} stopColor={color} />,
            <stop key={`${color}-to`} offset={(band + 1) / bands - BLEND} stopColor={color} />,
          ])}
          {!still && (
            <animateTransform
              attributeName="gradientTransform"
              type="translate"
              from="0 0"
              to={`${HELLO.width} 0`}
              dur={`${FLOW_SECONDS}s`}
              repeatCount="indefinite"
            />
          )}
        </linearGradient>
      </defs>
      <motion.g fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ opacity }}>
        {/* The vinyl it is cut from, a rim's width wider than the ink. */}
        <motion.path d={helloPath} stroke="#fff" strokeWidth="10.5" style={{ pathLength: drawn }} />
        <motion.path
          d={helloPath}
          stroke={`url(#${id})`}
          strokeWidth="4.7"
          style={{ pathLength: drawn }}
        />
      </motion.g>
    </svg>
  )
}

export const CAP = { width: 64, height: 52 }

/** A graduation cap, its board striped in the six colours. Give it a die-cut filter for a rim. */
export function StripedCap({ className, filterId }: { className?: string; filterId?: string }) {
  const id = useSvgId('stickers-b-cap')
  const bands = appleSixColours.length
  return (
    <svg
      viewBox={`0 0 ${CAP.width} ${CAP.height}`}
      aria-hidden="true"
      className={className}
      style={{ overflow: 'visible', filter: filterId ? `url(#${filterId})` : undefined }}
    >
      <defs>
        <clipPath id={id}>
          <rect width="1" height="1" rx="0.07" />
        </clipPath>
      </defs>
      <path d="M16 27 V39.5 C16 47.5, 48 47.5, 48 39.5 V27 Z" fill="#1d1d1f" />
      <path
        d="M16 34 C22 38.5, 42 38.5, 48 34"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.16"
        strokeWidth="1.2"
      />
      {/* The board is a unit square laid down as a rhombus, so its stripes run along one edge. */}
      <g transform="matrix(28 13 -28 13 32 5)">
        <g clipPath={`url(#${id})`}>
          {appleSixColours.map((color, band) => (
            <rect
              key={color}
              x={band / bands - 0.01}
              y="-0.1"
              width={1 / bands + 0.02}
              height="1.2"
              fill={color}
            />
          ))}
        </g>
      </g>
      <circle cx="32" cy="18" r="2.6" fill="#1d1d1f" />
      <path
        d="M32 18 L53.5 21.5 V36"
        fill="none"
        stroke="#1d1d1f"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M53.5 34 L50.6 45 H56.4 Z"
        fill="#fdb827"
        stroke="#fdb827"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="53.5" cy="34.5" r="2.3" fill="#f5821f" />
    </svg>
  )
}
