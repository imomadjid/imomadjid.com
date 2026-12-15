import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { cn } from '#/lib/utils'

import { jitter, mulberry32, reducedMotion, writeEase } from './pen'

// Hand-dragged highlighter swipes laid behind words, one per line the words take. Each is its own
// small SVG placed in the paragraph (which is `relative isolate`, so a swipe at z -1 sits behind
// its text): a silhouette with a ragged start and a dry-brush tail, roughened by a seeded
// displacement and streaked as a marker's felt streaks, revealed left to right with clip-path.

export type MarkerMode = 'draw' | 'reswipe' | 'restroke'

export type MarkerSpec = {
  /** The inline span to mark; its line fragments each get a swipe. */
  target: RefObject<HTMLElement | null>
  /** Classes that set `--ink-marker` (and its dark value) and any blend mode. */
  tone: string
  /** Seeds the silhouette and its roughness; a new seed draws a new stroke. */
  seed: number
  /** Bumped to play `mode` again. 0 is the entrance. */
  take: number
  mode: MarkerMode
  /** Entrance delay in ms, and how long a full-width stroke takes. */
  delay: number
  duration: number
  easing?: string
}

type Fragment = { x: number; y: number; width: number; height: number }

/**
 * Where the swipes go: each line fragment of the target, from `lift` em below its baseline up
 * `height` em, a little wider than the word.
 */
function measure(container: HTMLElement, target: HTMLElement, height: number, lift: number) {
  const origin = container.getBoundingClientRect()
  const size = Number.parseFloat(getComputedStyle(target).fontSize) || 16
  // The baseline sits a fixed way down each fragment (one font), read off a probe.
  const probe = target.querySelector('[data-ink-baseline]')
  const rects = [...target.getClientRects()]
  const first = rects[0]
  const baselineOffset =
    probe && first ? probe.getBoundingClientRect().top - first.top : (first?.height ?? size) * 0.78
  return rects
    .filter((rect) => rect.width > 1)
    .map((rect): Fragment => ({
      x: rect.left - origin.left - size * 0.12,
      y: rect.top - origin.top + baselineOffset + size * lift - size * height,
      width: rect.width + size * 0.24,
      height: size * height,
    }))
}

/** A swipe's silhouette, `width` by `height`: a ragged start, wavy edges and a dry-brush tail. */
export function swipePath(width: number, height: number, seed: number) {
  const random = mulberry32(seed)
  // The body covers the words; the tail runs out past them as the marker lifts.
  const tail = Math.min(width * 0.18, height * 1.6)
  const body = width
  const r = (value: number) => Number(value.toFixed(2))
  const top: string[] = []
  const steps = Math.max(3, Math.round(body / 14))
  // The start: the felt lands a touch rounded and uneven.
  const startTop = height * (0.12 + random() * 0.12)
  let d = `M${r(height * 0.18 + jitter(random))} ${r(startTop)}`
  for (let index = 1; index <= steps; index++) {
    top.push(`L${r((index / steps) * body)} ${r(jitter(random) * height * 0.06)}`)
  }
  d += top.join('')
  // The tail: three streaks of felt running out as the marker dries, the middle one longest.
  const streaks = 3
  for (let index = 0; index < streaks; index++) {
    const y0 = (index / streaks) * height
    const y1 = ((index + 1) / streaks) * height
    const reach = body + tail * (0.2 + random() * 0.45) * (index === 1 ? 1 : 0.75)
    d += `L${r(reach)} ${r(y0 + (y1 - y0) * 0.35)}L${r(reach - 1.5)} ${r(y0 + (y1 - y0) * 0.75)}`
    if (index < streaks - 1) d += `L${r(body + tail * 0.12 * random())} ${r(y1)}`
  }
  const bottom: string[] = []
  for (let index = steps; index >= 0; index--) {
    bottom.push(`L${r((index / steps) * body)} ${r(height + jitter(random) * height * 0.06)}`)
  }
  d += bottom.join('')
  d += `L${r(jitter(random) * 0.8)} ${r(height * (0.7 + random() * 0.15))}Z`
  return d
}

function Swipe({ fragment, spec, delay }: { fragment: Fragment; spec: MarkerSpec; delay: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const [seed, setSeed] = useState(spec.seed)
  const firstTake = useRef(spec.take)
  const fading = useRef<Animation | null>(null)
  const pad = 3
  const id = `ink-swipe-${spec.seed}-${Math.round(fragment.x)}-${Math.round(fragment.y)}`

  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg) return
    const shown = 'inset(-40% -4% -40% -4%)'
    const hidden = 'inset(-40% 100% -40% -4%)'
    const gone = 'inset(-40% -4% -40% 104%)'
    const animations: Animation[] = []
    const reveal = (at: number, duration: number) =>
      animations.push(
        svg.animate([{ clipPath: hidden }, { clipPath: shown }], {
          delay: at,
          duration,
          easing: spec.easing ?? writeEase,
          fill: 'backwards',
        }),
      )
    if (spec.take === firstTake.current) {
      if (reducedMotion()) return
      reveal(delay, spec.duration)
    } else if (spec.mode === 'reswipe') {
      if (reducedMotion()) return
      // Lifts away to the right, then drags in again from the left.
      const lift = svg.animate([{ clipPath: shown }, { clipPath: gone }], {
        duration: 160,
        easing: 'cubic-bezier(0.4, 0, 1, 1)',
      })
      animations.push(lift)
      reveal(160, 300)
    } else if (reducedMotion()) {
      queueMicrotask(() => setSeed(spec.seed))
    } else {
      // Fades, then a new stroke (a new seed) draws from the left.
      const fade = svg.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 120,
        fill: 'forwards',
      })
      fading.current = fade
      void fade.finished.then(
        () => setSeed(spec.seed),
        () => {},
      )
    }
    return () => {
      for (const animation of animations) animation.cancel()
    }
  }, [spec.take, spec.mode, spec.seed, spec.duration, spec.easing, delay])

  // After a restroke's fade swaps the seed, draw the new stroke in.
  const drawnSeed = useRef(seed)
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || drawnSeed.current === seed) return
    drawnSeed.current = seed
    fading.current?.cancel()
    fading.current = null
    if (reducedMotion()) return
    const animation = svg.animate(
      [{ clipPath: 'inset(-40% 100% -40% -4%)' }, { clipPath: 'inset(-40% -4% -40% -4%)' }],
      { duration: spec.duration, easing: spec.easing ?? writeEase, fill: 'backwards' },
    )
    return () => animation.cancel()
  }, [seed, spec.duration, spec.easing])

  const random = mulberry32(seed * 7 + 3)
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      width={fragment.width + pad * 2 + fragment.height}
      height={fragment.height + pad * 2}
      viewBox={`${-pad} ${-pad} ${fragment.width + pad * 2 + fragment.height} ${fragment.height + pad * 2}`}
      className={cn('pointer-events-none absolute -z-10 overflow-visible', spec.tone)}
      style={{ left: fragment.x - pad, top: fragment.y - pad }}
    >
      <defs>
        <filter id={id} x="-10%" y="-50%" width="120%" height="200%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.7"
            numOctaves={2}
            seed={Math.floor(random() * 1000)}
            result="grain"
          />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.6" result="rough" />
          {/* Felt streaks: noise stretched along the stroke, taken into the alpha. */}
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.55"
            numOctaves={1}
            seed={Math.floor(random() * 1000)}
            result="streaks"
          />
          <feColorMatrix
            in="streaks"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 0.62"
            result="felt"
          />
          <feComposite in="rough" in2="felt" operator="in" />
        </filter>
      </defs>
      <path
        d={swipePath(fragment.width, fragment.height, seed)}
        fill="var(--ink-marker)"
        filter={`url(#${id})`}
      />
    </svg>
  )
}

/**
 * Swipes behind each spec's target, placed in the layer's parent, which is `relative isolate`.
 * `height` and `lift` are in em: how tall a swipe is and how far below the baseline it reaches.
 */
export function MarkerLayer({
  markers,
  height,
  lift,
}: {
  markers: MarkerSpec[]
  height: number
  lift: number
}) {
  const [layout, setLayout] = useState<Fragment[][]>([])
  const anchor = useRef<HTMLSpanElement>(null)
  const specs = useRef(markers)
  useLayoutEffect(() => {
    specs.current = markers
  })
  const count = markers.length

  useLayoutEffect(() => {
    // The layer measures from its parent, whose ref isn't attached yet as this effect runs.
    const root = anchor.current?.parentElement
    if (!root) return
    const update = () => {
      setLayout(
        specs.current.map((spec) =>
          spec.target.current ? measure(root, spec.target.current, height, lift) : [],
        ),
      )
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(root)
    void document.fonts.ready.then(update)
    return () => observer.disconnect()
  }, [height, lift, count])

  return (
    <>
      <span ref={anchor} hidden />
      {markers.map((spec, index) => {
        const fragments = layout[index] ?? []
        const total = fragments.reduce((sum, each) => sum + each.width, 0) || 1
        let before = 0
        return fragments.map((fragment, line) => {
          // A stroke over several lines runs on from one line to the next at one pace.
          const delay = spec.delay + (before / total) * spec.duration
          before += fragment.width
          const share = fragments.length > 1 ? fragment.width / total : 1
          return (
            <Swipe
              key={`${index}-${line}-${Math.round(fragment.x)}-${Math.round(fragment.y)}`}
              fragment={fragment}
              spec={{ ...spec, duration: spec.duration * share }}
              delay={delay}
            />
          )
        })
      })}
    </>
  )
}
