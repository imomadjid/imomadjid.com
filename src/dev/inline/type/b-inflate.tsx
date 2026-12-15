import { useMotionValueEvent } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import type { CSSProperties } from 'react'

import { axes } from './shared'

/**
 * How much bigger than the paragraph the inflated word is set, and the size its filter works at:
 * the filter's numbers are in px and suit letters about 96px tall, so the word is set that large
 * (6em of a 16px paragraph) and scaled down into the box its size at rest reserves.
 */
const SIZE = 1.5
const WORK = 6
/** The word's weight let down (the paragraph's own), and inflated (Allo's heaviest). */
const FLAT = 400
const FULL = 900
/** The optical size the paragraph's text is drawn at (its size in px); inflated, Allo's largest. */
const FLAT_OPSZ = 16
/** Where Allo's baseline lies down a line of its own height: its ascent less half its leading. */
const BASELINE = 0.864

type Nodes = {
  soft: SVGFEGaussianBlurElement | null
  dome: SVGFEGaussianBlurElement | null
  shade: SVGFEDiffuseLightingElement | null
  shine: SVGFESpecularLightingElement | null
  glow: SVGFEGaussianBlurElement | null
  drop: SVGFEOffsetElement | null
  shadow: SVGFEFuncAElement | null
}

/**
 * A word in Allo that `air` inflates: at 0 it is the paragraph's own text, at 1 a glossy balloon
 * of the same letters at Allo's heaviest, and past 1 it swells on. One filter does it, after the
 * visual scout's `InflateFilters`, with every stage scaled by `air`: a blur cut back to a hard
 * edge fattens and rounds the letters, a blurred copy of that is the height map the shading and
 * the gloss are lit from, and the shadow underneath is the balloon's own colour.
 *
 * It takes up the inflated word's box whatever `air` is, so the line never moves: the letters
 * are laid over that box and only scaled in it.
 */
export function InflatedWord({
  text,
  air,
  className,
  style,
}: {
  text: string
  air: MotionValue<number>
  /** Sets `--balloon`, the inflated word's colour. */
  className?: string
  style?: CSSProperties
}) {
  const id = `type-b-air-${useId().replaceAll(':', '')}`
  const word = useRef<HTMLSpanElement>(null)
  const nodes = useRef<Nodes>({
    soft: null,
    dome: null,
    shade: null,
    shine: null,
    glow: null,
    drop: null,
    shadow: null,
  })

  const paint = (value: number) => {
    const el = word.current
    if (!el) return
    const full = Math.max(0, Math.min(1, value))
    const puff = Math.max(0, value)
    // Let down, it is the paragraph's own size; inflated, `SIZE` times it.
    const size = (1 + (SIZE - 1) * full) * (1 + 0.5 * Math.max(0, value - 1))
    el.style.transform = `scale(${(size / WORK).toFixed(4)})`
    el.style.fontVariationSettings = axes({
      wght: FLAT + (FULL - FLAT) * full,
      opsz: FLAT_OPSZ + (32 - FLAT_OPSZ) * full,
    })
    el.style.color = `color-mix(in oklab, var(--balloon) ${(full * 100).toFixed(1)}%, currentColor)`
    el.style.filter = puff < 0.02 ? 'none' : `url(#${id})`
    const { soft, dome, shade, shine, glow, drop, shadow } = nodes.current
    soft?.setAttribute('stdDeviation', (3 * puff).toFixed(2))
    dome?.setAttribute('stdDeviation', (2 + 4.5 * puff).toFixed(2))
    shade?.setAttribute('surfaceScale', (8 * puff).toFixed(2))
    shine?.setAttribute('surfaceScale', (8 * puff).toFixed(2))
    shine?.setAttribute('specularConstant', (0.8 * full).toFixed(2))
    glow?.setAttribute('stdDeviation', (3.6 * full).toFixed(2))
    drop?.setAttribute('dy', (6 * full).toFixed(2))
    shadow?.setAttribute('slope', (0.34 * full).toFixed(2))
  }
  const painter = useRef(paint)
  useEffect(() => {
    painter.current = paint
  })
  useEffect(() => painter.current(air.get()), [air])
  useMotionValueEvent(air, 'change', (value) => painter.current(value))

  return (
    <span
      className={className}
      style={{
        position: 'relative',
        display: 'inline-grid',
        fontSize: `${SIZE}em`,
        lineHeight: 1,
        // Its box is a little taller than the paragraph's line allows for; pulled in, the line
        // keeps its height.
        marginBlock: '-0.12em',
        // Room for what inflating adds round the letters.
        paddingInline: '0.05em',
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {/* The inflated word's box, which the line is laid out with. */}
      <span
        aria-hidden="true"
        className="invisible"
        style={{ fontVariationSettings: axes({ wght: FULL, opsz: 32 }) }}
      >
        {text}
      </span>
      {/* The letters, set at the filter's working size on the box's baseline and scaled about it. */}
      <span
        ref={word}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2"
        style={{
          // In its own em: its baseline, 0.864 of its height down, on the box's.
          top: `${(BASELINE * (SIZE / WORK - 1)).toFixed(4)}em`,
          fontSize: `${WORK / SIZE}em`,
          lineHeight: 1,
          translate: '-50% 0',
          transformOrigin: `50% ${BASELINE * 100}%`,
          // Let down, as the server renders it; `paint` takes over from here.
          transform: `scale(${(1 / WORK).toFixed(4)})`,
          fontVariationSettings: axes({ wght: FLAT, opsz: FLAT_OPSZ }),
        }}
      >
        {text}
      </span>
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          <filter
            id={id}
            x="-12%"
            y="-25%"
            width="124%"
            height="165%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur
              ref={(el) => {
                nodes.current.soft = el
              }}
              in="SourceAlpha"
              stdDeviation="3"
              result="soft"
            />
            <feComponentTransfer in="soft" result="puff">
              <feFuncA type="linear" slope="14" intercept="-3.2" />
            </feComponentTransfer>
            {/* The word's colour, spread to fill the puffed shape. */}
            <feMorphology in="SourceGraphic" operator="dilate" radius="7" result="spread" />
            <feComposite in="spread" in2="puff" operator="in" result="base" />
            {/* The height map: the puffed shape blurred into a dome. */}
            <feGaussianBlur
              ref={(el) => {
                nodes.current.dome = el
              }}
              in="puff"
              stdDeviation="6.5"
              result="dome"
            />
            <feDiffuseLighting
              ref={(el) => {
                nodes.current.shade = el
              }}
              in="dome"
              surfaceScale="8"
              diffuseConstant="1.1"
              lightingColor="#fff"
              result="shade"
            >
              <feDistantLight azimuth="235" elevation="58" />
            </feDiffuseLighting>
            <feComposite
              in="shade"
              in2="base"
              operator="arithmetic"
              k1="1"
              k2="0"
              k3="0"
              k4="0"
              result="shaded"
            />
            <feComposite
              in="shaded"
              in2="base"
              operator="arithmetic"
              k1="0"
              k2=".62"
              k3=".5"
              k4="0"
              result="volume"
            />
            <feSpecularLighting
              ref={(el) => {
                nodes.current.shine = el
              }}
              in="dome"
              surfaceScale="8"
              specularConstant=".8"
              specularExponent="22"
              lightingColor="#fff"
              result="shine"
            >
              <feDistantLight azimuth="235" elevation="52" />
            </feSpecularLighting>
            <feComposite in="shine" in2="puff" operator="in" result="gloss" />
            <feComposite
              in="volume"
              in2="gloss"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3=".9"
              k4="0"
              result="lit"
            />
            <feComposite in="lit" in2="puff" operator="in" result="body" />
            {/* A drop shadow in the balloon's own colour. */}
            <feGaussianBlur
              ref={(el) => {
                nodes.current.glow = el
              }}
              in="base"
              stdDeviation="5"
              result="glow"
            />
            <feOffset
              ref={(el) => {
                nodes.current.drop = el
              }}
              in="glow"
              dy="7"
              result="dropped"
            />
            <feComponentTransfer in="dropped" result="shadow">
              <feFuncA
                ref={(el) => {
                  nodes.current.shadow = el
                }}
                type="linear"
                slope=".4"
              />
            </feComponentTransfer>
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="body" />
            </feMerge>
          </filter>
        </defs>
      </svg>
    </span>
  )
}
