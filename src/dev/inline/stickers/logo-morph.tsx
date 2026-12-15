import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { spring, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { useOnScreen } from './on-screen'
import { useFinePointer } from './shared'

import './b.css'

// The name as its own logo, and back. The "imo" mark is three outlined shapes, a capsule, a
// rounded rectangle and a circle, and each is one letter: the capsule morphs into the I, the
// rectangle into the m, the circle into the o. Every outline is resampled to the same number of
// points and the points are mixed, one spring per shape.
//
// It lands on the text itself. The letters' outlines are Allo's own (cut from the variable font
// at weight 400 and optical size 16, the lead paragraph's), placed where the browser set each
// letter: every origin is read from the real text with a Range, kerning included, and the
// baseline from a probe. Once the letters have landed the real text shows and the drawing hides,
// so at rest the name is ordinary text.

/** Allo's units per em, and the three letters' outlines in them (y up, origin on the baseline). */
const UPEM = 2048
const letters = [
  [
    'M287.5 1490Q323.3 1490 337.7 1475.6Q352 1461.3 352 1425.7V64.3Q352 28.7 337.7 14.4Q323.3 0 287.5 0H229.8Q194 0 179.7 14.4Q165.3 28.7 165.3 64.3V1425.7Q165.3 1461.3 179.7 1475.6Q194 1490 229.8 1490Z',
  ],
  [
    'M207.8 0Q172 0 157.7 14.4Q143.3 28.8 143.3 64.5V1044.3Q143.3 1080 157.7 1094.3Q172 1108.7 207.7 1108.7H251.4Q286.2 1108.7 300.6 1094.3Q315 1080 315 1045L316 913.3Q356.3 1015.3 441.7 1072Q527 1128.7 623 1128.7Q724 1128.7 799.8 1068.8Q875.7 1009 906.3 913Q946.3 1010.7 1040.7 1069.7Q1135.1 1128.7 1249.7 1128.7Q1345.3 1128.7 1423.8 1082.7Q1502.3 1036.7 1549.3 950.7Q1596.3 864.7 1596.3 744.7V64.2Q1596.3 28.6 1582 14.3Q1567.7 0 1532.1 0H1483.6Q1448 0 1433.7 14.3Q1419.3 28.7 1419.3 64.3V740.7Q1419.3 850.8 1353.1 908.4Q1286.9 966 1197.6 966Q1127.3 966 1073.2 933.8Q1019 901.7 988.8 846.2Q958.7 790.7 958.7 721.3V64.2Q958.7 28.7 944.3 14.3Q929.9 0 894.2 0H845.7Q810 0 795.7 14.3Q781.3 28.7 781.3 64.3V758.7Q781.3 848.8 719.5 907.4Q657.8 966 566.3 966Q500.3 966 444.3 933Q388.3 900 354.2 839.2Q320 778.4 320 695V64.2Q320 28.6 305.7 14.3Q291.3 0 255.5 0Z',
  ],
  [
    'M1109 548Q1109 424 1071.2 319.3Q1033.3 214.7 964.8 137.7Q896.3 60.7 803 18.3Q709.7 -24 599 -24Q488.7 -24 395.7 18.3Q302.7 60.7 234.5 137.7Q166.3 214.7 128.7 319.3Q91 424 91 548Q91 673 128.7 778.3Q166.3 883.7 234.5 961.3Q302.7 1039 395.7 1081.7Q488.7 1124.3 599 1124.3Q709.7 1124.3 803 1081.7Q896.3 1039 964.8 961.3Q1033.3 883.7 1071.2 778.3Q1109 673 1109 548Z',
    'M270.3 548Q270.3 435 310.5 341.2Q350.7 247.3 424.8 191.7Q499 136 599 136Q701 136 775.2 191.7Q849.3 247.3 889.8 341.2Q930.3 435 930.3 548Q930.3 662.3 889.8 756.7Q849.3 851 775.2 907.7Q701 964.3 599 964.3Q499 964.3 424.8 908.2Q350.7 852 310.5 757.7Q270.3 663.3 270.3 548Z',
  ],
] as const
/** Where a shape's hole closes when its letter has none: a line down the middle of a stem. */
const stems = [
  { x: 258.7, top: 1310, bottom: 180 },
  { x: 870, top: 780, bottom: 80 },
] as const

/** The mark's three shapes as the outer and inner edge of each outline (src/components/logo.tsx). */
const MARK = { width: 152, height: 68 }
const mark = [
  [
    'M0 22A22 22 0 0 1 44 22V46A22 22 0 0 1 0 46Z',
    'M12 22A10 10 0 0 1 32 22V46A10 10 0 0 1 12 46Z',
  ],
  [
    'M54 0H74A22 22 0 0 1 96 22V46A22 22 0 0 1 74 68H54A22 22 0 0 1 32 46V22A22 22 0 0 1 54 0Z',
    'M54 12H74A10 10 0 0 1 84 22V46A10 10 0 0 1 74 56H54A10 10 0 0 1 44 46V22A10 10 0 0 1 54 12Z',
  ],
  ['M84 34A34 34 0 1 1 152 34A34 34 0 1 1 84 34Z', 'M96 34A22 22 0 1 1 140 34A22 22 0 1 1 96 34Z'],
] as const
/** The inner edges' top and bottom, for placing a hole's points along a stem. */
const HOLE = { top: 12, bottom: 56 }

/** The mark's height in em: its width then comes to the name's, near enough. */
const MARK_HEIGHT = 0.8
/** The middle of a capital above the baseline, in em, where the mark is centred. */
const CAP_MIDDLE = 745 / UPEM
const POINTS = 144

type Point = readonly [number, number]
type Ring = Point[]
type Shape = { from: [Ring, Ring]; to: [Ring, Ring] }

/** `count` points evenly along a closed path's length. */
function sample(d: string, count: number): Ring {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const total = path.getTotalLength()
  return Array.from({ length: count }, (_, index) => {
    const point = path.getPointAtLength((index / count) * total)
    return [point.x, point.y] as const
  })
}

const area = (ring: Ring) =>
  ring.reduce((sum, [x, y], index) => {
    const [nx, ny] = ring[(index + 1) % ring.length] ?? ring[0]
    return sum + x * ny - nx * y
  }, 0) / 2

/** `to` wound the way `from` is and started where its points travel least. */
function align(from: Ring, to: Ring): Ring {
  const ring = Math.sign(area(from)) === Math.sign(area(to)) ? to : [...to].reverse()
  let best = 0
  let least = Infinity
  for (let shift = 0; shift < ring.length; shift++) {
    let cost = 0
    for (const [index, [x, y]] of from.entries()) {
      const [tx, ty] = ring[(index + shift) % ring.length] ?? [0, 0]
      cost += (tx - x) ** 2 + (ty - y) ** 2
    }
    if (cost < least) {
      least = cost
      best = shift
    }
  }
  return ring.map((_, index) => ring[(index + best) % ring.length] ?? ring[0])
}

const mixRing = (from: Ring, to: Ring, t: number) =>
  `${from
    .map(([x, y], index) => {
      const [tx, ty] = to[index] ?? [x, y]
      return `${index ? 'L' : 'M'}${(x + (tx - x) * t).toFixed(2)} ${(y + (ty - y) * t).toFixed(2)}`
    })
    .join('')}Z`

type Metrics = { origins: number[]; baseline: number; fontSize: number }

/** Each shape's outlines as the mark and as its letter, in the name's own pixels. */
function build({ origins, baseline, fontSize }: Metrics): Shape[] {
  const unit = fontSize / UPEM
  const scale = (MARK_HEIGHT * fontSize) / MARK.height
  const width = (origins[3] ?? 0) - (origins[0] ?? 0)
  const left = (origins[0] ?? 0) + (width - MARK.width * scale) / 2
  const top = baseline - CAP_MIDDLE * fontSize - (MARK.height * scale) / 2
  const place = (ring: Ring): Ring => ring.map(([x, y]) => [left + x * scale, top + y * scale])
  return mark.map(([outer, inner], index) => {
    const origin = origins[index] ?? 0
    const set = (ring: Ring): Ring => ring.map(([x, y]) => [origin + x * unit, baseline - y * unit])
    const glyph = letters[index] ?? letters[0]
    const holeInMark = sample(inner, POINTS)
    const fromOuter = place(sample(outer, POINTS))
    const fromInner = place(holeInMark)
    const toOuter = align(fromOuter, set(sample(glyph[0], POINTS)))
    const stem = stems[index]
    const counter = glyph[1]
    const toInner =
      counter === undefined
        ? // No counter: the hole flattens onto its stem, each point keeping its height.
          set(
            holeInMark.map(([, y]) => {
              const down = (y - HOLE.top) / (HOLE.bottom - HOLE.top)
              const at = stem ?? stems[0]
              return [at.x, at.top + (at.bottom - at.top) * down] as const
            }),
          )
        : align(fromInner, set(sample(counter, POINTS)))
    return { from: [fromOuter, fromInner], to: [toOuter, toInner] }
  })
}

/** How long the name rests as text, and as the mark, before it turns again. */
const HOLD = { text: 2000, mark: 4400, first: 1100 }
const morph = toMotion(spring(0.62, 0.12))
const STAGGER = 0.08
const HOLE_AHEAD = 1.7
const INK_FROM = 0.3

/**
 * "Imo" in the lead paragraph, turning into the mark and back on its own slow clock while it is
 * on screen. Hovering holds it as the mark; a click or Enter turns it at once.
 */
export function LogoName() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const button = useRef<HTMLButtonElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const shapes = useRef<Shape[] | null>(null)
  const onScreen = useOnScreen(button)
  const t0 = useMotionValue(0)
  const t1 = useMotionValue(0)
  const t2 = useMotionValue(0)
  const progress = useRef<MotionValue<number>[]>([t0, t1, t2])
  const running = useRef<AnimationPlaybackControls[]>([])
  // What the clock wants (0 the mark, 1 the text), what a hover holds, and what shows.
  const [wanted, setWanted] = useState<0 | 1>(0)
  const [hovered, setHovered] = useState(false)
  const [released, setReleased] = useState(false)
  const [ready, setReady] = useState(false)
  const [landed, setLanded] = useState(false)
  const target: 0 | 1 = hovered && !released ? 0 : wanted

  const draw = useCallback((index: number) => {
    const shape = shapes.current?.[index]
    const path = paths.current[index]
    const value = progress.current[index]
    if (!shape || !path || !value) return
    const t = value.get()
    // A hole with no counter to become closes ahead of the outline, so the letter forms solid.
    const hole = index === 2 ? t : Math.min(1, t * HOLE_AHEAD)
    path.setAttribute(
      'd',
      mixRing(shape.from[0], shape.to[0], t) + mixRing(shape.from[1], shape.to[1], hole),
    )
    // Its own colour as the mark, the text's as a letter, turning over the last of the way.
    const ink = Math.max(0, Math.min(1, (t - INK_FROM) / (1 - INK_FROM)))
    path.style.setProperty('--stickers-b-ink', `${(ink * 100).toFixed(1)}%`)
  }, [])

  // Measure where the browser set the letters, again whenever the font or the size changes.
  useLayoutEffect(() => {
    if (reduced) return
    const measure = () => {
      const node = text.current?.firstChild
      if (!button.current || !probe.current || !text.current || !node) return
      const box = button.current.getBoundingClientRect()
      const range = document.createRange()
      const origins = [0, 1, 2].map((at) => {
        range.setStart(node, at)
        range.setEnd(node, at + 1)
        return range.getBoundingClientRect().left - box.left
      })
      range.setStart(node, 2)
      range.setEnd(node, 3)
      origins.push(range.getBoundingClientRect().right - box.left)
      shapes.current = build({
        origins,
        baseline: probe.current.getBoundingClientRect().bottom - box.top,
        fontSize: Number.parseFloat(getComputedStyle(text.current).fontSize),
      })
      for (const index of [0, 1, 2]) draw(index)
      setReady(true)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (button.current) observer.observe(button.current)
    let live = true
    void document.fonts.ready.then(() => live && measure())
    return () => {
      live = false
      observer.disconnect()
    }
  }, [draw, reduced])

  // The shapes are drawn as they move, and the real text takes over once all three have landed
  // on it; the first step back toward the mark hands the name back to the shapes.
  useEffect(() => {
    const offs = progress.current.map((value, index) =>
      value.on('change', () => {
        draw(index)
        setLanded(progress.current.every((each) => each.get() > 0.999))
      }),
    )
    return () => {
      for (const off of offs) off()
    }
  }, [draw])

  // Turn to the target: every shape springs on from where it is, so a quick second turn only
  // retargets the three springs.
  useEffect(() => {
    if (reduced || !ready) return
    for (const controls of running.current) controls.stop()
    running.current = progress.current.map((value, index) =>
      animate(value, target, { ...morph, delay: (target ? index : 2 - index) * STAGGER }),
    )
  }, [ready, reduced, target])

  // The slow clock, running only while the name is on screen and no one is holding it.
  const first = useRef(true)
  useEffect(() => {
    if (reduced || !ready || !onScreen || hovered) return
    const wait = first.current ? HOLD.first : wanted ? HOLD.text : HOLD.mark
    const timer = window.setTimeout(() => {
      first.current = false
      setWanted(wanted ? 0 : 1)
    }, wait)
    return () => window.clearTimeout(timer)
  }, [hovered, onScreen, ready, reduced, wanted])

  if (reduced) {
    // Still: the mark in its colours, then the name.
    return (
      <span className="whitespace-nowrap">
        <svg
          viewBox={`0 0 ${MARK.width} ${MARK.height}`}
          aria-hidden="true"
          className="stickers-b-mark mr-[0.3em] inline-block h-[0.8em] w-auto align-[-0.04em]"
        >
          {mark.map(([outer, inner]) => (
            <path key={outer} d={outer + inner} fillRule="evenodd" />
          ))}
        </svg>
        Imo
      </span>
    )
  }

  return (
    <button
      ref={button}
      type="button"
      aria-label="Imo"
      aria-pressed={target === 0}
      className="relative cursor-pointer rounded-sm outline-offset-4 select-none focus-visible:outline-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => {
        if (fine && event.pointerType === 'mouse') setHovered(true)
      }}
      onPointerLeave={() => {
        setHovered(false)
        setReleased(false)
      }}
      onClick={() => {
        first.current = false
        setWanted(target ? 0 : 1)
        if (hovered) setReleased(true)
      }}
    >
      <span ref={probe} aria-hidden="true" className="inline-block size-0" />
      <span ref={text} aria-hidden="true" className={cn(!landed && 'text-transparent')}>
        Imo
      </span>
      <svg
        aria-hidden="true"
        width="1"
        height="1"
        className={cn(
          'stickers-b-mark pointer-events-none absolute top-0 left-0 overflow-visible',
          (!ready || landed) && 'invisible',
        )}
      >
        {[0, 1, 2].map((index) => (
          <path
            key={index}
            ref={(element) => {
              paths.current[index] = element
            }}
            fillRule="evenodd"
          />
        ))}
      </svg>
    </button>
  )
}
