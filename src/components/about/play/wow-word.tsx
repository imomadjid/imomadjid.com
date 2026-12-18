import { play } from 'cuelume'
import { animate, motionValue } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue, ValueAnimationTransition } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useFrames } from '#/components/about/shared/on-screen'
import { wakeSound } from '#/lib/sound'
import { spring, swiftui, toMotion } from '#/lib/transition'

import { useWave } from './glimm-wave'

// “wow” as a balloon of holographic foil: Allo's own letters at their heaviest, puffed up and lit
// by one SVG filter, their colour the foil that never stops sliding, with a sheen that crosses it
// every so often. It fills with air once its word has come into focus and bobs a little on the
// line. Hovering squeezes it and tilts the foil, its hues sliding with the pointer and the sheen
// sitting under it. Pressing it pumps it up for a moment, sends the foil rushing on and, inside a
// GlimmWave, a glimm wave through the paragraph.

/**
 * The fill's band is 2.2 times the word wide, and a background position of 100% slides it by
 * 1.2 words, so this many percent is one whole loop.
 */
const FOIL_PERIOD = (2.2 / 1.2) * 100
/** The fill slides one whole loop in this long (s), and a sheen crosses it this often. */
const FOIL_LOOP = 16
const GLINT_EVERY = 7
const GLINT_FOR = 1.4
/** A press sends the fill sliding this fast (percent a second), slowing at this rate (1/s). */
const RUSH = 420
const RUSH_FADES = 3.2
/** The sheen's background position (%) for where it sits across the word (0 left, 1 right). */
const glintAt = (across: number) => (1.5 - across) * 50
/**
 * How often the foil is painted while it only drifts (s): each paint runs the whole filter again,
 * and at rest the foil moves about 8 px a second, half a pixel a paint at this rate. Hovered,
 * rushing or glinting, it paints every frame.
 */
const DRIFT_PAINT = 1 / 15

/**
 * How much bigger than the paragraph the balloon is set, and the size its filter works at: the
 * filter's numbers are in px and suit letters about 96px tall, so the word is set that large (6em
 * of a 16px paragraph) and scaled down into the box its size reserves.
 */
const SIZE = 1.4
const WORK = 6
/** Where Allo's baseline lies down a line of its own height: its ascent less half its leading. */
const BASELINE = 0.864
/** Allo's heaviest, at its largest optical size. */
const AXES = "'wght' 900, 'opsz' 32"

// Air let into a balloon overshoots and settles; air let out has no spring in it.
const fill = toMotion(spring(0.9, 0.3))
const pumped = toMotion(spring(0.35, 0.35))
const seep = toMotion(spring(1.2))
const squeezed = toMotion(swiftui.bouncy)
/** How much a press pumps it up, and how long the extra air takes to start seeping out (ms). */
const PUMP = 0.12
const HOLD = 700
/** How long after its word comes into focus it starts to fill (ms). */
const FILL_AFTER = 120

const clamp = (value: number) => Math.max(0, Math.min(1, value))

// The letters, set at the filter's working size (WORK em of the paragraph) on the box's
// baseline, BASELINE of their height down, and scaled about it; flat, as the server renders
// them, until the air takes over.
// SAFETY: a custom property among the longhands, which an inline style takes as it is.
const letterStyle = {
  top: `${(BASELINE * (SIZE / WORK - 1)).toFixed(4)}em`,
  fontSize: `${WORK / SIZE}em`,
  lineHeight: 1,
  translate: '-50% 0',
  transformOrigin: `50% ${BASELINE * 100}%`,
  transform: `scale(${((SIZE * 0.88) / WORK).toFixed(4)})`,
  fontVariationSettings: AXES,
  '--play-glint-at': glintAt(-0.4),
} as CSSProperties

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
 * Paints `air` into the letters and their filter: at 0 the word is flat foil, at 1 a glossy
 * balloon, and past 1 it swells on. Every stage of the filter is scaled by it: a blur cut back
 * to a hard edge fattens and rounds the letters, a blurred copy of that is the height map the
 * shading and the gloss are lit from, and the shadow underneath is the balloon's own colour.
 */
function paintAir(word: HTMLElement, nodes: Nodes, id: string, value: number) {
  const full = clamp(value)
  const puff = Math.max(0, value)
  // It grows a little as it fills, and on past full as it is pumped.
  const size = SIZE * (0.88 + 0.12 * full) * (1 + 0.5 * Math.max(0, value - 1))
  word.style.transform = `scale(${(size / WORK).toFixed(4)})`
  word.style.filter = puff < 0.02 ? 'none' : `url(#${id})`
  const { soft, dome, shade, shine, glow, drop, shadow } = nodes
  soft?.setAttribute('stdDeviation', (3 * puff).toFixed(2))
  dome?.setAttribute('stdDeviation', (2 + 4.5 * puff).toFixed(2))
  shade?.setAttribute('surfaceScale', (8 * puff).toFixed(2))
  shine?.setAttribute('surfaceScale', (8 * puff).toFixed(2))
  shine?.setAttribute('specularConstant', (0.8 * full).toFixed(2))
  glow?.setAttribute('stdDeviation', (3.6 * full).toFixed(2))
  drop?.setAttribute('dy', (6 * full).toFixed(2))
  shadow?.setAttribute('slope', (0.34 * full).toFixed(2))
}

/** Writes a motion value into an element's style whenever it changes, until unmounted. */
function useWrite(value: MotionValue<number>, write: (value: number) => void) {
  const writer = useRef(write)
  useEffect(() => {
    writer.current = write
  })
  useEffect(() => {
    writer.current(value.get())
    const off = value.on('change', (next) => writer.current(next))
    return () => off()
  }, [value])
}

/** “wow.”, quotes and full stop with it, for the anchor `'“wow.”'`. */
export function WowWord() {
  const ref = useRef<HTMLButtonElement>(null)
  const letters = useRef<HTMLSpanElement>(null)
  const squeezer = useRef<HTMLSpanElement>(null)
  const nodes = useRef<Nodes>({
    soft: null,
    dome: null,
    shade: null,
    shine: null,
    glow: null,
    drop: null,
    shadow: null,
  })
  const id = `play-air-${useId().replaceAll(':', '')}`
  const calm = useCalm()
  const canHover = useCanHover()
  const wave = useWave()
  const inFocus = useInFocus(ref, FILL_AFTER)
  const [air] = useState(() => motionValue(0))
  const [squeeze] = useState(() => motionValue(0))
  // Where the pointer is across the word (0 to 1) while it hovers.
  const pointer = useRef<number | null>(null)
  const state = useRef({ foil: 0, tilt: 0, glint: -0.4, rush: 0, unpainted: Infinity })
  const blowing = useRef<AnimationPlaybackControls | null>(null)
  const seepTimer = useRef(0)

  useWrite(air, (value) => {
    if (letters.current) paintAir(letters.current, nodes.current, id, value)
  })
  useWrite(squeeze, (value) => {
    const el = squeezer.current
    if (el) el.style.transform = value ? `scale(${1 + 0.06 * value}, ${1 - 0.08 * value})` : ''
  })

  const blow = (to: number, transition: ValueAnimationTransition<number>) => {
    blowing.current?.stop()
    if (calm) air.set(to)
    else blowing.current = animate(air, to, transition)
  }

  // It fills once its word has come into focus; with reduced motion it is simply full.
  useEffect(() => {
    if (calm) {
      air.set(1)
      return
    }
    if (!inFocus) return
    const controls = animate(air, 1, fill)
    return () => controls.stop()
  }, [air, calm, inFocus])

  useEffect(
    () => () => {
      window.clearTimeout(seepTimer.current)
      blowing.current?.stop()
      squeeze.stop()
    },
    [squeeze],
  )

  useFrames(
    ref,
    (dt, seconds) => {
      const word = letters.current
      if (!word) return
      const now = state.current
      now.rush *= Math.exp(-dt * RUSH_FADES)
      now.foil = (now.foil + dt * (FOIL_PERIOD / FOIL_LOOP + now.rush)) % FOIL_PERIOD
      // Hovering tilts the fill: its hues slide with the pointer and the sheen sits under it.
      const ease = 1 - Math.exp(-dt * 9)
      const across = pointer.current
      now.tilt += ((across === null ? 0 : (across - 0.5) * 0.6 * FOIL_PERIOD) - now.tilt) * ease
      const sweep = (seconds % GLINT_EVERY) / GLINT_FOR
      if (across === null) {
        const t = Math.min(1, sweep)
        now.glint = -0.4 + 1.8 * (t * t * (3 - 2 * t))
      } else now.glint += (across - now.glint) * ease
      const drifting = across === null && now.rush < 1 && Math.abs(now.tilt) < 0.05 && sweep >= 1
      now.unpainted += dt
      if (drifting && now.unpainted < DRIFT_PAINT) return
      now.unpainted = 0
      word.style.setProperty('--play-foil', (now.foil + now.tilt).toFixed(2))
      word.style.setProperty('--play-glint-at', glintAt(now.glint).toFixed(2))
    },
    !calm,
  )

  const follow = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!canHover || event.pointerType !== 'mouse') return
    const rect = event.currentTarget.getBoundingClientRect()
    pointer.current = clamp((event.clientX - rect.left) / rect.width)
  }

  return (
    <span className="whitespace-nowrap">
      “
      <button
        ref={ref}
        type="button"
        onClick={(event) => {
          wakeSound()
          // The light catches it: the fill rushes on, at most this fast however often it is pressed.
          state.current.rush = RUSH
          // A pump of air, which seeps back out once it is left alone.
          window.clearTimeout(seepTimer.current)
          blow(1 + PUMP, pumped)
          seepTimer.current = window.setTimeout(() => blow(1, seep), HOLD)
          // One wave at a time: a press while one is out is only the rush and the pump.
          if (wave?.play(event.currentTarget) ?? true) play('success')
        }}
        onPointerEnter={(event) => {
          wave?.warm()
          if (!calm && canHover && event.pointerType === 'mouse') {
            squeeze.stop()
            void animate(squeeze, 1, squeezed)
          }
        }}
        onFocus={wave?.warm}
        onPointerMove={follow}
        onPointerLeave={() => {
          pointer.current = null
          if (!calm) void animate(squeeze, 0, squeezed)
        }}
        className="relative inline-block cursor-pointer rounded-md align-baseline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
      >
        <span className="sr-only">wow</span>
        {/* Hover squeezes it, as a hand would; by itself it bobs. */}
        <span ref={squeezer} aria-hidden="true" className="inline-block origin-[50%_75%]">
          <span className="inline-block animate-play-bob">
            <span
              className="relative inline-grid whitespace-nowrap"
              style={{
                fontSize: `${SIZE}em`,
                lineHeight: 1,
                // Its box is a little taller than the paragraph's line allows for; pulled in, the
                // line keeps its height.
                marginBlock: '-0.12em',
                // Room for what inflating adds round the letters.
                paddingInline: '0.1em',
                fontVariationSettings: AXES,
              }}
            >
              {/* The balloon's box, which the line is laid out with. */}
              <span className="invisible">wow</span>
              {/* The letters, set at the filter's working size on the box's baseline and scaled
                  about it. */}
              <span
                ref={letters}
                className="play-foil play-balloon pointer-events-none absolute left-1/2"
                style={letterStyle}
              >
                wow
              </span>
            </span>
          </span>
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
                stdDeviation="0"
                result="soft"
              />
              <feComponentTransfer in="soft" result="puff">
                <feFuncA type="linear" slope="14" intercept="-3.2" />
              </feComponentTransfer>
              {/* The foil, spread to fill the puffed shape: blurred, then made opaque, which
                  leaves each point the average of the foil's colours round it. */}
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="smear" />
              <feColorMatrix
                in="smear"
                type="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1"
                result="flood"
              />
              <feComposite in="flood" in2="puff" operator="in" result="base" />
              {/* The height map: the puffed shape blurred into a dome. */}
              <feGaussianBlur
                ref={(el) => {
                  nodes.current.dome = el
                }}
                in="puff"
                stdDeviation="2"
                result="dome"
              />
              <feDiffuseLighting
                ref={(el) => {
                  nodes.current.shade = el
                }}
                in="dome"
                surfaceScale="0"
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
                surfaceScale="0"
                specularConstant="0"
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
              {/* A drop shadow in the balloon's own colours. */}
              <feGaussianBlur
                ref={(el) => {
                  nodes.current.glow = el
                }}
                in="base"
                stdDeviation="0"
                result="glow"
              />
              <feOffset
                ref={(el) => {
                  nodes.current.drop = el
                }}
                in="glow"
                dy="0"
                result="dropped"
              />
              <feComponentTransfer in="dropped" result="shadow">
                <feFuncA
                  ref={(el) => {
                    nodes.current.shadow = el
                  }}
                  type="linear"
                  slope="0"
                />
              </feComponentTransfer>
              <feMerge>
                <feMergeNode in="shadow" />
                <feMergeNode in="body" />
              </feMerge>
            </filter>
          </defs>
        </svg>
      </button>
      .”
    </span>
  )
}
