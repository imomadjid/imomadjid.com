import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { Pill, ink, seeded, useCalm } from './shared'
import type { CompanyKey } from './shared'

// Each pill arrives first as a quick pen wireframe of itself, outline, logo circle and a scribble
// for the label, then the real glass pill comes into focus underneath as the sketch erases: from
// sketch to shipped. Dwell on a pill and the sketch ghosts back over it, like tracing paper.

type Point = [number, number]

// A smooth path through points (Catmull-Rom as cubic Béziers).
function smooth(points: Point[]) {
  if (points.length < 2) return ''
  let d = `M${points[0][0].toFixed(2)},${points[0][1].toFixed(2)}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? p2
    const c1: Point = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Point = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`
  }
  return d
}

/** A point on a w x h stadium's outline, `t` turns round from the left end's middle. */
function stadium(w: number, h: number, t: number, grow = 0): Point {
  const r = h / 2 + grow
  const straight = w - h
  const perimeter = 2 * straight + 2 * Math.PI * r
  let s = (((t % 1) + 1) % 1) * perimeter
  const cy = h / 2
  // Left arc (upper half, going clockwise from the left middle), then top, right arc, bottom.
  const quarterArc = Math.PI * r
  if (s < quarterArc / 2) {
    const a = Math.PI + s / r
    return [h / 2 + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  s -= quarterArc / 2
  if (s < straight) return [h / 2 + s, cy - r]
  s -= straight
  if (s < quarterArc) {
    const a = -Math.PI / 2 + s / r
    return [w - h / 2 + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  s -= quarterArc
  if (s < straight) return [w - h / 2 - s, cy + r]
  s -= straight
  const a = Math.PI / 2 + s / r
  return [h / 2 + r * Math.cos(a), cy + r * Math.sin(a)]
}

function sketch(w: number, h: number, seed: number) {
  const random = seeded(seed)
  const jitter = (amount: number) => (random() - 0.5) * 2 * amount
  const pass = (from: number, to: number, grow: number) => {
    const points: Point[] = []
    const steps = 34
    let drift = 0
    for (let i = 0; i <= steps; i++) {
      drift += jitter(0.35)
      drift *= 0.85
      const [x, y] = stadium(w, h, from + ((to - from) * i) / steps, grow + drift)
      points.push([x + jitter(0.25), y + jitter(0.25)])
    }
    return smooth(points)
  }
  // The logo: a circle gone round a little more than once.
  const circle: Point[] = []
  const cx = 18 + jitter(0.6)
  const cy = h / 2 + jitter(0.5)
  for (let i = 0; i <= 22; i++) {
    const a = -Math.PI * 0.8 + (i / 22) * Math.PI * 2.3
    const r = 6.6 + jitter(0.5) + i * 0.04
    circle.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  // The label: a zig-zag scribble along the line.
  const zig: Point[] = []
  const start = 32
  const end = w - 11
  const count = Math.max(4, Math.round((end - start) / 7))
  for (let i = 0; i <= count; i++) {
    const x = start + ((end - start) * i) / count + jitter(0.8)
    zig.push([x, h / 2 + (i % 2 ? 3.4 : -3.4) + jitter(0.8)])
  }
  return {
    outline: [pass(0.03, 0.97, 0), pass(0.58, 1.22, 0.9)],
    logo: smooth(circle),
    label: smooth(zig),
  }
}

const reveal = cssSpring(swiftui.smooth)

// Each piece's slot in a pill's 650 ms: outline (two passes), logo, label, then the swap.
const slots = [
  { at: 0, for: 180 },
  { at: 170, for: 100 },
  { at: 260, for: 100 },
  { at: 360, for: 140 },
]
const SWAP = 500

function SketchPill({ company, at, seed }: { company: CompanyKey; at: number; seed: number }) {
  const calm = useCalm()
  const pill = useRef<HTMLAnchorElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [ghost, setGhost] = useState(false)
  const dwell = useRef<ReturnType<typeof setTimeout>>(undefined)

  useLayoutEffect(() => {
    const el = pill.current
    if (!el) return
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useEffect(() => () => clearTimeout(dwell.current), [])

  const paths = useMemo(() => (size ? sketch(size.w, size.h, seed) : null), [size, seed])
  const pieces = paths ? [...paths.outline, paths.logo, paths.label] : []

  const pillStyle: CSSProperties = calm
    ? {}
    : {
        animationDelay: `${at + SWAP}ms`,
        animationDuration: `${reveal.duration}s`,
        animationTimingFunction: reveal.easing,
      }

  return (
    <span
      className="relative inline-block"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return
        clearTimeout(dwell.current)
        dwell.current = setTimeout(() => setGhost(true), 600)
      }}
      onPointerLeave={() => {
        clearTimeout(dwell.current)
        setGhost(false)
      }}
    >
      <span
        className={cn('inline-block', calm ? 'work-fade-in' : 'work-shipped')}
        style={pillStyle}
      >
        <Pill ref={pill} company={company} />
      </span>
      {size && paths && (
        <svg
          aria-hidden="true"
          className={cn('pointer-events-none absolute top-0 left-0 overflow-visible', ink)}
          width={size.w}
          height={size.h}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {!calm &&
            pieces.map((d, index) => (
              <path
                key={d}
                d={d}
                pathLength={1}
                className="work-pen work-sketch"
                style={{
                  animationDelay: `${at + slots[index].at}ms, ${at + SWAP + index * 25}ms`,
                  animationDuration: `${slots[index].for}ms, 200ms`,
                }}
              />
            ))}
          {/* Tracing paper: the sketch again, faint and a pixel off, while the pointer dwells. */}
          <g
            className={cn('transition-opacity duration-200', ghost ? 'opacity-35' : 'opacity-0')}
            transform="translate(1 1)"
          >
            {pieces.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        </svg>
      )}
    </span>
  )
}

export function PenSketchPill() {
  return (
    <div className="space-y-8">
      <Para>
        I’m a software engineer at <SketchPill company="docdraft" at={400} seed={3} />, building
        experiences that help Americans through high-stress, anxious legal situations. Before that,
        I was a UX engineer at <SketchPill company="meetingAi" at={900} seed={11} />, where I
        designed and built apps across web and mobile that use AI before, during, and after
        meetings.
      </Para>
      <Para>
        I was lucky enough to get selected for the{' '}
        <SketchPill company="apple" at={1400} seed={23} />, where I learned to build native
        experiences for the Apple ecosystem alongside world-class developers and mentors, in an
        environment even Steve Jobs would love.
      </Para>
    </div>
  )
}
