import Scritto from '@scritto/react'
import { play } from 'cuelume'
import { animate, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { useSleepFocus } from '#/lib/sleep-focus-client'
import { swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { MarkerLayer } from '../ink/marker'
import type { MarkerSpec } from '../ink/marker'
import {
  ALLO_X,
  BaselineProbe,
  Chip,
  ChipRow,
  ChoiceChips,
  LAND_AT,
  PenPath,
  around,
  drawStroke,
  eraseStroke,
  handFont,
  hintInk,
  jitter,
  mulberry32,
  reducedMotion,
  roughLoop,
  signatureInk,
  squiggle,
  useBox,
  useCanHover,
  useHand,
  useSessionValue,
  wipeOut,
  wobbleLine,
  writeEase,
  writeIn,
} from '../ink/pen'
import type { Box } from '../ink/pen'
import { Lead, Para, aboutCopy, labAsset, useFontFace } from '../kit'
import type { InlineConcept } from '../kit'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const cancelAll = (animations: Animation[]) => {
  for (const animation of animations) animation.cancel()
  animations.length = 0
}

/** An inline-block word with an overlay SVG in its own pixels, drawn from its measured box. */
function InkWord({
  children,
  marks,
  className,
  svgClassName,
}: {
  children: ReactNode
  marks: (box: Box) => ReactNode
  className?: string
  svgClassName?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const box = useBox(ref)
  return (
    <span ref={ref} className={cn('relative inline-block', className)}>
      {children}
      <BaselineProbe />
      {box && (
        <svg
          aria-hidden="true"
          width={box.width}
          height={box.height}
          className={cn('pointer-events-none absolute top-0 left-0 overflow-visible', svgClassName)}
        >
          {marks(box)}
        </svg>
      )}
    </span>
  )
}

// =============================================================================================
// Software, struck: design engineer

const [strikeLead] = around(aboutCopy.intro, 'design engineer.')
const strikeStyles = ['pen', 'typed', 'rolled'] as const
type StrikeStyle = (typeof strikeStyles)[number]

const STRIKE_DRAW = 320
const strikePath = (box: Box, seed = 11) => {
  const y = box.baseline - box.fontSize * 0.33
  return wobbleLine([-2, y + 0.6], [box.width + 2, y - 0.6], { seed, wobble: 0.45, segments: 3 })
}

/** (a) A pen strike, a caret, and "design" written in above. */
function PenEdit() {
  useHand()
  const word = useRef<HTMLSpanElement>(null)
  const box = useBox(word)
  const strike = useRef<SVGPathElement>(null)
  const caret = useRef<SVGPathElement>(null)
  const hand = useRef<HTMLSpanElement>(null)
  const busy = useRef(false)
  const alive = useRef(true)
  const running = useRef<Animation[]>([])
  const canHover = useCanHover()
  const ready = box !== null

  useLayoutEffect(() => {
    alive.current = true
    const [s, c, h] = [strike.current, caret.current, hand.current]
    if (!ready || !s || !c || !h || reducedMotion()) return
    const animations = running.current
    animations.push(
      drawStroke(s, { delay: LAND_AT, duration: STRIKE_DRAW }),
      drawStroke(c, { delay: LAND_AT + STRIKE_DRAW + 80, duration: 120 }),
      writeIn(h, { delay: LAND_AT + STRIKE_DRAW + 200, duration: 420 }),
    )
    return () => {
      alive.current = false
      cancelAll(animations)
    }
  }, [ready])

  const replay = async (tapped: boolean) => {
    const [s, c, h] = [strike.current, caret.current, hand.current]
    if (!s || !c || !h || busy.current || reducedMotion()) return
    // A replay already running, or the entrance, blocks a new one.
    if (running.current.some((each) => each.playState === 'running')) return
    if (tapped) play('select', { emphasis: 'subtle' })
    busy.current = true
    cancelAll(running.current)
    const out = [
      eraseStroke(s, { duration: 260 }),
      eraseStroke(c, { duration: 120 }),
      wipeOut(h, { duration: 260 }),
    ]
    running.current.push(...out)
    await wait(260 + 300)
    if (!alive.current) return
    cancelAll(running.current)
    running.current.push(
      drawStroke(s, { duration: STRIKE_DRAW }),
      drawStroke(c, { delay: STRIKE_DRAW + 80, duration: 120 }),
      writeIn(h, { delay: STRIKE_DRAW + 200, duration: 420 }),
    )
    await wait(STRIKE_DRAW + 640)
    busy.current = false
  }

  const gap = box ? box.fontSize * 0.14 : 0
  return (
    <button
      type="button"
      aria-label="design engineer"
      className="-mx-0.5 inline-block cursor-default rounded-sm px-0.5 align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => {
        if (canHover && event.pointerType === 'mouse') void replay(false)
      }}
      onClick={(event) => {
        // A mouse already replayed it on hover.
        if (canHover && event.detail > 0) return
        void replay(true)
      }}
    >
      <span aria-hidden="true">
        <span ref={word} className="relative inline-block">
          software
          <BaselineProbe />
          {box && (
            <svg
              width={box.width}
              height={box.height}
              className={cn(
                'pointer-events-none absolute top-0 left-0 overflow-visible',
                signatureInk,
              )}
            >
              <path
                ref={strike}
                d={strikePath(box)}
                pathLength={1}
                strokeDasharray="1 1"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
              {/* The proofreader's caret, under the gap where the new word goes in. */}
              <path
                ref={caret}
                d={`M${box.width + gap - 3.2} ${box.baseline + 7.5} L${box.width + gap} ${box.baseline + 2.6} L${box.width + gap + 3.3} ${box.baseline + 7.2}`}
                pathLength={1}
                strokeDasharray="1 1"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {/* Written in the line gap above, so the leading never moves. */}
          <span
            ref={hand}
            className={cn(
              'pointer-events-none absolute left-[14%] text-[1.2em] leading-none whitespace-nowrap',
              handFont,
              hintInk,
            )}
            style={{
              bottom: box ? box.height - box.baseline + box.fontSize * ALLO_X + 1 : '100%',
              rotate: '-3deg',
            }}
          >
            design
          </span>
        </span>{' '}
        engineer
      </span>
    </button>
  )
}

/** (b) "software engineer" struck and folded away, "design engineer" typed in its place. */
function TypedEdit() {
  useFontFace('Compagnon', labAsset('fonts/compagnon-italic.woff2'), compagnonItalic)
  const phrase = 'design engineer'
  const struck = useRef<HTMLSpanElement>(null)
  const box = useBox(struck)
  const strike = useRef<SVGPathElement>(null)
  const [folded, setFolded] = useState(false)
  const [typed, setTyped] = useState(0)
  const [take, setTake] = useState(0)
  const [reverted, setReverted] = useState(false)
  const reduce = useReducedMotion()
  const ready = box !== null

  // The edit: the strike, a hold, the fold, then typing.
  const edit = (initial: boolean) => {
    const timers: ReturnType<typeof setTimeout>[] = []
    const s = strike.current
    if (reducedMotion()) {
      setFolded(true)
      setTyped(phrase.length)
      return () => {}
    }
    const start = initial ? LAND_AT : 0
    if (s) drawStroke(s, { delay: start, duration: STRIKE_DRAW })
    timers.push(setTimeout(() => setFolded(true), start + STRIKE_DRAW + 250))
    for (let index = 1; index <= phrase.length; index++) {
      timers.push(setTimeout(() => setTyped(index), start + STRIKE_DRAW + 250 + 380 + index * 45))
    }
    return () => {
      for (const timer of timers) clearTimeout(timer)
    }
  }

  useLayoutEffect(() => {
    if (!ready) return
    return edit(take === 0)
    // Each take plays the edit once.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [ready, take])

  const done = typed === phrase.length
  const undo = async () => {
    play('toggle')
    if (!done) return
    for (let count = phrase.length - 1; count >= 0; count--) {
      setTyped(count)
      if (!reducedMotion()) await wait(18)
    }
    setFolded(false)
    setReverted(true)
  }

  return (
    <span className="group/typed relative">
      <span className="sr-only">design engineer</span>
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ width: folded ? 0 : (box?.width ?? 'auto') }}
        transition={reduce ? { duration: 0 } : toMotion(swiftui.smooth)}
        className="inline-block overflow-hidden align-top whitespace-nowrap"
      >
        <span ref={struck} className="relative inline-block">
          software engineer
          <BaselineProbe />
          {box && (
            <svg
              width={box.width}
              height={box.height}
              className={cn(
                'pointer-events-none absolute top-0 left-0 overflow-visible',
                signatureInk,
              )}
            >
              <path
                ref={strike}
                d={strikePath(box, 23)}
                pathLength={1}
                strokeDasharray="1 1"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </svg>
          )}
        </span>
      </motion.span>
      {typed > 0 && (
        <button
          type="button"
          aria-label={done ? 'Undo the edit' : 'Replay the edit'}
          onClick={() => {
            if (done) void undo()
          }}
          className="relative inline-block cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <span
            aria-hidden="true"
            className="text-neutral-900 dark:text-neutral-100"
            style={{
              fontFamily: 'Compagnon',
              fontStyle: 'italic',
              fontSizeAdjust: `ex-height ${ALLO_X * 0.92}`,
            }}
          >
            {phrase.slice(0, typed)}
          </span>
          {done && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[calc(100%-0.55em)] left-0 text-[0.78em] whitespace-nowrap text-neutral-500 line-through decoration-neutral-400 opacity-0 transition-opacity duration-200 dark:text-neutral-400 dark:decoration-neutral-600 [@media(hover:hover)]:group-hover/typed:opacity-30"
            >
              software engineer
            </span>
          )}
        </button>
      )}
      {typed > 0 && !reduce && (
        <span
          key={`caret-${done}`}
          aria-hidden="true"
          className="ink-caret -mr-[2px] ml-px inline-block h-[1.05em] w-px bg-current align-[-0.18em] text-neutral-900 dark:text-neutral-100"
          style={{ animationPlayState: done ? 'running' : 'paused', opacity: done ? undefined : 1 }}
        />
      )}
      {reverted && (
        <button
          type="button"
          aria-label="Replay the edit"
          className="absolute inset-0 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          onClick={() => {
            play('toggle')
            setReverted(false)
            setTake((n) => n + 1)
          }}
        />
      )}
    </span>
  )
}
const compagnonItalic = { style: 'italic' }

/** (c) "software" struck, then rolled over glyph by glyph into "design". */
function RolledEdit() {
  const word = useRef<HTMLSpanElement>(null)
  const box = useBox(word)
  const strike = useRef<SVGPathElement>(null)
  const [choice, setChoice] = useState<boolean | null>(null)
  const [caretTake, setCaretTake] = useState(0)
  const reduce = useReducedMotion()
  // With reduced motion the edit starts made.
  const rolled = choice ?? Boolean(reduce)
  const ready = box !== null

  useLayoutEffect(() => {
    if (!ready || reducedMotion()) return
    const s = strike.current
    if (s) drawStroke(s, { delay: LAND_AT, duration: STRIKE_DRAW })
    const timer = setTimeout(
      () => {
        setChoice(true)
        setCaretTake((n) => n + 1)
      },
      LAND_AT + STRIKE_DRAW + 250,
    )
    return () => clearTimeout(timer)
  }, [ready])

  // The strike lifts as the word rolls over, and draws again over a rolled-back "software".
  useEffect(() => {
    const s = strike.current
    if (!s || reducedMotion()) return
    if (rolled) {
      const fade = s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })
      return () => fade.cancel()
    }
    const draw = drawStroke(s, { delay: 420, duration: STRIKE_DRAW })
    return () => draw.cancel()
  }, [rolled])

  const shown = box
  return (
    <button
      type="button"
      aria-label={rolled ? 'design engineer' : 'software engineer, struck'}
      className="inline-block cursor-pointer rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onClick={() => {
        play('toggle')
        setChoice(!rolled)
        setCaretTake((n) => n + 1)
      }}
    >
      <span aria-hidden="true">
        <span ref={word} className="relative inline-block">
          <Scritto
            value={rolled ? 'design' : 'software'}
            trend={rolled ? 1 : -1}
            bounce
            animated={!reduce}
          />
          <BaselineProbe />
          {shown && (
            <svg
              width={shown.width}
              height={shown.height}
              className={cn(
                'pointer-events-none absolute top-0 left-0 overflow-visible',
                signatureInk,
                rolled && 'opacity-0',
              )}
            >
              <path
                ref={strike}
                d={strikePath(shown, 31)}
                pathLength={1}
                strokeDasharray="1 1"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </svg>
          )}
        </span>
        {rolled && caretTake > 0 && !reduce && (
          <span
            key={caretTake}
            className="ink-caret -mr-[2px] ml-px inline-block h-[1.05em] w-px bg-current align-[-0.18em] text-neutral-900 [--ink-caret-blinks:2] [animation-delay:450ms] dark:text-neutral-100"
          />
        )}{' '}
        engineer
      </span>
    </button>
  )
}

function StrikeRewrite() {
  const [style, setStyle] = useSessionValue('strike-style', 'pen')
  // SAFETY: only the chips below store this key, always one of strikeStyles.
  const current = (strikeStyles.includes(style as StrikeStyle) ? style : 'pen') as StrikeStyle
  return (
    <div>
      <Lead>
        {strikeLead}
        {current === 'pen' && <PenEdit key="pen" />}
        {current === 'typed' && <TypedEdit key="typed" />}
        {current === 'rolled' && <RolledEdit key="rolled" />}.
      </Lead>
      <ChoiceChips label="Style" options={strikeStyles} value={current} onChange={setStyle} />
    </div>
  )
}

// =============================================================================================
// Circled "wow."

const [wowBefore] = around(aboutCopy.taste, '“wow.”')

function CircledWow() {
  const [take, setTake] = useState(0)
  const [messy, setMessy] = useState(0)
  const clicks = useRef<number[]>([])
  const loop = useRef<SVGPathElement>(null)
  const sparks = useRef<SVGGElement>(null)

  // Each take after the entrance erases the loop and draws it again faster, with sparks.
  useLayoutEffect(() => {
    const path = loop.current
    if (take === 0 || !path || reducedMotion()) return
    const animations = [
      eraseStroke(path, { duration: 160 }),
      ...[...(sparks.current?.children ?? [])].map((spark, index) =>
        drawStroke(spark, { delay: 380 + index * 40, duration: 110, easing: 'ease-out' }),
      ),
    ]
    const timer = setTimeout(() => {
      animations[0]?.cancel()
      animations.push(drawStroke(path, { duration: 380, easing: writeEase }))
    }, 170)
    return () => {
      clearTimeout(timer)
      cancelAll(animations)
    }
  }, [take])

  const press = () => {
    play('select', { emphasis: 'subtle' })
    const now = performance.now()
    clicks.current = [...clicks.current.filter((at) => now - at < 1500), now]
    if (clicks.current.length >= 3) {
      clicks.current = []
      setMessy((n) => n + 1)
    }
    setTake((n) => n + 1)
  }

  return (
    <Para>
      {wowBefore}
      <button
        type="button"
        aria-label="“wow.”"
        onClick={press}
        className="ml-[0.1em] inline-block cursor-pointer rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
      >
        <InkWord
          className="text-neutral-900 dark:text-neutral-100"
          svgClassName={signatureInk}
          marks={(box) => {
            // Round the word from its baseline to its quotes' tops.
            const half = box.fontSize * 0.37
            const cx = box.width / 2
            const cy = box.baseline - half
            const rx = box.width / 2 + box.fontSize * 0.2
            const ry = half + box.fontSize * 0.24
            const angle = -Math.PI / 4
            const ex = cx + (rx + 3) * Math.cos(angle)
            const ey = cy + (ry + 3) * Math.sin(angle)
            return (
              <>
                <LoopPath
                  pathRef={loop}
                  d={roughLoop({
                    cx,
                    cy,
                    rx,
                    ry,
                    seed: 5,
                    laps: 1.1,
                    startAngle: -2.62,
                    drift: 2.6,
                  })}
                />
                <g ref={sparks} stroke="currentColor" strokeWidth={1.3} strokeLinecap="round">
                  {[-1.15, -0.8, -0.42].map((a, index) => {
                    const length = [6, 7, 5][index]
                    const x0 = ex + 2 * Math.cos(a)
                    const y0 = ey + 2 * Math.sin(a)
                    return (
                      <path
                        key={a}
                        d={`M${x0} ${y0} L${x0 + length * Math.cos(a)} ${y0 + length * Math.sin(a)}`}
                        pathLength={1}
                        strokeDasharray="1 1"
                        strokeDashoffset={take > 0 ? 0 : 1}
                        className={cn(take === 0 && 'opacity-0')}
                      />
                    )
                  })}
                </g>
                {messy > 0 && (
                  <MessyLoop
                    key={messy}
                    d={roughLoop({
                      cx: cx + 1,
                      cy: cy - 0.5,
                      rx: rx + 3,
                      ry: ry + 2,
                      seed: 40 + messy,
                      laps: 1.25,
                      startAngle: -2.4,
                      drift: 4,
                      wobble: 2.4,
                    })}
                  />
                )}
              </>
            )
          }}
        >
          “wow.”
        </InkWord>
      </button>
    </Para>
  )
}

/** The loop itself: drawn in at the entrance, then left to CircledWow's takes. */
function LoopPath({ d, pathRef }: { d: string; pathRef: React.RefObject<SVGPathElement | null> }) {
  useLayoutEffect(() => {
    const path = pathRef.current
    if (!path || reducedMotion()) return
    const animation = drawStroke(path, { delay: LAND_AT, duration: 650, easing: writeEase })
    return () => animation.cancel()
    // The entrance plays once, as the loop first mounts.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])
  return (
    <path
      ref={pathRef}
      d={d}
      pathLength={1}
      strokeDasharray="1 1"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

/** A second, messier loop for three quick clicks, which fades after two seconds. */
function MessyLoop({ d }: { d: string }) {
  const ref = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    const path = ref.current
    if (!path) return
    const animations = [
      reducedMotion() ? null : drawStroke(path, { duration: 420, easing: writeEase }),
      path.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: 2000,
        duration: 500,
        fill: 'forwards',
      }),
    ]
    return () => {
      for (const animation of animations) animation?.cancel()
    }
  }, [])
  return (
    <path
      ref={ref}
      d={d}
      pathLength={1}
      strokeDasharray="1 1"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

// =============================================================================================
// "that's me" arrow to the avatar

const [, leadAfterImo] = around(aboutCopy.intro, 'Hey, I’m Imo')
const NOTE_KEY = 'thats-me-gone'
const imoWeight = cssSpring(swiftui.snappy)

type ArrowGeometry = { shaft: string; head: string; note: { x: number; y: number } }

function arrowFrom(container: DOMRect, avatar: DOMRect, word: DOMRect): ArrowGeometry {
  const r = avatar.width / 2
  const cx = avatar.left - container.left + r
  const cy = avatar.top - container.top + r
  const reach = r + 6
  const end: [number, number] = [cx + reach * Math.cos(0.75), cy + reach * Math.sin(0.75)]
  const start: [number, number] = [
    word.left - container.left + word.width * 0.62,
    word.top - container.top - 3,
  ]
  const c1: [number, number] = [start[0] + 4, start[1] - 20]
  const c2: [number, number] = [end[0] + 22, end[1] + 6]
  const shaft = `M${start[0]} ${start[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${end[0]} ${end[1]}`
  // A quick two-stroke head along the shaft's last heading, as the wand hint's.
  const dx = end[0] - c2[0]
  const dy = end[1] - c2[1]
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const wing = (turn: number): [number, number] => {
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    return [end[0] - 7 * (ux * cos - uy * sin), end[1] - 7 * (ux * sin + uy * cos)]
  }
  const [a, b] = [wing(0.55), wing(-0.5)]
  return {
    shaft,
    head: `M${a[0]} ${a[1]} L${end[0]} ${end[1]} L${b[0]} ${b[1]}`,
    note: { x: avatar.right - container.left + 12, y: cy + 10 },
  }
}

function ThatsMeArrow() {
  useHand()
  const root = useRef<HTMLDivElement>(null)
  const avatar = useRef<HTMLImageElement>(null)
  const imo = useRef<HTMLSpanElement>(null)
  const [geometry, setGeometry] = useState<ArrowGeometry | null>(null)
  const [hovered, setHovered] = useState(false)
  const [previewAsleep, setPreviewAsleep] = useState(false)
  const [gone, setGone] = useSessionValue(NOTE_KEY, '')
  const asleep = useSleepFocus() || previewAsleep
  const canHover = useCanHover()

  useLayoutEffect(() => {
    const container = root.current
    if (!container) return
    const measure = () => {
      const [a, w] = [avatar.current, imo.current]
      if (!a || !w) return
      setGeometry(
        arrowFrom(
          container.getBoundingClientRect(),
          a.getBoundingClientRect(),
          w.getBoundingClientRect(),
        ),
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [])

  const hover = canHover
    ? { onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) }
    : {}

  return (
    <div ref={root} className="relative">
      <div className="mb-10 flex">
        <img
          ref={avatar}
          src="/images/imo-avatar.webp"
          alt=""
          width={56}
          height={56}
          className="size-14 rounded-full bg-neutral-200 dark:bg-neutral-800"
          {...hover}
        />
      </div>
      <Lead>
        Hey, I’m{' '}
        <span
          ref={imo}
          {...hover}
          style={{
            fontVariationSettings: `'wght' ${hovered ? 600 : 400}`,
            transition: `font-variation-settings ${imoWeight.duration}s ${imoWeight.easing}`,
          }}
        >
          Imo
        </span>
        {leadAfterImo}
      </Lead>
      {geometry && !gone && (
        <ArrowNote
          key={asleep ? 'asleep' : 'awake'}
          geometry={geometry}
          asleep={asleep}
          first={!asleep}
          onDismiss={() => setGone('1')}
        />
      )}
      <ChipRow>
        <Chip pressed={previewAsleep} onClick={() => setPreviewAsleep((was) => !was)}>
          preview asleep
        </Chip>
        {gone && <Chip onClick={() => setGone(null)}>Reset note</Chip>}
      </ChipRow>
    </div>
  )
}

// The eraser's back-and-forth passes, as the wand hint's SCRUBS, over a 140 x 40 note.
const SCRUBS = [
  'M-6 2 L146 -4 L-6 12 L146 6 L-6 22 L146 16 L-6 32 L146 26 L-6 42 L146 36',
  'M146 42 L-6 38 L146 30 L-6 26 L146 18 L-6 14 L146 6 L-6 2',
]

function ArrowNote({
  geometry,
  asleep,
  first,
  onDismiss,
}: {
  geometry: ArrowGeometry
  asleep: boolean
  first: boolean
  onDismiss: () => void
}) {
  const root = useRef<SVGSVGElement>(null)
  const [erasing, setErasing] = useState(false)
  const id = `ink-scrub-${useId().replaceAll(':', '')}`
  const label = asleep ? 'that’s me, asleep' : 'that’s me'

  // Writes in: the note, then the shaft and its head, as the wand hint does. A note that
  // replaces another (the sleep state flipped) writes straight away.
  useLayoutEffect(() => {
    const svg = root.current
    if (!svg) return
    const start = first && performance.now() < 4000 ? 1400 : 250
    if (reducedMotion()) {
      const fade = svg.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: start,
        duration: 300,
        fill: 'backwards',
      })
      return () => fade.cancel()
    }
    const animations: Animation[] = []
    for (const text of svg.querySelectorAll('[data-note]'))
      animations.push(writeIn(text, { delay: start, duration: 600 }))
    const shaftAt = start + 600 + 80
    for (const path of svg.querySelectorAll('[data-shaft]'))
      animations.push(drawStroke(path, { delay: shaftAt, duration: 380 }))
    for (const path of svg.querySelectorAll('[data-head]'))
      animations.push(drawStroke(path, { delay: shaftAt + 420, duration: 140, easing: 'linear' }))
    for (const path of svg.querySelectorAll('[data-z]'))
      animations.push(drawStroke(path, { delay: start + 560, duration: 260, easing: 'linear' }))
    return () => cancelAll(animations)
  }, [first])

  useEffect(() => {
    const svg = root.current
    if (!svg || !erasing) return
    for (const animation of svg.getAnimations({ subtree: true })) animation.finish()
    const still = reducedMotion()
    const animations = still
      ? []
      : [...svg.querySelectorAll('[data-scrub]')].map((scrub, index) =>
          scrub.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
            delay: index * 360,
            duration: 500,
            easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
            fill: 'forwards',
          }),
        )
    const fade = svg.animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: still ? 0 : 680,
      duration: still ? 200 : 220,
      fill: 'forwards',
    })
    let cancelled = false
    void fade.finished.then(
      () => {
        if (!cancelled) onDismiss()
      },
      () => {},
    )
    return () => {
      cancelled = true
      cancelAll(animations)
    }
  }, [erasing, onDismiss])

  const { x, y } = geometry.note
  return (
    <svg
      ref={root}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 size-full overflow-visible', hintInk)}
    >
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x={x - 20} y={y - 40} width={200} height={80}>
          <rect x={x - 20} y={y - 40} width={200} height={80} fill="#fff" />
          {SCRUBS.map((d) => (
            <path
              key={d}
              data-scrub
              d={d}
              transform={`translate(${x - 4} ${y - 26})`}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1}
              fill="none"
              stroke="#000"
              strokeOpacity={0.85}
              strokeWidth={9}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </mask>
      </defs>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path data-shaft d={geometry.shaft} pathLength={1} strokeDasharray="1 1" />
        <path data-head d={geometry.head} pathLength={1} strokeDasharray="1 1" />
      </g>
      <g mask={`url(#${id})`}>
        <text
          data-note
          x={x}
          y={y}
          fill="currentColor"
          className={cn(handFont, 'text-[17px]')}
          transform={`rotate(-3 ${x} ${y})`}
        >
          {label}
        </text>
        {asleep && (
          <path
            data-z
            d={`M${x + 104} ${y - 15} L${x + 110} ${y - 15.6} L${x + 104.5} ${y - 9.5} L${x + 111} ${y - 10}`}
            pathLength={1}
            strokeDasharray="1 1"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
      {/* The note itself is a button: clicking it rubs it out for the session. */}
      <foreignObject
        x={x - 6}
        y={y - 20}
        width={asleep ? 128 : 76}
        height={28}
        className="pointer-events-auto"
      >
        <button
          type="button"
          aria-label="Rub out the note"
          className="size-full cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-focus-ring"
          onClick={() => setErasing(true)}
        />
      </foreignObject>
    </svg>
  )
}

// =============================================================================================
// Three-marker highlight

const [markersLead, markersRest] = around(aboutCopy.intro, 'design, engineering, and product')

const markerTones = {
  design: tw(
    'mix-blend-multiply [--ink-marker:oklch(0.93_0.09_95)] dark:mix-blend-normal dark:[--ink-marker:oklch(0.4_0.075_95)]',
  ),
  engineering: tw(
    'mix-blend-multiply [--ink-marker:oklch(0.92_0.06_165)] dark:mix-blend-normal dark:[--ink-marker:oklch(0.4_0.075_165)]',
  ),
  product: tw(
    'mix-blend-multiply [--ink-marker:oklch(0.9_0.06_300)] dark:mix-blend-normal dark:[--ink-marker:oklch(0.4_0.075_300)]',
  ),
}
const markedWords = ['design', 'engineering', 'product'] as const

function ThreeMarkers() {
  const design = useRef<HTMLSpanElement>(null)
  const engineering = useRef<HTMLSpanElement>(null)
  const product = useRef<HTMLSpanElement>(null)
  const refs = { design, engineering, product }
  const [takes, setTakes] = useState({ design: 0, engineering: 0, product: 0 })
  const canHover = useCanHover()

  const markers: MarkerSpec[] = markedWords.map((word, index) => ({
    target: refs[word],
    tone: markerTones[word],
    seed: 3 + index * 17,
    take: takes[word],
    mode: 'reswipe',
    delay: LAND_AT + index * (360 + 140),
    duration: 360,
  }))

  const word = (name: (typeof markedWords)[number]) => (
    <span
      ref={refs[name]}
      className="text-neutral-900 dark:text-neutral-50"
      onPointerEnter={() => {
        if (canHover) setTakes((all) => ({ ...all, [name]: all[name] + 1 }))
      }}
    >
      {name}
      <BaselineProbe />
    </span>
  )

  return (
    <div className="relative isolate">
      <Lead>
        {markersLead}
        {word('design')}, {word('engineering')}, and {word('product')}
        {markersRest}
      </Lead>
      <MarkerLayer markers={markers} height={0.62} lift={0.1} />
    </div>
  )
}

// =============================================================================================
// Sunlit highlighter

const sunTone = tw(
  'mix-blend-multiply [--ink-marker:oklch(0.92_0.13_95/0.55)] dark:mix-blend-normal dark:[--ink-marker:oklch(0.88_0.17_125/0.32)]',
)

function SunlitHighlighter() {
  const [where, setWhere] = useSessionValue('sunlit-where', 'lead')
  const marked = useRef<HTMLButtonElement>(null)
  const [take, setTake] = useState(0)
  const [seed, setSeed] = useState(7)
  const phrase = where === 'lead' ? 'a design engineer' : 'a lasting impression'
  const [before, after] = around(where === 'lead' ? aboutCopy.intro : aboutCopy.taste, phrase)

  const restroke = () => {
    play('select', { emphasis: 'subtle' })
    setSeed((last) => last + 13)
    setTake((n) => n + 1)
  }
  const markers: MarkerSpec[] = [
    {
      target: marked,
      tone: sunTone,
      seed,
      take,
      mode: 'restroke',
      delay: LAND_AT,
      duration: 520,
      easing: 'cubic-bezier(0.2, 0.6, 0.35, 1)',
    },
  ]
  const Paragraph = where === 'lead' ? Lead : Para
  return (
    <div>
      <div key={where} className="relative isolate">
        <Paragraph>
          {before}
          <button
            ref={marked}
            type="button"
            onClick={restroke}
            className={cn(
              'cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
              where === 'taste' && 'text-neutral-800 dark:text-neutral-200',
            )}
          >
            <BaselineProbe />
            {phrase}
          </button>
          {after}
        </Paragraph>
        <MarkerLayer markers={markers} height={ALLO_X * 0.62 + 0.08} lift={0.1} />
      </div>
      <ChoiceChips
        label="Marks"
        options={['lead', 'taste']}
        value={where === 'taste' ? 'taste' : 'lead'}
        onChange={setWhere}
      />
    </div>
  )
}

// =============================================================================================
// Boiling squiggle under "messy"

const [messyBefore, messyAfter] = around(aboutCopy.intro, 'fast-paced, messy')

function SquiggleMessy() {
  const [frame, setFrame] = useState(0)
  const [lines, setLines] = useState(0)
  const boiling = useRef(false)
  const canHover = useCanHover()
  const reduce = useReducedMotion()
  const fast = useRef<HTMLSpanElement>(null)

  const boil = () => {
    if (!canHover || reduce || boiling.current) return
    boiling.current = true
    // Three choppy frames a beat, as a traditional line boil, then it settles on a new line.
    let tick = 0
    const timer = setInterval(() => {
      tick += 1
      setFrame((n) => n + 1)
      if (tick >= 5) {
        clearInterval(timer)
        boiling.current = false
      }
    }, 125)
  }

  const zip = () => {
    if (!canHover || reduce) return
    setLines((n) => n + 1)
    const word = fast.current
    if (!word) return
    void animate(word, { x: [0, 1, 0] }, { ...toMotion(swiftui.interactive), duration: 0.3 })
  }

  return (
    <Lead>
      {messyBefore}
      <span ref={fast} className="relative inline-block" onPointerEnter={zip}>
        fast-paced
        <BaselineProbe />
        <SpeedLines take={lines} />
      </span>
      ,{' '}
      <span onPointerEnter={boil} className="inline-block">
        <InkWord
          svgClassName={signatureInk}
          marks={(box) => (
            <SquiggleMark key={frame === 0 ? 'enter' : 'boil'} box={box} frame={frame} />
          )}
        >
          messy
        </InkWord>
      </span>
      {messyAfter}
    </Lead>
  )
}

function SquiggleMark({ box, frame }: { box: Box; frame: number }) {
  const d = squiggle(box.width, {
    seed: 101 + frame * 7,
    waves: 5,
    amplitude: 1.3,
    jitterY: 1.2,
    y: box.baseline + box.fontSize * 0.18,
  })
  return frame === 0 ? (
    <PenPath d={d} delay={LAND_AT} duration={300} easing={writeEase} strokeWidth={1.25} />
  ) : (
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

function SpeedLines({ take }: { take: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const pace = take === 0 ? 90 : 60
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || reducedMotion()) return
    const start = take === 0 ? LAND_AT + 120 : 0
    const animations = [...svg.querySelectorAll('path')].map((path, index) =>
      drawStroke(path, {
        delay: start + index * (pace * 0.45 + 40),
        duration: pace,
        easing: 'ease-out',
      }),
    )
    return () => cancelAll(animations)
  }, [take, pace])
  // Three dashes, 4, 6 and 3 px, in the gap before the 'f', drawn right to left.
  const random = mulberry32(9)
  const dashes = [4, 6, 3]
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      width={12}
      height={12}
      viewBox="-12 -6 12 12"
      className={cn(
        'pointer-events-none absolute top-[0.42em] right-[calc(100%+0.05em)] overflow-visible',
        signatureInk,
      )}
    >
      {dashes.map((length, index) => {
        const y = (index - 1) * 3 + jitter(random) * 0.3
        const right = -1 - index * 0.6
        return (
          <path
            key={length}
            d={`M${right} ${y} L${right - length} ${y + 0.2}`}
            pathLength={1}
            strokeDasharray="1 1"
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeLinecap="round"
          />
        )
      })}
    </svg>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-strike-rewrite',
    name: 'Software, struck: design engineer',
    lens: 'Hand-drawn',
    note: 'The lead ends on an edit: “software” struck, “design” put in. Three styles: pen (hover or tap to watch it rewrite), typed (hover for the revision, click to undo), rolled (click to roll back and forth).',
    needs: 'Imo’s OK on rewriting the lead’s last words as an edit.',
    credits: 'Caveat (OFL), Compagnon by Velvetyne (OFL), Scritto.',
    Demo: StrikeRewrite,
  },
  {
    id: 'ink-circled-wow',
    name: 'Circled “wow.”',
    lens: 'Hand-drawn',
    note: 'A pen circles “wow.” twice round, the way a hand does. Click it to circle it again with a little spark; click three times quickly for an extra, messier loop.',
    Demo: CircledWow,
  },
  {
    id: 'ink-thats-me-arrow',
    name: '“that’s me” arrow to the avatar',
    lens: 'Hand-drawn',
    note: 'A note and arrow point from “Imo” up to the avatar, in the wand hint’s hand. Hover “Imo” or the photo to embolden the name; click the note to rub it out; “preview asleep” shows the Sleep Focus wording.',
    credits: 'Caveat (OFL).',
    Demo: ThatsMeArrow,
  },
  {
    id: 'ink-three-markers',
    name: 'Three-marker highlight: design, engineering, product',
    lens: 'Hand-drawn',
    note: 'Three pastel highlighter swipes, one per love, dragged in reading order. Hover a word to lift its marker and swipe it again.',
    Demo: ThreeMarkers,
  },
  {
    id: 'ink-sunlit-highlighter',
    name: 'Sunlit highlighter',
    lens: 'Colour & material',
    note: 'A marker the colour of the Sunlit beam (blacklight lime at night) under “a design engineer”. Click it for a fresh stroke, never the same twice; the chips move it to “a lasting impression”.',
    Demo: SunlitHighlighter,
  },
  {
    id: 'ink-squiggle-messy',
    name: 'Boiling squiggle under “messy”',
    lens: 'Hand-drawn',
    note: 'A grey wavy line under “messy” and three speed lines off “fast-paced”, noticed on a second look. Hover “messy” to make the line boil like hand-drawn animation; hover “fast-paced” to zip it.',
    Demo: SquiggleMessy,
  },
]
