import { useLayoutEffect, useRef } from 'react'
import type { CSSProperties, RefObject } from 'react'

import type { Sky } from '#/lib/about/jakarta-weather'
import { cn } from '#/lib/utils'

import { Bolt, CLOUD_HEIGHT, Cloud, Sun } from './weather-art'
import { createRain, drift as driftAt, driftOf, scatter, sceneOf, strike } from './weather-engine'
import type { CloudPiece, Piece, Source } from './weather-engine'

// Jakarta's weather, happening around the word: a small sky of our own 3D art (after Fluent's
// weather set) composed on “Jakarta”. Clouds at three depths drift on their own slow beats, one in
// front of the word's end and the rest behind it; rain falls as particles behind the letters and
// splashes on the baseline; haze drifts through in soft layers; and in a storm, now and then,
// lightning lights its cloud from inside and the word with it. Nothing takes room in the line.
// Loaded once the word has come into focus (weather-word.tsx).

/** The canvas reaches this far past each end of the word, and below and above its baseline, em. */
const SIDE = 1.2
const BELOW = 0.4
const ABOVE = 1.35

/** Haze: soft bands drifting through, behind the word and (thinner) over its foot. */
const hazeBands = [
  { front: false, x: 0.22, y: 0.5, w: 2.7, h: 0.6, alpha: 0.85, period: 27 },
  { front: false, x: 0.82, y: 0.28, w: 2.3, h: 0.5, alpha: 0.75, period: 33 },
  { front: true, x: 0.5, y: 0.14, w: 3.4, h: 0.42, alpha: 0.5, period: 23 },
]

const pieceStyle = (piece: Piece): CSSProperties =>
  piece.kind === 'cloud'
    ? {
        left: `calc(${piece.x * 100}% - ${piece.w / 2}em)`,
        // The art's flat base is 2 units above its foot, of its 100 wide.
        bottom: `${piece.y - piece.w * 0.02}em`,
        width: `${piece.w}em`,
        height: `${piece.w * CLOUD_HEIGHT}em`,
      }
    : {
        left: `calc(${piece.x * 100}% - ${piece.w / 2}em)`,
        bottom: `${piece.cy - piece.w / 2}em`,
        width: `${piece.w}em`,
        height: `${piece.w}em`,
      }

/** The bolt drops from under the storm's cloud, a little right of its middle, to the ground. */
const boltStyle = (cloud: CloudPiece): CSSProperties => ({
  left: `calc(${cloud.x * 100}% + 0.02em)`,
  bottom: '-0.12em',
  width: `${(cloud.y + 0.18) * 0.625}em`,
  height: `${cloud.y + 0.18}em`,
})

type Drifting = {
  scene: ReturnType<typeof sceneOf>
  haze: number
  /** How far into its drift the sky is, s. */
  begun: number
  pieces: (HTMLSpanElement | null)[]
  hazes: (HTMLSpanElement | null)[]
  bolt: HTMLSpanElement | null
  corona: HTMLSpanElement | null
}

/** Starts the sky's drift on the compositor; returns the animations, to cancel. */
function drift({ scene, haze, begun, pieces, hazes, bolt, corona }: Drifting) {
  // The drift, the haze and the corona move on the compositor: each sine a Web Animation
  // between its two ends on a sine's ease, there and back, set to where the sine is at `begun`.
  // Written each frame from here, they moved a hundredth of a pixel a frame and restyled the
  // paragraph. The rain still works out where each cloud is, from the same sines.
  const animations: Animation[] = []
  const sine = (
    node: Element | null,
    at: (side: number) => Keyframe,
    period: number,
    phase: number,
  ) => {
    if (!node) return
    // At s along the way there, the ease puts it at sin(2π s / period - π/2), so this delay
    // starts it at sin(2π begun / period + phase).
    const into = (begun + ((phase + Math.PI / 2) / (Math.PI * 2)) * period) % period
    animations.push(
      node.animate([at(-1), at(1)], {
        duration: (period / 2) * 1000,
        delay: -into * 1000,
        easing: 'cubic-bezier(0.37, 0, 0.63, 1)',
        direction: 'alternate',
        iterations: Infinity,
      }),
    )
  }
  scene.pieces.forEach((piece, index) => {
    const s = driftOf(piece.depth)
    const phase = scatter(index, 7) * Math.PI * 2
    const nodes = [pieces[index]]
    if (piece.kind === 'cloud' && piece.lit) nodes.push(bolt)
    for (const node of nodes) {
      sine(node, (side) => ({ translate: `${side * s.across}em 0` }), s.acrossPeriod, phase)
      sine(
        node,
        (side) => ({ transform: `translateY(${-side * s.bob}em)` }),
        s.bobPeriod,
        phase * 1.7,
      )
    }
  })
  hazeBands.forEach((band, index) => {
    const node = hazes[index]
    const phase = scatter(index, 5) * Math.PI * 2
    sine(node, (side) => ({ translate: `${side * 0.32}em 0` }), band.period, phase)
    sine(
      node,
      (side) => ({ opacity: band.alpha * haze * (0.82 + 0.18 * side) }),
      band.period * 0.4,
      phase,
    )
  })
  // The corona turns once in 48 s, behind a disc that holds still.
  const turning = corona?.animate([{ rotate: '0deg' }, { rotate: '360deg' }], {
    duration: 48_000,
    delay: -(begun % 48) * 1000,
    iterations: Infinity,
  })
  if (turning) animations.push(turning)
  return animations
}

/**
 * The sky for `sky` around the word, moving while `running`; still (the storm's bolt showing)
 * under reduced motion. Its two layers lie behind the word and in front of it.
 */
export function WeatherScene({
  sky,
  running,
  calm,
  dark,
  word,
}: {
  sky: Sky
  /** On screen, in a showing tab, and motion allowed. */
  running: boolean
  /** Reduced motion: one still moment. */
  calm: boolean
  /** The wall's tone, for the rain's colour. */
  dark: boolean
  /** The word, which lightning brightens. */
  word: RefObject<HTMLSpanElement | null>
}) {
  const scene = sceneOf(sky)
  const stage = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pieces = useRef<(HTMLSpanElement | null)[]>([])
  const hazes = useRef<(HTMLSpanElement | null)[]>([])
  const corona = useRef<HTMLSpanElement>(null)
  const glow = useRef<SVGCircleElement>(null)
  const bolt = useRef<HTMLSpanElement>(null)
  const skyGlow = useRef<HTMLSpanElement>(null)
  const litCloud = scene.pieces.find(
    (piece): piece is CloudPiece => piece.kind === 'cloud' && !!piece.lit,
  )
  const haze = scene.haze ?? 0

  useLayoutEffect(() => {
    const root = stage.current
    const paper = canvas.current
    const context = paper?.getContext('2d')
    if (!root) return
    const rain = scene.rain && createRain(scene.rain)
    const colours = dark
      ? { drop: 'rgb(192 198 255)', sheen: 'rgb(192 198 255 / 0.32)' }
      : { drop: 'rgb(78 74 238)', sheen: 'rgb(92 88 240 / 0.3)' }
    let em = 16
    let width = 0
    let dpr = 1
    const measure = () => {
      em = Number.parseFloat(getComputedStyle(root).fontSize) || 16
      width = root.clientWidth
      // Rain a few pixels thick looks no different past twice the CSS pixel.
      dpr = Math.min(2, window.devicePixelRatio || 1)
      if (paper) {
        paper.width = Math.round((width + SIDE * 2 * em) * dpr)
        paper.height = Math.round((BELOW + ABOVE) * em * dpr)
      }
    }
    measure()

    /** Where each raining cloud's rain comes from, at `t` seconds, in canvas px. */
    const sources = (t: number): Source[] =>
      scene.pieces.flatMap((piece, index) => {
        if (piece.kind !== 'cloud' || !piece.rain) return []
        const moved = calm ? { x: 0, y: 0 } : driftAt(piece.depth, index, t)
        const middle = (SIDE * em + piece.x * width + moved.x * em) * dpr
        const half = piece.w * 0.32 * em * dpr
        return [
          {
            from: middle - half,
            to: middle + half,
            // Just inside the cloud's base, so every drop comes out from under it.
            y: (ABOVE - piece.y - moved.y - 0.05) * em * dpr,
            share: piece.rain,
          },
        ]
      })
    const baseline = () => ABOVE * em * dpr

    const place = (t: number) => {
      scene.pieces.forEach((piece, index) => {
        const node = pieces.current[index]
        if (!node) return
        const moved = driftAt(piece.depth, index, t)
        node.style.translate = `${moved.x.toFixed(4)}em ${(-moved.y).toFixed(4)}em`
        if (piece.kind === 'cloud' && piece.lit && bolt.current) {
          bolt.current.style.translate = node.style.translate
        }
      })
      hazeBands.forEach((band, index) => {
        const node = hazes.current[index]
        if (!node) return
        const phase = scatter(index, 5) * Math.PI * 2
        const across = 0.32 * Math.sin((t / band.period) * Math.PI * 2 + phase)
        const breathe = 0.82 + 0.18 * Math.sin((t / (band.period * 0.4)) * Math.PI * 2 + phase)
        node.style.translate = `${across.toFixed(4)}em 0`
        node.style.opacity = (band.alpha * haze * breathe).toFixed(3)
      })
      // The corona turns once in 48 s, behind a disc that holds still.
      if (corona.current) corona.current.style.rotate = `${((t / 48) * 360) % 360}deg`
    }

    const light = (flash: number) => {
      if (glow.current) glow.current.style.opacity = (flash * 0.95).toFixed(3)
      if (skyGlow.current) skyGlow.current.style.opacity = (flash * 0.7).toFixed(3)
      if (bolt.current) bolt.current.style.opacity = Math.min(1, flash * 1.6).toFixed(3)
      const letters = word.current
      if (letters) {
        letters.style.filter =
          flash > 0.002
            ? `brightness(${(1 + flash * 0.55).toFixed(3)}) drop-shadow(0 0 ${(flash * 0.22).toFixed(3)}em rgb(255 236 190 / ${(flash * 0.8).toFixed(3)}))`
            : ''
      }
    }

    const paint = (dt: number, t: number, flash: number) => {
      if (!paper || !context || !rain) return
      context.clearRect(0, 0, paper.width, paper.height)
      // The rain works in canvas px, so its em is the device's.
      rain.step(context, colours, dt, em * dpr, dpr, sources(t), baseline(), flash)
    }

    // Still: one moment (reduced motion shows the storm's bolt), redrawn if the word resizes.
    if (calm || !running) {
      const still = () => {
        measure()
        place(calm ? 0 : 14)
        if (calm && bolt.current) bolt.current.style.opacity = '1'
        if (calm && paper && context && rain) {
          context.clearRect(0, 0, paper.width, paper.height)
          rain.still(context, colours, em * dpr, dpr, sources(0), baseline())
        }
      }
      still()
      if (!calm) return
      const observer = new ResizeObserver(still)
      observer.observe(root)
      return () => observer.disconnect()
    }

    const observer = new ResizeObserver(measure)
    observer.observe(root)
    // Each sky starts part way into its drift, so a reload doesn't line every cloud up the same.
    const start = performance.now() - 14_000
    const begun = (performance.now() - start) / 1000
    const animations = drift({
      scene,
      haze,
      begun,
      pieces: pieces.current,
      hazes: hazes.current,
      bolt: bolt.current,
      corona: corona.current,
    })

    // Only rain and lightning need frames.
    let frame = 0
    if (scene.rain || scene.storm) {
      let last = performance.now()
      let struck = -Infinity
      // The first strike comes soon, so a storm says what it is; then every 6 to 13 s.
      let next = performance.now() + 1800
      frame = requestAnimationFrame(function tick(now) {
        const dt = Math.min(0.05, (now - last) / 1000)
        last = now
        const t = (now - start) / 1000
        let flash = 0
        if (scene.storm) {
          if (now >= next) {
            struck = now
            next = now + 6000 + Math.random() * 7000
          }
          flash = strike(now - struck)
          light(flash)
        }
        paint(dt, t, flash)
        frame = requestAnimationFrame(tick)
      })
    }
    return () => {
      cancelAnimationFrame(frame)
      for (const animation of animations) animation.cancel()
      observer.disconnect()
      light(0)
    }
  }, [scene, haze, calm, dark, running, word])

  const pieceNodes = (depth: Piece['depth']) =>
    scene.pieces.map((piece, at) => {
      if (piece.depth !== depth) return null
      return (
        <span
          key={at}
          ref={(node) => {
            pieces.current[at] = node
          }}
          className={cn(
            'jakarta-sky-piece',
            piece.depth === 'far' && 'jakarta-sky-far',
            piece.kind === 'cloud' && piece.faint && 'jakarta-sky-faint',
          )}
          style={pieceStyle(piece)}
        >
          {piece.kind === 'sun' ? (
            <Sun corona={corona} />
          ) : (
            <Cloud
              tone={piece.tone}
              // The main cloud billows; the far and near ones lie long along the word.
              kind={piece.depth === 'back' ? 'cumulus' : 'long'}
              flip={piece.flip}
              glow={piece.lit ? glow : undefined}
            />
          )}
        </span>
      )
    })
  const hazeNodes = (front: boolean) =>
    haze > 0 &&
    hazeBands.map((band, at) =>
      band.front === front ? (
        <span
          key={at}
          ref={(node) => {
            hazes.current[at] = node
          }}
          className="jakarta-sky-haze"
          style={{
            left: `calc(${band.x * 100}% - ${band.w / 2}em)`,
            bottom: `${band.y - band.h / 2}em`,
            width: `${band.w}em`,
            height: `${band.h}em`,
            opacity: band.alpha * haze,
          }}
        />
      ) : null,
    )

  return (
    <>
      <span ref={stage} aria-hidden="true" className="jakarta-sky -z-10">
        {litCloud && (
          <span
            ref={skyGlow}
            className="jakarta-sky-glow"
            style={{
              left: `calc(${litCloud.x * 100}% - 1.4em)`,
              bottom: `${litCloud.y - 0.5}em`,
            }}
          />
        )}
        {scene.rain && (
          <canvas
            ref={canvas}
            className="absolute block"
            style={{
              left: `-${SIDE}em`,
              width: `calc(100% + ${SIDE * 2}em)`,
              bottom: `-${BELOW}em`,
              height: `${BELOW + ABOVE}em`,
            }}
          />
        )}
        {pieceNodes('far')}
        {hazeNodes(false)}
        {pieceNodes('back')}
      </span>
      <span aria-hidden="true" className="jakarta-sky z-10">
        {/* The bolt strikes in front of the word, for the moment it shows, cut out of it by a
            ring of the page's colour as the letters are out of the clouds. */}
        {litCloud && (
          <span
            ref={bolt}
            className="jakarta-sky-piece jakarta-sky-bolt"
            style={boltStyle(litCloud)}
          >
            <Bolt />
          </span>
        )}
        {pieceNodes('front')}
        {hazeNodes(true)}
      </span>
    </>
  )
}
