import { play } from 'cuelume'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

import { cn } from '#/lib/utils'

import { aboutCopy, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import { Chip, ChipRow, GlassLayer, figures, useCalm, useCanHover, useIsDark } from './shared'
import { Bolt, Cloud, Sun } from './weather-art'
import { skies, useJakartaWeather } from './weather-data'
import type { Sky, WeatherState } from './weather-data'
import { createRain, drift, scatter, sceneOf, strike } from './weather-scene'
import type { CloudPiece, Piece, Source } from './weather-scene'

import './weather.css'

// Jakarta's weather, happening around the word: a small sky of our own 3D art (after Fluent's
// weather set) composed on "Jakarta", whatever the sky over Jakarta is doing now (Open-Meteo).
// Clouds at three depths drift on their own slow beats, one in front of the word's end and the
// rest behind it; rain falls as particles behind the letters and splashes on the baseline; haze
// drifts through in soft layers; and in a storm, now and then, lightning lights its cloud from
// inside and the word with it. Nothing takes room in the line.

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
        // The art is 62 units tall to its 100 wide, its base 2 units above its foot.
        bottom: `${piece.y - piece.w * 0.02}em`,
        width: `${piece.w}em`,
        height: `${piece.w * 0.62}em`,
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

/** The sky for `sky` around the word, and the loop that moves it while it is on screen. */
function WeatherScene({
  sky,
  running,
  word,
}: {
  sky: Sky
  running: boolean
  /** The word, which lightning brightens. */
  word: RefObject<HTMLSpanElement | null>
}) {
  const scene = sceneOf(sky)
  const calm = useCalm()
  const dark = useIsDark()
  const stage = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pieces = useRef<(HTMLSpanElement | null)[]>([])
  const hazes = useRef<(HTMLSpanElement | null)[]>([])
  const corona = useRef<SVGGElement>(null)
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
      dpr = Math.min(3, window.devicePixelRatio || 1)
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
        const moved = calm ? { x: 0, y: 0 } : drift(piece.depth, index, t)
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
        const moved = drift(piece.depth, index, t)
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

    // Reduced motion: one still moment, the storm's bolt showing, redrawn if the word resizes.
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
    let last = performance.now()
    let struck = -Infinity
    // The first strike comes soon, so a storm says what it is; then every 6 to 13 s.
    let next = performance.now() + 1800
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = (now - start) / 1000
      place(t)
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
    return () => {
      cancelAnimationFrame(frame)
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
            'wx-piece',
            piece.depth === 'far' && 'wx-far',
            piece.kind === 'cloud' && piece.faint && 'wx-faint',
          )}
          style={pieceStyle(piece)}
        >
          {piece.kind === 'sun' ? (
            <Sun corona={corona} />
          ) : (
            <Cloud tone={piece.tone} flip={piece.flip} glow={piece.lit ? glow : undefined} />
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
          className="wx-haze"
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
      <span ref={stage} aria-hidden="true" className="wx-stage -z-10">
        {litCloud && (
          <span
            ref={skyGlow}
            className="wx-sky-glow"
            style={{
              left: `calc(${litCloud.x * 100}% - 1.4em)`,
              bottom: `${litCloud.y - 0.5}em`,
            }}
          />
        )}
        {scene.rain && (
          <canvas
            ref={canvas}
            className="wx-rain"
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
      <span aria-hidden="true" className="wx-stage z-10">
        {/* The bolt strikes in front of the word, for the moment it shows, cut out of it by a
            ring of the page's colour as the letters are out of the clouds. */}
        {litCloud && (
          <span ref={bolt} className="wx-piece wx-bolt" style={boltStyle(litCloud)}>
            <Bolt />
          </span>
        )}
        {pieceNodes('front')}
        {hazeNodes(true)}
      </span>
    </>
  )
}

type Shown = { sky: Sky; says: string }

/** "Jakarta" in its own weather. */
export function WeatherWord({ shown }: { shown: Shown | undefined }) {
  const canHover = useCanHover()
  const root = useRef<HTMLButtonElement>(null)
  const word = useRef<HTMLSpanElement>(null)
  const running = useAmbient(root)
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const open = hovered || pinned

  useEffect(() => {
    if (!pinned) return
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return
      setPinned(false)
    }
    const escape = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && setPinned(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [pinned])

  const rainy = shown !== undefined && sceneOf(shown.sky).rain !== undefined
  return (
    <button
      ref={root}
      type="button"
      aria-label={shown ? `Jakarta: ${shown.says}` : 'Jakarta'}
      aria-expanded={open}
      data-sky={shown?.sky}
      data-ambient={ambientAttr(running)}
      className="wx relative isolate inline-block cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(true)}
      onBlur={() => {
        setHovered(false)
        setPinned(false)
      }}
      onClick={() => {
        play('select')
        setPinned((was) => !was)
      }}
    >
      {shown && <WeatherScene key={shown.sky} sky={shown.sky} running={running} word={word} />}
      {/* The word keeps its wet width, so the line never moves as it gets wet and dries. */}
      <span aria-hidden="true" className="inline-grid [&>*]:[grid-area:1/1]">
        <span className="invisible font-[520]">Jakarta</span>
        {/* A ring of the page's colour round the letters, so where a cloud, the sun or rain lies
            behind them they are cut out of it, as the sleeping avatar's Z's are. */}
        {shown && <span className={cn('wx-halo', rainy && 'font-[520]')}>Jakarta</span>}
        <span ref={word} className={cn('wx-word', rainy && 'font-[520]')}>
          Jakarta
        </span>
      </span>
      {shown && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute bottom-[calc(100%+0.75em)] left-1/2 isolate z-30 -translate-x-1/2 rounded-full px-2.5 py-1 text-[12px] leading-4 font-medium whitespace-nowrap text-neutral-700 transition-[opacity,translate] duration-150 dark:text-neutral-200',
            figures,
            open ? 'opacity-100' : 'translate-y-0.5 opacity-0',
          )}
        >
          <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
          {shown.says}
        </span>
      )}
    </button>
  )
}

const ago = (at: number) => {
  const minutes = Math.max(1, Math.round((Date.now() - at) / 60_000))
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return hours === 1 ? 'an hour ago' : `${hours} hours ago`
}

/** What the word shows for the weather as known: live, the last known, or the season's usual. */
export function shownFor(state: WeatherState): Shown | undefined {
  switch (state.status) {
    case 'loading':
      return undefined
    case 'live':
      return {
        sky: state.weather.sky,
        says: `${state.weather.temperature}° and ${state.weather.label} right now`,
      }
    case 'stale':
      return {
        sky: state.weather.sky,
        says: `${state.weather.temperature}° and ${state.weather.label}, ${ago(state.at)}`,
      }
    case 'offline':
      return {
        sky: state.guess,
        says:
          state.season === 'dry season'
            ? 'The dry season: mostly fair'
            : state.guess === 'rain'
              ? 'The rainy season: rain most afternoons'
              : 'The rainy season: grey skies',
      }
  }
}

const chipLabel = (state: WeatherState) => {
  switch (state.status) {
    case 'loading':
      return 'asking Open-Meteo'
    case 'live':
      return `${state.weather.temperature}°, ${state.weather.label}`
    case 'stale':
      return `Open-Meteo unreachable: last known, ${state.weather.label}`
    case 'offline':
      return `Open-Meteo unreachable: the ${state.season}’s usual sky`
  }
}

const [before, after] = aboutCopy.intro.split('Jakarta')

export function WeatherDemo() {
  const state = useJakartaWeather()
  const [preview, setPreview] = useState<Sky | 'live'>('live')
  const shown: Shown | undefined =
    preview === 'live' ? shownFor(state) : { sky: preview, says: `${preview} (a preview)` }

  return (
    <>
      <Lead>
        {before}
        <WeatherWord shown={shown} />
        {after}
      </Lead>
      <ChipRow label="Lab only:">
        <Chip pressed={preview === 'live'} onClick={() => setPreview('live')}>
          live ({chipLabel(state)})
        </Chip>
        {skies.map((sky) => (
          <Chip key={sky} pressed={preview === sky} onClick={() => setPreview(sky)}>
            {sky}
          </Chip>
        ))}
      </ChipRow>
    </>
  )
}
