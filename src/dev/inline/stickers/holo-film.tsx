import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'

// Holographic sticker film, as print shops sell it: a silver film whose rainbow is pale at rest,
// in broad bands about an inch apart, with a fine grain and one streak of glare. It turns vivid
// only where a hard light falls on it, which here is the pointer. The values are fitted to
// product photos of holographic die-cut stickers; a full-strength rainbow reads as a printed
// gradient, not as foil.

/**
 * One repeat of the film's six bands, as a vector in px. A sticker a few inches wide shows two or
 * three hues at a time, so a text-size one does too: a whole rainbow across it reads as print.
 */
const BANDS = { x: 380, y: 150 }
/** The glare's streak: a narrow white line across this vector. */
const GLARE = { x: 70, y: 26 }
/** How far a slow tilt slides the film, in px, and how long there and back takes. */
const SWAY = { x: 30, y: 12, seconds: 13 }
/** How far the pointer slides the film across a sticker, in px. */
const TURN = 46

const pale = ['#f8b0de', '#cbb6fc', '#a6d7fc', '#a5eeda', '#edf3ad', '#fccba6', '#f8b0de']
const vivid = ['#ff58c8', '#9b6dff', '#3fb4ff', '#2fe3b4', '#e6f04f', '#ff9a45', '#ff58c8']

function Bands({ colours }: { colours: string[] }) {
  return colours.map((colour, at) => (
    // The stops never reorder.
    // eslint-disable-next-line react/no-array-index-key
    <stop key={at} offset={at / (colours.length - 1)} stopColor={colour} />
  ))
}

function Sway({ by, delay }: { by: number; delay: number }) {
  const x = Math.round(SWAY.x * by * 100) / 100
  const y = Math.round(SWAY.y * by * 100) / 100
  return (
    <animateTransform
      attributeName="gradientTransform"
      type="translate"
      additive="sum"
      values={`0 0; ${x} ${y}; 0 0`}
      keyTimes="0; 0.5; 1"
      calcMode="spline"
      keySplines="0.42 0 0.58 1; 0.42 0 0.58 1"
      begin={`${-delay}s`}
      dur={`${SWAY.seconds}s`}
      repeatCount="indefinite"
    />
  )
}

export type HoloFilm = {
  bands: RefObject<SVGLinearGradientElement | null>
  light: RefObject<SVGLinearGradientElement | null>
  glare: RefObject<SVGLinearGradientElement | null>
  spot: RefObject<SVGRadialGradientElement | null>
}

/**
 * The film's handles: `turn` slides its bands and glare (-1 to 1 across the sticker), and
 * `lightAt` puts the hard light at a point of the SVG, in its own units. `unit` is how many of
 * those make a px, for an SVG drawn in a viewBox.
 */
export function useHoloFilm(unit = 1) {
  const bands = useRef<SVGLinearGradientElement>(null)
  const light = useRef<SVGLinearGradientElement>(null)
  const glare = useRef<SVGLinearGradientElement>(null)
  const spot = useRef<SVGRadialGradientElement>(null)
  const turn = useCallback(
    (value: number) => {
      const slide = `translate(${(value * TURN * unit).toFixed(2)} 0)`
      bands.current?.setAttribute('gradientTransform', slide)
      light.current?.setAttribute('gradientTransform', slide)
      glare.current?.setAttribute(
        'gradientTransform',
        `translate(${(value * TURN * unit * 1.6).toFixed(2)} 0)`,
      )
    },
    [unit],
  )
  const lightAt = useCallback((x: number, y: number) => {
    spot.current?.setAttribute('cx', x.toFixed(1))
    spot.current?.setAttribute('cy', y.toFixed(1))
  }, [])
  const film: HoloFilm = useMemo(() => ({ bands, light, glare, spot }), [])
  return { film, turn, lightAt }
}

/** Pauses an SVG's own animations while `resting`. */
export function useSvgRest(svg: RefObject<SVGSVGElement | null>, resting: boolean) {
  useEffect(() => {
    if (resting) svg.current?.pauseAnimations()
    else svg.current?.unpauseAnimations()
  }, [resting, svg])
}

/** The film's gradients and grain, for an SVG's `<defs>`. Ids are `${id}-…`. */
export function HoloFilmDefs({
  id,
  film: { bands, light, glare, spot },
  still,
  glareAt = 14,
  spotRadius = 25,
  delay = 0,
  offset = 0,
  span = 1,
  unit = 1,
}: {
  id: string
  film: HoloFilm
  /** No slow tilt: for reduced motion. */
  still: boolean
  /** Where the glare's vector starts from the left, in px. */
  glareAt?: number
  /** The hard light's reach, in px: a little over the sticker's height. */
  spotRadius?: number
  /** Seconds into the tilt this film starts, so neighbours don't move as one. */
  delay?: number
  /** How far along its bands this film starts, in px, so neighbours show different hues. */
  offset?: number
  /** The bands' length against a text-size company sticker's: shorter on a smaller sticker. */
  span?: number
  /** The SVG's units per px, for one drawn in a viewBox: every length here is given in px. */
  unit?: number
}) {
  const bandX = BANDS.x * span * unit
  const bandY = BANDS.y * span * unit
  const start = -offset * unit
  return (
    <>
      <linearGradient id={`${id}-silver`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#e2e3ea" />
        <stop offset="0.35" stopColor="#f7f7fa" />
        <stop offset="0.6" stopColor="#d5d8e2" />
        <stop offset="1" stopColor="#eef0f4" />
      </linearGradient>
      <linearGradient
        id={`${id}-bands`}
        ref={bands}
        gradientUnits="userSpaceOnUse"
        x1={start}
        y1="0"
        x2={start + bandX}
        y2={bandY}
        spreadMethod="repeat"
      >
        <Bands colours={pale} />
        {!still && <Sway by={unit} delay={delay} />}
      </linearGradient>
      <linearGradient
        id={`${id}-vivid`}
        ref={light}
        gradientUnits="userSpaceOnUse"
        x1={start}
        y1="0"
        x2={start + bandX}
        y2={bandY}
        spreadMethod="repeat"
      >
        <Bands colours={vivid} />
        {!still && <Sway by={unit} delay={delay} />}
      </linearGradient>
      <linearGradient
        id={`${id}-glare`}
        ref={glare}
        gradientUnits="userSpaceOnUse"
        x1={glareAt * unit}
        y1="0"
        x2={(glareAt + GLARE.x) * unit}
        y2={GLARE.y * unit}
      >
        <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0.8" />
        <stop offset="0.58" stopColor="#fff" stopOpacity="0" />
        {!still && <Sway by={unit * 1.6} delay={delay} />}
      </linearGradient>
      <radialGradient
        id={`${id}-spot`}
        ref={spot}
        gradientUnits="userSpaceOnUse"
        cx="0"
        cy="0"
        r={spotRadius * unit}
      >
        <stop offset="0" stopColor="#fff" />
        <stop offset="1" stopColor="#000" />
      </radialGradient>
      <mask id={`${id}-lit`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
        <rect width="100%" height="100%" fill={`url(#${id}-spot)`} />
      </mask>
      <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency={1.4 / unit} numOctaves="2" seed="7" />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.6 0 0 0 -0.62" />
      </filter>
    </>
  )
}

/**
 * The film itself, filling its SVG: give it a mask or a clip. `.stickers-b-film-lit` is its
 * vivid layer, shown by the sticker's hover in CSS.
 */
export function HoloFilmPaint({ id }: { id: string }) {
  return (
    <>
      <rect width="100%" height="100%" fill={`url(#${id}-silver)`} />
      <rect width="100%" height="100%" fill={`url(#${id}-bands)`} opacity="0.78" />
      <rect
        className="stickers-b-film-lit"
        width="100%"
        height="100%"
        fill={`url(#${id}-vivid)`}
        mask={`url(#${id}-lit)`}
      />
      <rect width="100%" height="100%" filter={`url(#${id}-grain)`} opacity="0.5" />
      <rect
        className="stickers-b-film-glare"
        width="100%"
        height="100%"
        fill={`url(#${id}-glare)`}
      />
    </>
  )
}
