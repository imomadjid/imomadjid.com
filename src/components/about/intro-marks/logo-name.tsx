import { animate, cancelFrame, frame, useMotionValue } from 'motion/react'
import type { AnimationPlaybackControls } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { LAND, MARK, buildLines, ramp, ribbon } from '#/lib/about/intro-marks-logo'
import type { MorphLine } from '#/lib/about/intro-marks-logo'
import type { MarkLetter } from '#/lib/about/intro-marks-logo-letters'
import { spring, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

// “Imo” in the intro arrives as the logo and turns into the name, which it then is: ordinary text,
// turning back into the logo for a moment now and then while it is on screen. Each letter's line
// is placed where the browser set that letter (every origin is read from the real text with a
// Range, kerning included, and the baseline from a probe), and over the last of the way the real
// text comes up over the lines and they go, so at rest the name is ordinary text. Hovering holds it
// as the logo; a click or Enter turns it at once. The geometry is src/lib/about/intro-marks-logo.ts.

/**
 * How long the name rests as text, and as the mark, before it turns again, and how long the mark
 * shows, once its word has come into focus, before the first turn into the name.
 */
const HOLD = { text: 10_000, mark: 2400, first: 1100 }
/** No bounce: a line that overshot its letter would show past the text it lands on. */
const morph = toMotion(spring(0.7))
/** The shapes turn one after another, in reading order into the name and back from its end. */
const STAGGER = 0.07

/** The mark as the logo draws it, in the text's colour and weight. */
function Mark({ className }: { className: string }) {
  return (
    <svg
      viewBox={`0 0 ${MARK.width} ${MARK.height}`}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={MARK.line}
      className={className}
    >
      <rect x="6" y="6" width="32" height="56" rx="16" />
      <rect x="38" y="6" width="52" height="56" rx="16" />
      <circle cx="118" cy="34" r="28" />
    </svg>
  )
}

/**
 * “Imo.” in the intro, for the anchor `'Imo.'`: the full stop stays on the name's line. Under
 * reduced motion it is the mark beside the name, still.
 */
export function LogoName() {
  const calm = useCalm()
  const canHover = useCanHover()
  const root = useRef<HTMLSpanElement>(null)
  const box = useRef<HTMLElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const drawing = useRef<SVGSVGElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const lines = useRef<MorphLine[] | null>(null)
  const onScreen = useOnScreen(root)
  const inFocus = useInFocus(root)
  const t0 = useMotionValue(0)
  const t1 = useMotionValue(0)
  const t2 = useMotionValue(0)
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
      const t = [t0, t1, t2][index]?.get() ?? 0
      least = Math.min(least, t)
      paths.current[index]?.setAttribute('d', ribbon(line, t))
    }
    // The real text comes up over the lines as the last of them lands, and then they go.
    const landed = least > LAND.lines[1]
    text.current?.style.setProperty('opacity', ramp(least, ...LAND.text).toFixed(3))
    drawing.current?.style.setProperty('opacity', (1 - ramp(least, ...LAND.lines)).toFixed(3))
    drawing.current?.style.setProperty('visibility', landed ? 'hidden' : 'visible')
  }, [t0, t1, t2])

  // Measure where the browser set the letters, again whenever the font or the size changes. The
  // letters' lines load apart (they are most of the turn's weight); until they come, and on the
  // server, the box shows the mark they start as.
  useLayoutEffect(() => {
    if (calm) return
    let letters: readonly MarkLetter[] | null = null
    const measure = () => {
      const node = text.current?.firstChild
      if (!letters || !box.current || !probe.current || !text.current || !node) return
      const frame = box.current.getBoundingClientRect()
      const range = document.createRange()
      const origins = [0, 1, 2].map((at) => {
        range.setStart(node, at)
        range.setEnd(node, at + 1)
        return range.getBoundingClientRect().left - frame.left
      })
      range.setStart(node, 2)
      range.setEnd(node, 3)
      origins.push(range.getBoundingClientRect().right - frame.left)
      lines.current = buildLines(
        {
          origins,
          baseline: probe.current.getBoundingClientRect().bottom - frame.top,
          fontSize: Number.parseFloat(getComputedStyle(text.current).fontSize),
        },
        letters,
      )
      draw()
      setReady(true)
    }
    let live = true
    void import('#/lib/about/intro-marks-logo-letters').then((loaded) => {
      letters = loaded.markLetters
      if (live) measure()
    })
    const observer = new ResizeObserver(measure)
    if (box.current) observer.observe(box.current)
    void document.fonts.ready.then(() => live && measure())
    const shown = text.current
    const lineLayer = drawing.current
    return () => {
      live = false
      observer.disconnect()
      // Reduced motion shows the plain name: drop what the drawing set.
      shown?.style.removeProperty('opacity')
      lineLayer?.style.removeProperty('opacity')
      lineLayer?.style.removeProperty('visibility')
      lines.current = null
      setReady(false)
    }
  }, [calm, draw])

  // All three change in a frame's update step, so its render step draws them together: the step
  // holds a function once however often it is scheduled.
  useEffect(() => {
    const schedule = () => frame.render(draw, false, true)
    const off0 = t0.on('change', schedule)
    const off1 = t1.on('change', schedule)
    const off2 = t2.on('change', schedule)
    return () => {
      off0()
      off1()
      off2()
      cancelFrame(draw)
    }
  }, [draw, t0, t1, t2])

  // Turn to the target: every shape springs on from where it is, so a quick second turn only
  // retargets the three springs.
  useEffect(() => {
    if (calm || !ready) return
    for (const controls of running.current) controls.stop()
    running.current = [t0, t1, t2].map((value, index) =>
      animate(value, target, { ...morph, delay: (target ? index : 2 - index) * STAGGER }),
    )
  }, [calm, ready, target, t0, t1, t2])
  useEffect(
    () => () => {
      for (const controls of running.current) controls.stop()
    },
    [],
  )

  // The slow clock, from once the word has come into focus, running only while the name is on
  // screen and no one is holding it.
  const first = useRef(true)
  useEffect(() => {
    if (calm || !ready || !inFocus || !onScreen || hovered) return
    const wait = first.current ? HOLD.first : wanted ? HOLD.text : HOLD.mark
    const timer = window.setTimeout(() => {
      first.current = false
      setWanted(wanted ? 0 : 1)
    }, wait)
    return () => window.clearTimeout(timer)
  }, [calm, hovered, inFocus, onScreen, ready, wanted])

  // The name's box: the text, the mark the server draws until the lines are measured (the same
  // mark the lines start as, centred over the name on the middle of a capital), and the lines.
  const layers = (
    <>
      <span className="self-baseline">
        <span ref={probe} aria-hidden="true" className="inline-block size-0" />
        <span ref={text} className="opacity-0 motion-reduce:opacity-100">
          Imo
        </span>
      </span>
      <Mark
        className={cn(
          // 0.76em tall, as wide as its 152 by 68 box, with margins that take that width back so
          // the name alone sizes the box; its foot 0.016em under the baseline puts its middle on
          // a capital's (745 of Allo's 2048 units).
          'mx-[calc(0.76em*-76/68)] w-[calc(0.76em*152/68)] max-w-none translate-y-[0.0162em] self-baseline justify-self-center motion-reduce:hidden',
          ready && 'invisible',
        )}
      />
      <svg
        ref={drawing}
        aria-hidden="true"
        width="1"
        height="1"
        fill="currentColor"
        className="pointer-events-none absolute top-0 left-0 overflow-visible motion-reduce:hidden"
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
    </>
  )

  const boxClass = 'relative inline-grid select-none [&>*]:[grid-area:1/1]'
  return (
    <span ref={root} className="whitespace-nowrap">
      <Mark className="mr-[0.32em] hidden h-[0.76em] w-auto align-[-0.02em] motion-reduce:inline-block" />
      {calm ? (
        <span ref={box} className={boxClass}>
          {layers}
        </span>
      ) : (
        <button
          ref={(element) => {
            box.current = element
          }}
          type="button"
          className={cn(
            boxClass,
            'cursor-pointer rounded-sm outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring',
          )}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setHovered(true)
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
          {layers}
        </button>
      )}
      .
    </span>
  )
}
