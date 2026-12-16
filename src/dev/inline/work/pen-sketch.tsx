import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

import { AcademyPara, WorkPara } from './copy'
import { useCalm } from './live'
import { appleMark, docdraftMark } from './logo-paths'
import { Pill, PillLogo, companies, seeded } from './shared'
import type { CompanyKey } from './shared'

// The entrance only: as the paragraph comes into view, each pill is first a quick ballpoint
// sketch of itself (its outline in two passes, a loose trace of the company's logo, a scribble
// for the name), and then the real glass pill comes into focus as the pen's lines go: from sketch
// to shipped. After that it is the homepage's pill and nothing more: the drawing is taken out of
// the page, and the pill has no hover effect of its own.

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

// Meeting.ai's mark is an image (a round blue face under headphones), so its strokes are drawn
// by hand here, in the logo's 16 x 16 box: the face, the band over it, and the two ear cups.
const meetingStrokes: Point[][] = [
  [
    [3.4, 9.6],
    [3.9, 6.6],
    [6.1, 4.6],
    [8.6, 4.3],
    [11.2, 5.4],
    [12.7, 7.9],
    [12.6, 10.8],
    [11, 13.1],
    [8.3, 14],
    [5.5, 13.3],
    [3.7, 11.4],
    [3.5, 9.2],
  ],
  [
    [2.2, 8.8],
    [2.5, 5.4],
    [4.6, 2.6],
    [8, 1.6],
    [11.4, 2.6],
    [13.5, 5.4],
    [13.8, 8.8],
  ],
  [
    [2.4, 8.4],
    [1.5, 9.6],
    [1.7, 11.6],
    [2.9, 12.2],
    [3.3, 10.2],
    [2.6, 8.5],
  ],
  [
    [13.6, 8.4],
    [14.5, 9.6],
    [14.3, 11.6],
    [13.1, 12.2],
    [12.7, 10.2],
    [13.4, 8.5],
  ],
]

const traced = new Map<string, Point[][]>()
/**
 * A logo's outlines as points in a 16 x 16 box: each of `mark`'s paths walked along its length,
 * going a little past where it started as a pen closing a loop does.
 */
function trace(key: string, mark: string[]) {
  const known = traced.get(key)
  if (known) return known
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.style.position = 'absolute'
  document.body.append(svg)
  const walked = mark.map((d) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', d)
    svg.append(path)
    const length = path.getTotalLength()
    return { path, length }
  })
  const longest = Math.max(...walked.map((each) => each.length))
  const strokes = walked.map(({ path, length }) => {
    const count = Math.max(9, Math.round((length / longest) * 30))
    const points: Point[] = []
    for (let i = 0; i <= count + 1; i++) {
      const at = path.getPointAtLength((((i / count) * length) % length) + 0.001)
      points.push([at.x, at.y])
    }
    return points
  })
  svg.remove()
  const all = strokes.flat()
  const left = Math.min(...all.map((p) => p[0]))
  const top = Math.min(...all.map((p) => p[1]))
  const width = Math.max(...all.map((p) => p[0])) - left
  const height = Math.max(...all.map((p) => p[1])) - top
  const scale = 14.6 / Math.max(width, height)
  const boxed = strokes.map((stroke) =>
    stroke.map(([x, y]): Point => [
      8 + (x - left - width / 2) * scale,
      8 + (y - top - height / 2) * scale,
    ]),
  )
  traced.set(key, boxed)
  return boxed
}

const logoStrokes = (company: CompanyKey) =>
  company === 'docdraft'
    ? trace(company, docdraftMark)
    : company === 'apple'
      ? trace(company, appleMark)
      : meetingStrokes

// Where LinkButton sets the logo: 10px in, 16px square, centred on the pill's height.
const LOGO_LEFT = 10

function sketch(company: CompanyKey, w: number, h: number, seed: number) {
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
  // The logo, loosely: its real outlines with a hand's wander in them.
  const top = (h - 16) / 2
  const logo = logoStrokes(company).map((stroke) => {
    let driftX = 0
    let driftY = 0
    return smooth(
      stroke.map(([x, y]): Point => {
        driftX = (driftX + jitter(0.22)) * 0.8
        driftY = (driftY + jitter(0.22)) * 0.8
        return [LOGO_LEFT + x + driftX + jitter(0.12), top + y + driftY + jitter(0.12)]
      }),
    )
  })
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
    outline: [pass(0.03, 0.985, 0.8), pass(0.58, 1.2, 1.7)],
    logo,
    label: smooth(zig),
  }
}

const reveal = cssSpring(swiftui.smooth)

// A pill's sketch, in ms from its start: the outline's two passes, then the logo's strokes
// shared out over LOGO_FOR, the label's scribble, and the swap to the real pill.
const OUTLINE = [
  { at: 0, for: 260 },
  { at: 230, for: 150 },
]
const LOGO_AT = 380
const LOGO_FOR = 420
const LABEL = { at: 800, for: 160 }
const SWAP = 1040
/** The outline fades as the glass it stood for arrives. */
const OUTLINE_GOES = 360

type Stage = 'waiting' | 'sketching' | 'shipped'
type Vars = CSSProperties & Record<`--${string}`, string>

export function SketchPill({
  company,
  at,
  seed,
  go,
}: {
  company: CompanyKey
  at: number
  seed: number
  /** The paragraph has come into view: draw. */
  go: boolean
}) {
  const calm = useCalm()
  const pill = useRef<HTMLAnchorElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [shipped, setShipped] = useState(false)

  // Measured once, as the drawing starts: a second measure would start its strokes again.
  useEffect(() => {
    const el = pill.current
    if (go && el) setSize({ w: el.offsetWidth, h: el.offsetHeight })
  }, [go])

  const paths = useMemo(
    () => (size ? sketch(company, size.w, size.h, seed) : null),
    [company, size, seed],
  )

  const stage: Stage = calm || shipped ? 'shipped' : paths ? 'sketching' : 'waiting'
  const timing: Vars = {
    '--ship-at': `${at + SWAP}ms`,
    '--ship-for': `${reveal.duration}s`,
    '--ship-ease': reveal.easing,
  }
  const logoShare = paths ? LOGO_FOR / paths.logo.length : 0

  return (
    <Pill
      ref={pill}
      company={company}
      className={stage === 'shipped' ? undefined : `work-${stage}`}
      style={stage === 'sketching' ? timing : undefined}
      glassClassName="work-ship"
      // The logo and the name sit in spans the entrance can fade; shipped, the spans do nothing.
      logo={
        <span className="work-ship">
          <PillLogo company={company} className="mr-1.5" />
        </span>
      }
      label={<span className="work-ship">{companies[company].name}</span>}
      onAnimationEnd={(event) => {
        if (event.animationName === 'work-focus-in') setShipped(true)
      }}
      layers={
        stage === 'sketching' &&
        size &&
        paths && (
          <svg
            aria-hidden="true"
            className="work-pen-ink pointer-events-none absolute top-0 left-0 overflow-visible"
            width={size.w}
            height={size.h}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {/* The outline: drawn on, then it fades as the glass arrives. */}
            {paths.outline.map((d, index) => (
              <path
                key={d}
                d={d}
                pathLength={1}
                className="work-pen work-sketch-outline"
                style={{
                  animationDelay: `${at + OUTLINE[index].at}ms, ${at + SWAP}ms`,
                  animationDuration: `${OUTLINE[index].for}ms, ${OUTLINE_GOES}ms`,
                }}
              />
            ))}
            {/* The logo and the name's scribble: drawn on, then erased as the real ones arrive. */}
            {[...paths.logo, paths.label].map((d, index) => {
              const label = index === paths.logo.length
              const from = label ? LABEL.at : LOGO_AT + index * logoShare
              return (
                <path
                  key={d}
                  d={d}
                  pathLength={1}
                  className="work-pen work-sketch"
                  style={{
                    animationDelay: `${at + from}ms, ${at + SWAP + index * 30}ms`,
                    animationDuration: `${label ? LABEL.for : logoShare}ms, 220ms`,
                  }}
                />
              )
            })}
          </svg>
        )
      }
    />
  )
}

const starts = { docdraft: 100, meetingAi: 650, apple: 1200 }
const seeds = { docdraft: 3, meetingAi: 11, apple: 23 }

export function PenSketchPill() {
  const frame = useRef<HTMLDivElement>(null)
  const [go, setGo] = useState(false)

  // Once, when the paragraphs are in view and the page's fonts have set the pills' widths.
  useEffect(() => {
    const el = frame.current
    if (!el) return
    let live = true
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        void document.fonts.ready.then(() => {
          if (live) setGo(true)
        })
      },
      { threshold: 0.6 },
    )
    observer.observe(el)
    return () => {
      live = false
      observer.disconnect()
    }
  }, [])

  const pill = (company: CompanyKey) => (
    <SketchPill company={company} at={starts[company]} seed={seeds[company]} go={go} />
  )
  return (
    <div ref={frame} className="space-y-8">
      <WorkPara pill={pill} />
      <AcademyPara pill={pill} />
    </div>
  )
}
