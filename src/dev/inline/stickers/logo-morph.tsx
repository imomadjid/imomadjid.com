import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import type { AnimationPlaybackControls, MotionValue } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { spring, toMotion } from '#/lib/transition'

import { morphShapes } from './logo-morph-data'
import { useOnScreen } from './on-screen'
import { useFinePointer } from './shared'

// The name as its own logo, and back, in the text's own colour. The "imo" mark is three lines, a
// capsule, a rounded rectangle and a circle, and each is one letter: the capsule folds shut into
// the I's stem; the rectangle opens at the middle of its floor, which draws back into the feet as
// the top sinks into two arches and the middle stem grows down between them; and the circle settles
// into the o. A letter here is a line too, its centre-line, as wide at every point as the letter is
// there, so the whole turn is one pen line changing shape: nothing fills in, flips or crosses
// itself, and every frame on the way reads as the letters forming.
//
// It lands on the text itself. Each letter's line is placed where the browser set that letter
// (every origin is read from the real text with a Range, kerning included, and the baseline from a
// probe), and over the last of the way the real text comes up over the lines and they go, so at
// rest the name is ordinary text.

/** Allo's units per em. */
const UPEM = 2048
/** The mark's box in its own units, and its line's width there for the weight of the text. */
const MARK = { width: 152, height: 68, line: 8.4 }
/** The mark's height in em: its width then comes to the name's, near enough. */
const MARK_HEIGHT = 0.76
/** The middle of a capital above the baseline, in em, where the mark is centred. */
const CAP_MIDDLE = 745 / UPEM

type Line = {
  /** Each point as the mark and as the letter (x, y, x, y), and the line's width at it. */
  from: number[]
  to: number[]
  widthFrom: number
  widthTo: number[]
  lead: readonly number[] | undefined
  open: boolean
}
type Metrics = { origins: number[]; baseline: number; fontSize: number }

/** Each shape as the mark's line and as its letter's, in the name's own pixels. */
function build({ origins, baseline, fontSize }: Metrics): Line[] {
  const unit = fontSize / UPEM
  const scale = (MARK_HEIGHT * fontSize) / MARK.height
  const width = (origins[3] ?? 0) - (origins[0] ?? 0)
  const left = (origins[0] ?? 0) + (width - MARK.width * scale) / 2
  const top = baseline - CAP_MIDDLE * fontSize - (MARK.height * scale) / 2
  return morphShapes.map((shape, index) => {
    const origin = origins[index] ?? 0
    return {
      from: shape.mark.map((value, at) => (at % 2 ? top : left) + value * scale),
      to: shape.letter.map((value, at) =>
        at % 2 ? baseline - value * unit : origin + value * unit,
      ),
      widthFrom: MARK.line * scale,
      widthTo: shape.width.map((value) => value * unit),
      lead: shape.lead,
      open: shape.open ?? false,
    }
  })
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t
const n = (value: number) => value.toFixed(3)

/** A point that leads is further along the turn than the rest, by an ease out. */
const ahead = (t: number) => 1 - (1 - t) ** 2

/**
 * The line at `t` as a shape to fill: a disc at every point and a band to the next, so its width
 * can differ from point to point, which a stroke's can't. All are wound one way, so a nonzero
 * fill is their union.
 */
function ribbon({ from, to, widthFrom, widthTo, lead, open }: Line, t: number) {
  const early = ahead(t) - t
  const count = widthTo.length
  const xs: number[] = []
  const ys: number[] = []
  const radii: number[] = []
  for (let index = 0; index < count; index++) {
    const own = t + (lead?.[index] ?? 0) * early
    xs.push(mix(from[index * 2] ?? 0, to[index * 2] ?? 0, own))
    ys.push(mix(from[index * 2 + 1] ?? 0, to[index * 2 + 1] ?? 0, own))
    radii.push(mix(widthFrom, widthTo[index] ?? widthFrom, own) / 2)
  }
  let d = ''
  // The way the line was last heading, for a disc whose own band has no length.
  let ux = 1
  let uy = 0
  for (let index = 0; index < count; index++) {
    const x = xs[index] ?? 0
    const y = ys[index] ?? 0
    const r = radii[index] ?? 0
    const next = index + 1 < count ? index + 1 : open ? -1 : 0
    const dx = (xs[next] ?? x) - x
    const dy = (ys[next] ?? y) - y
    const length = Math.hypot(dx, dy)
    if (length > 0.001) {
      ux = dx / length
      uy = dy / length
      const q = radii[next] ?? r
      const nx = x + dx
      const ny = y + dy
      d += `M${n(x - uy * r)} ${n(y + ux * r)}L${n(nx - uy * q)} ${n(ny + ux * q)}L${n(nx + uy * q)} ${n(ny - ux * q)}L${n(x + uy * r)} ${n(y - ux * r)}Z`
    }
    // The disc, in quarters from where the line leaves it. A quarter's ends fix its centre well;
    // a half's don't once they are rounded, and each disc then sat a tenth of a pixel aside, a
    // bead on the line. Starting on the line, not on the band's corner, leaves no speck there.
    const arc = `A${n(r)} ${n(r)} 0 0 0 `
    d += `M${n(x + ux * r)} ${n(y + uy * r)}${arc}${n(x + uy * r)} ${n(y - ux * r)}${arc}${n(x - ux * r)} ${n(y - uy * r)}${arc}${n(x - uy * r)} ${n(y + ux * r)}${arc}${n(x + ux * r)} ${n(y + uy * r)}Z`
  }
  return d
}

const ramp = (value: number, from: number, to: number) =>
  Math.max(0, Math.min(1, (value - from) / (to - from)))

/**
 * How long the name rests as text, and as the mark, before it turns again, and how long the mark
 * shows before the first turn into the name.
 */
const HOLD = { text: 10_000, mark: 2400, first: 1100 }
/** No bounce: a line that overshot its letter would show past the text it lands on. */
const morph = toMotion(spring(0.7))
/** The shapes turn one after another, in reading order into the name and back from its end. */
const STAGGER = 0.07
/**
 * Where, along the turn, the real text comes up over the lines, and where the lines then go: only
 * once the lines are within a few hundredths of a pixel of the letters, or the text would show
 * beside them as a ghost.
 */
const LAND = { text: [0.97, 0.995], lines: [0.995, 0.9995] } as const

/**
 * "Imo" in the lead paragraph. It arrives as the logo and turns into the name, which it then is:
 * ordinary text, turning back into the logo for a moment now and then while it is on screen.
 * Hovering holds it as the logo; a click or Enter turns it at once.
 */
export function LogoName() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const button = useRef<HTMLButtonElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const drawing = useRef<SVGSVGElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const lines = useRef<Line[] | null>(null)
  const onScreen = useOnScreen(button)
  const t0 = useMotionValue(0)
  const t1 = useMotionValue(0)
  const t2 = useMotionValue(0)
  const progress = useRef<MotionValue<number>[]>([t0, t1, t2])
  const running = useRef<AnimationPlaybackControls[]>([])
  // What the clock wants (0 the mark, 1 the text), and what a hover holds.
  const [wanted, setWanted] = useState<0 | 1>(0)
  const [hovered, setHovered] = useState(false)
  const [released, setReleased] = useState(false)
  const [ready, setReady] = useState(false)
  const target: 0 | 1 = hovered && !released ? 0 : wanted

  const draw = useCallback(() => {
    const all = lines.current
    if (!all) return
    let least = 1
    for (const [index, line] of all.entries()) {
      const path = paths.current[index]
      const t = progress.current[index]?.get() ?? 0
      least = Math.min(least, t)
      if (!path) continue
      path.setAttribute('d', ribbon(line, t))
    }
    // The real text comes up over the lines as the last of them lands, and then they go.
    const landed = least > LAND.lines[1]
    text.current?.style.setProperty('opacity', ramp(least, ...LAND.text).toFixed(3))
    drawing.current?.style.setProperty('opacity', (1 - ramp(least, ...LAND.lines)).toFixed(3))
    drawing.current?.style.setProperty('visibility', landed ? 'hidden' : 'visible')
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
      lines.current = build({
        origins,
        baseline: probe.current.getBoundingClientRect().bottom - box.top,
        fontSize: Number.parseFloat(getComputedStyle(text.current).fontSize),
      })
      draw()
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

  useEffect(() => {
    const offs = progress.current.map((value) => value.on('change', draw))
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
  useEffect(
    () => () => {
      for (const controls of running.current) controls.stop()
    },
    [],
  )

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
    // Still: the mark in the text's colour and weight, then the name.
    return (
      <span className="whitespace-nowrap">
        <svg
          viewBox={`0 0 ${MARK.width} ${MARK.height}`}
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth={MARK.line}
          className="mr-[0.32em] inline-block h-[0.76em] w-auto align-[-0.02em]"
        >
          <rect x="6" y="6" width="32" height="56" rx="16" />
          <rect x="38" y="6" width="52" height="56" rx="16" />
          <circle cx="118" cy="34" r="28" />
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
      <span ref={text} aria-hidden="true" className="opacity-0">
        Imo
      </span>
      <svg
        ref={drawing}
        aria-hidden="true"
        width="1"
        height="1"
        fill="currentColor"
        className="pointer-events-none absolute top-0 left-0 overflow-visible"
      >
        {[0, 1, 2].map((index) => (
          <path
            key={index}
            ref={(element) => {
              paths.current[index] = element
            }}
          />
        ))}
      </svg>
    </button>
  )
}
