import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { cssSpring } from '#/lib/flight-springs'
import { surfaceClasses } from '#/lib/surface-classes'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import {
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
  roughBox,
  signatureInk,
  smoothPath,
  useBox,
  useCanHover,
  useHand,
  useOnScreen,
  useSessionValue,
  wipeOut,
  wobbleLine,
  writeEase,
  writeIn,
} from '../ink/pen'
import type { Point } from '../ink/pen'
import { Lead, Para, aboutCopy, companyLogos } from '../kit'
import type { InlineConcept } from '../kit'

const cancelAll = (animations: (Animation | null | undefined)[]) => {
  for (const animation of animations) animation?.cancel()
}

/** A word's box and baseline in `root`'s pixels, from the baseline probe inside it. */
function wordGeometry(root: Element, word: Element) {
  const origin = root.getBoundingClientRect()
  const rect = word.getBoundingClientRect()
  const probe = word.querySelector('[data-ink-baseline]')
  const baseline = probe ? probe.getBoundingClientRect().top : rect.bottom - rect.height * 0.25
  return {
    left: rect.left - origin.left,
    right: rect.right - origin.left,
    top: rect.top - origin.top,
    baseline: baseline - origin.top,
    size: Number.parseFloat(getComputedStyle(word).fontSize) || 16,
  }
}
type WordGeometry = ReturnType<typeof wordGeometry>

/** Measures `words` in `root` as it lays out, resizes and its fonts load. */
function useWords(root: RefObject<HTMLElement | null>, words: RefObject<HTMLElement | null>[]) {
  const [geometry, setGeometry] = useState<WordGeometry[] | null>(null)
  const list = useRef(words)
  useLayoutEffect(() => {
    const container = root.current
    if (!container) return
    const measure = () => {
      const elements = list.current.map((ref) => ref.current)
      if (elements.some((element) => !element)) return
      // SAFETY: every element was checked above.
      setGeometry(elements.map((element) => wordGeometry(container, element as HTMLElement)))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [root])
  return geometry
}

/** How much room the lab card leaves right of the column, so margin notes can sit in it. */
function useGutter(ref: RefObject<HTMLElement | null>) {
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const card = element.closest('article') ?? document.body
    const measure = () => {
      const style = getComputedStyle(card)
      const inner =
        card.getBoundingClientRect().right - Number.parseFloat(style.paddingRight || '0')
      setRoom(Math.max(0, inner - element.getBoundingClientRect().right))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(card)
    return () => observer.disconnect()
  }, [ref])
  return room
}

// =============================================================================================
// Before, during, after: a pen timeline

const [workHead, workTail] = around(aboutCopy.work, 'DocDraft')
const [afterDocDraft] = around(workTail, 'Meeting.ai')
const [meetingTail] = around(workTail.slice(workTail.indexOf('Meeting.ai') + 10), 'before, during')
const recordRed = 'oklch(0.62 0.17 25)'

function TimelineBracket() {
  const root = useRef<HTMLDivElement>(null)
  const before = useRef<HTMLSpanElement>(null)
  const during = useRef<HTMLSpanElement>(null)
  const after = useRef<HTMLSpanElement>(null)
  const words = useWords(root, [before, during, after])
  const [take, setTake] = useState(0)
  const busy = useRef(false)
  const canHover = useCanHover()
  const onScreen = useOnScreen(root)

  const redraw = () => {
    if (!canHover || busy.current || reducedMotion()) return
    busy.current = true
    setTake((n) => n + 1)
    setTimeout(() => {
      busy.current = false
    }, 520)
  }
  const hover = { onPointerEnter: redraw }

  return (
    <div ref={root} className="relative">
      <Para>
        {workHead}
        <LinkButton href="https://docdraft.ai" logoSrc={companyLogos.docdraft}>
          DocDraft
        </LinkButton>
        {afterDocDraft}
        <span {...hover}>
          <LinkButton href="https://meeting.ai" logoSrc={companyLogos.meetingAi}>
            Meeting.ai
          </LinkButton>
        </span>
        {meetingTail}
        <span ref={before} {...hover}>
          before
          <BaselineProbe />
        </span>
        ,{' '}
        <span ref={during} {...hover}>
          during
          <BaselineProbe />
        </span>
        , and{' '}
        <span ref={after} {...hover}>
          after
          <BaselineProbe />
        </span>{' '}
        meetings.
      </Para>
      {words && <Timeline key={take} words={words} take={take} breathing={onScreen} />}
    </div>
  )
}

function Timeline({
  words,
  take,
  breathing,
}: {
  words: WordGeometry[]
  take: number
  breathing: boolean
}) {
  const ref = useRef<SVGSVGElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  const [first, middle, last] = words
  const oneLine = words.every((word) => Math.abs(word.baseline - first.baseline) < 2)
  // Under the descenders, so the line never runs through a g.
  const drop = first.size * 0.36
  const y = first.baseline + drop
  const dotX = (middle.left + middle.right) / 2 - middle.size * 0.2
  const dotY = middle.baseline + drop
  const checkX = last.right - 3
  const checkY = last.baseline + drop
  // One line when the words share one, else a stroke under each.
  const segments = oneLine
    ? [
        wobbleLine([first.left, y], [dotX, y + 0.4], { seed: 3, wobble: 0.5 }),
        wobbleLine([dotX, y + 0.4], [last.left + 2, y - 0.2], { seed: 4, wobble: 0.5 }),
        wobbleLine([last.left + 2, y - 0.2], [checkX - 4.4, y], { seed: 5, wobble: 0.5 }),
      ]
    : words.map((word, index) => {
        const wy = word.baseline + drop
        return wobbleLine([word.left, wy], [index === 2 ? checkX - 4.4 : word.right, wy], {
          seed: 3 + index,
          wobble: 0.5,
        })
      })
  // The start of the line: a short down-tick, as on a ruler.
  const tickX = first.left + 0.5
  const tickY = first.baseline + drop
  const tick = `M${tickX} ${tickY - 2.5} L${tickX + 0.4} ${tickY + 2.5}`
  const circle = `M${checkX + 3.6} ${checkY - 1} C${checkX + 4.2} ${checkY + 3} ${checkX - 3.8} ${checkY + 4} ${checkX - 3.7} ${checkY - 0.3} C${checkX - 3.6} ${checkY - 4.4} ${checkX + 3.2} ${checkY - 4.6} ${checkX + 4} ${checkY - 0.2}`
  const check = `M${checkX - 1.8} ${checkY + 0.1} L${checkX - 0.4} ${checkY + 1.7} L${checkX + 2.6} ${checkY - 2.4}`

  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || reducedMotion()) return
    const animations: Animation[] = []
    const start = take === 0 ? LAND_AT : 0
    const each = take === 0 ? 200 : 150
    const segmentPaths = [...svg.querySelectorAll('[data-segment]')]
    for (const [index, path] of segmentPaths.entries())
      animations.push(
        drawStroke(path, { delay: start + index * each, duration: each, easing: 'linear' }),
      )
    const [tickPath, circlePath, checkPath] = ['tick', 'circle', 'check'].map((name) =>
      svg.querySelector(`[data-${name}]`),
    )
    if (tickPath) animations.push(drawStroke(tickPath, { delay: start - 90, duration: 90 }))
    if (circlePath)
      animations.push(drawStroke(circlePath, { delay: start + each * 3, duration: 180 }))
    if (checkPath)
      animations.push(drawStroke(checkPath, { delay: start + each * 3 + 200, duration: 140 }))
    const light = svg.querySelector('[data-light]')
    if (light && take === 0)
      animations.push(
        light.animate(
          [
            { scale: 0.6, opacity: 0 },
            { scale: 1.15, opacity: 1, offset: 0.45 },
            { scale: 0.96, offset: 0.75 },
            { scale: 1, opacity: 1 },
          ],
          { delay: start + each * 1.4, duration: 520, easing: 'ease-out', fill: 'backwards' },
        ),
      )
    // A redraw sends a dot along the line, scrubbing the timeline from before to after.
    const marker = dot.current
    const track = svg.querySelector<SVGPathElement>('[data-track]')
    let frame = 0
    if (take > 0 && marker && track) {
      const length = track.getTotalLength()
      const began = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - began) / 450)
        const point = track.getPointAtLength(length * t)
        marker.setAttribute('cx', String(point.x))
        marker.setAttribute('cy', String(point.y))
        marker.style.opacity = String(t < 0.9 ? 1 : (1 - t) * 10)
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    return () => {
      cancelAnimationFrame(frame)
      cancelAll(animations)
    }
  }, [take])

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 size-full overflow-visible',
        signatureInk,
      )}
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {segments.map((d) => (
          <path key={d} data-segment d={d} pathLength={1} strokeDasharray="1 1" />
        ))}
        <path data-tick d={tick} pathLength={1} strokeDasharray="1 1" />
        <path data-circle d={circle} pathLength={1} strokeDasharray="1 1" strokeWidth={1.1} />
        <path data-check d={check} pathLength={1} strokeDasharray="1 1" strokeWidth={1.2} />
      </g>
      {oneLine && (
        <path
          data-track
          d={`M${first.left} ${y} L${checkX - 4.4} ${y}`}
          fill="none"
          stroke="none"
        />
      )}
      {/* The recording light: a red dot with a thin ring that breathes. */}
      <g data-light style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
        <circle
          cx={dotX}
          cy={dotY}
          r={4.2}
          fill="none"
          stroke={recordRed}
          strokeWidth={0.9}
          className="ink-breathe"
          style={{ animationPlayState: breathing ? 'running' : 'paused' }}
        />
        <circle cx={dotX} cy={dotY} r={2} fill={recordRed} />
      </g>
      {take > 0 && <circle ref={dot} r={1.8} cx={first.left} cy={y} className="fill-current" />}
    </svg>
  )
}

// =============================================================================================
// Asterisk with a margin footnote

const [academyHead, academyTail] = around(aboutCopy.academy, 'Apple Developer Academy')
const [academyBody] = around(academyTail, 'love.')
const FOOTNOTE = '*don’t quote me on that'

function AsteriskFootnote() {
  useHand()
  const root = useRef<HTMLDivElement>(null)
  const star = useRef<HTMLButtonElement>(null)
  const note = useRef<HTMLSpanElement>(null)
  const noteId = useId()
  const room = useGutter(root)
  const inGutter = room > 200
  const [written, setWritten] = useSessionValue('footnote-written', '')
  const [pointing, setPointing] = useState(false)
  const [leader, setLeader] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const [noteTop, setNoteTop] = useState(0)

  // The leader runs from the asterisk to the note's first letter, wherever the note sits.
  useLayoutEffect(() => {
    const [container, button, text] = [root.current, star.current, note.current]
    if (!container || !button || !text) return
    const measure = () => {
      const origin = container.getBoundingClientRect()
      const from = button.getBoundingClientRect()
      const to = text.getBoundingClientRect()
      const x0 = from.right - origin.left + 2
      const y0 = from.top - origin.top + from.height / 2
      const x1 = to.left - origin.left - 4
      const y1 = to.top - origin.top + to.height * 0.55
      setNoteTop(from.top - origin.top)
      setLeader(
        inGutter
          ? `M${x0} ${y0} C${x0 + (x1 - x0) * 0.4} ${y0 - 10} ${x1 - (x1 - x0) * 0.3} ${y1 + 2} ${x1} ${y1}`
          : `M${x0 - 6} ${y0 + 6} C${x0 - 4} ${y1 - 6} ${x1 - 10} ${y1} ${x1} ${y1}`,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [inGutter])

  // The note writes itself the first time it's asked for, and stays written for the session.
  useLayoutEffect(() => {
    const text = note.current
    if (!text || !writing) return
    const animation = reducedMotion()
      ? text.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'backwards' })
      : writeIn(text, { duration: 500 })
    return () => animation.cancel()
  }, [writing])

  const show = () => {
    setPointing(true)
    if (!written) {
      setWritten('1')
      setWriting(true)
    }
  }
  const hide = () => setPointing(false)

  return (
    <div ref={root} className="relative">
      <Para>
        {academyHead}
        <LinkButton
          href="https://developer.apple.com/academies/"
          logoSrc={companyLogos.apple}
          invertLogo
        >
          Apple Developer Academy
        </LinkButton>
        {academyBody}love.
        <button
          ref={star}
          type="button"
          aria-label="Footnote"
          aria-describedby={noteId}
          onPointerEnter={show}
          onPointerLeave={hide}
          onFocus={show}
          onBlur={hide}
          onClick={show}
          className="relative -my-2 ml-px inline-block size-3 cursor-help rounded-full align-[0.45em] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
        >
          <Asterisk />
        </button>
      </Para>
      <span
        id={noteId}
        ref={note}
        className={cn(
          'pointer-events-none block text-[15px] leading-tight whitespace-nowrap text-neutral-400 dark:text-neutral-500',
          handFont,
          inGutter ? 'absolute left-[calc(100%+1.25rem)]' : 'mt-2 ml-6 w-fit',
          !written && 'invisible',
        )}
        style={{
          rotate: '-2deg',
          top: inGutter ? noteTop - 6 : undefined,
        }}
      >
        {FOOTNOTE}
      </span>
      {leader && <Leader d={leader} shown={pointing} />}
      <ChipRow>{written && <Chip onClick={() => setWritten(null)}>Reset note</Chip>}</ChipRow>
    </div>
  )
}

/** Three crossing strokes, drawn after the paragraph lands. */
function Asterisk() {
  const arms = [0, 60, 120].map((angle) => {
    const radians = (angle * Math.PI) / 180 - Math.PI / 2
    const x = Math.cos(radians) * 3
    const y = Math.sin(radians) * 3
    return `M${6 - x} ${6 - y} L${6 + x} ${6 + y}`
  })
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className={cn('absolute inset-0 size-3 overflow-visible', signatureInk)}
    >
      {arms.map((d, index) => (
        <PenPath
          key={d}
          d={d}
          delay={LAND_AT + index * 60}
          duration={60}
          easing="linear"
          strokeWidth={1.3}
        />
      ))}
    </svg>
  )
}

/** A dashed leader, drawn on through a mask so the dashes stay put while it grows. */
function Leader({ d, shown }: { d: string; shown: boolean }) {
  const mask = `ink-leader-${useId().replaceAll(':', '')}`
  const reveal = useRef<SVGPathElement>(null)
  const drawn = useRef(false)
  useLayoutEffect(() => {
    const path = reveal.current
    if (!path) return
    if (!shown && !drawn.current) return
    drawn.current = shown
    if (reducedMotion()) {
      path.style.strokeDashoffset = shown ? '0' : '1'
      return
    }
    const animation = shown
      ? path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration: 300,
          easing: writeEase,
          fill: 'forwards',
        })
      : path.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1.01 }], {
          duration: 220,
          easing: 'linear',
          fill: 'forwards',
        })
    return () => animation.cancel()
  }, [shown])
  return (
    <svg
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 size-full overflow-visible',
        signatureInk,
      )}
    >
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">
          <path
            ref={reveal}
            d={d}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1}
            fill="none"
            stroke="#fff"
            strokeWidth={4}
          />
        </mask>
      </defs>
      <path
        d={d}
        mask={`url(#${mask})`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1}
        strokeDasharray="2 3"
        strokeLinecap="round"
      />
    </svg>
  )
}

// =============================================================================================
// Jakarta, sketched in the margin

const [jakartaHead, jakartaTail] = around(aboutCopy.intro, 'Jakarta')
const JAKARTA_OUTLINE =
  'M26.3 36.4L33.3 54.6L40.5 70.7L51.5 70.8L56.3 73.8L56.5 75.9L57.3 77.3L55.8 79.4L53.2 79.8L53.4 80.7L53.9 80.8L53.1 81.2L53.3 85.3L55.9 86.2L55.2 86.6L55.9 86.9L55.5 89.1L57.4 89.4L57.6 90.9L58.0 91.1L57.9 91.8L58.2 91.8L57.9 92.7L58.6 93.0L58.5 93.6L59.1 93.9L59.7 95.7L62.0 95.6L61.3 97.7L60.8 98.1L60.9 99.3L64.0 98.6L64.2 97.1L65.4 97.7L65.4 98.5L65.9 98.8L66.5 98.4L66.5 99.0L67.5 99.4L67.3 99.8L67.8 99.5L68.8 100.0L69.1 99.0L69.8 99.2L70.2 95.6L70.1 94.6L69.3 94.2L68.9 91.8L70.1 91.1L71.8 91.1L72.1 88.9L73.7 87.3L73.7 79.8L64.7 0.0L31.0 15.3L26.3 36.4Z'
const terracotta = 'oklch(0.6 0.12 40)'
const jakartaTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jakarta',
  hour: 'numeric',
  minute: '2-digit',
})
const jakartaNow = () => jakartaTime.format(new Date()).toLowerCase().replace(' ', ' ')

/** Jakarta's time, re-read as each minute turns. */
function useJakartaTime(active: boolean) {
  const [time, setTime] = useState(jakartaNow)
  useEffect(() => {
    if (!active) return
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      setTime(jakartaNow())
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20)
    }
    tick()
    return () => clearTimeout(timer)
  }, [active])
  return time
}

function JakartaSketch() {
  useHand()
  const word = useRef<HTMLButtonElement>(null)
  const box = useBox(word)
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const canHover = useCanHover()
  const time = useJakartaTime(open)

  const show = () => {
    setClosing(false)
    setOpen(true)
  }
  const hide = () => {
    if (open) setClosing(true)
  }

  return (
    <div className="pt-16">
      <Lead>
        {jakartaHead}
        <button
          ref={word}
          type="button"
          aria-label={`Jakarta, where it’s ${time} now`}
          // The server's minute can differ from the visitor's.
          suppressHydrationWarning
          aria-expanded={open && !closing}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') show()
          }}
          onPointerLeave={(event) => {
            if (canHover && event.pointerType === 'mouse') hide()
          }}
          onFocus={show}
          onBlur={hide}
          onClick={(event) => {
            if (canHover && event.detail > 0) return
            play('select', { emphasis: 'subtle' })
            if (open && !closing) hide()
            else show()
          }}
          className="relative inline-block cursor-default rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          Jakarta
          <BaselineProbe />
          {box && <Dots width={box.width} y={box.baseline + 4} />}
          {box && open && (
            <Sketch
              key="sketch"
              closing={closing}
              time={time}
              onClosed={() => {
                setOpen(false)
                setClosing(false)
              }}
              x={box.width}
              y={box.baseline - box.fontSize * 0.7}
            />
          )}
        </button>
        {jakartaTail}
      </Lead>
    </div>
  )
}

function Dots({ width, y }: { width: number; y: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const count = Math.floor(width / 4)
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg) return
    const still = reducedMotion()
    const animations = [...svg.children].map((dot, index) =>
      dot.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: still ? 0 : LAND_AT + index * 12,
        duration: still ? 0 : 90,
        fill: 'backwards',
      }),
    )
    return () => cancelAll(animations)
  }, [count])
  const start = (width - (count - 1) * 4) / 2
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className={cn('pointer-events-none absolute top-0 left-0 overflow-visible', signatureInk)}
      width={width}
      height={1}
    >
      {Array.from({ length: count }, (_, index) => (
        <circle key={index} cx={start + index * 4} cy={y} r={0.8} className="fill-current" />
      ))}
    </svg>
  )
}

function Sketch({
  closing,
  time,
  onClosed,
  x,
  y,
}: {
  closing: boolean
  time: string
  onClosed: () => void
  x: number
  y: number
}) {
  const ref = useRef<SVGSVGElement>(null)
  const closed = useRef(onClosed)
  useLayoutEffect(() => {
    closed.current = onClosed
  })
  // The sketch sits up and to the right of the word: a leader, the outline, an ×, the time.
  // Everything sits above the word's line, so the sketch never covers the text.
  const size = 56
  const left = x - 6
  const labelY = y - 8
  const top = labelY - 16 - size
  const scale = size / 100
  const cross: Point = [left + 50 * scale, top + 52 * scale]
  const leader = `M${x + 1} ${y - 2} C${x + 6} ${y - 8} ${x - 2} ${top + size - 2} ${left + 24} ${top + size - 4}`

  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg) return
    const still = reducedMotion()
    if (closing) {
      for (const animation of svg.getAnimations({ subtree: true })) animation.finish()
      const animations = still
        ? [svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' })]
        : [
            ...[...svg.querySelectorAll('[data-pen]')].map((path) =>
              eraseStroke(path, { duration: 400 }),
            ),
            ...[...svg.querySelectorAll('[data-time]')].map((text) =>
              wipeOut(text, { duration: 400 }),
            ),
          ]
      let cancelled = false
      void Promise.all(animations.map((animation) => animation.finished)).then(
        () => {
          if (!cancelled) closed.current()
        },
        () => {},
      )
      return () => {
        cancelled = true
        cancelAll(animations)
      }
    }
    if (still) {
      const fade = svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
      return () => fade.cancel()
    }
    const get = (name: string) => [...svg.querySelectorAll(`[data-${name}]`)]
    const animations = [
      ...get('leader').map((path) => drawStroke(path, { duration: 200 })),
      ...get('outline').map((path) =>
        drawStroke(path, { delay: 200, duration: 700, easing: writeEase }),
      ),
      ...get('cross').map((path, index) =>
        drawStroke(path, { delay: 930 + index * 90, duration: 80, easing: 'linear' }),
      ),
      ...get('time').map((text) => writeIn(text, { delay: 1080, duration: 350 })),
    ]
    return () => cancelAll(animations)
  }, [closing])

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className={cn('pointer-events-none absolute top-0 left-0 overflow-visible', signatureInk)}
      width={1}
      height={1}
    >
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path
          data-pen
          data-leader
          d={leader}
          pathLength={1}
          strokeDasharray="1 1"
          strokeWidth={1.1}
        />
        <path
          data-pen
          data-outline
          d={JAKARTA_OUTLINE}
          transform={`translate(${left} ${top}) scale(${scale})`}
          pathLength={1}
          strokeDasharray="1 1"
          strokeWidth={1.25 / scale}
        />
        <g stroke={terracotta} strokeWidth={1.4}>
          <path
            data-pen
            data-cross
            d={`M${cross[0] - 2.6} ${cross[1] - 2.6} L${cross[0] + 2.6} ${cross[1] + 2.4}`}
            pathLength={1}
            strokeDasharray="1 1"
          />
          <path
            data-pen
            data-cross
            d={`M${cross[0] + 2.5} ${cross[1] - 2.7} L${cross[0] - 2.5} ${cross[1] + 2.6}`}
            pathLength={1}
            strokeDasharray="1 1"
          />
        </g>
      </g>
      <TimeLabel time={time} x={left + size * 0.5 + 34} y={labelY} />
    </svg>
  )
}

/** The time in the sketch's hand; a new minute rubs the old digits out and writes the new. */
function TimeLabel({ time, x, y }: { time: string; x: number; y: number }) {
  const [shown, setShown] = useState(time)
  const ref = useRef<SVGTextElement>(null)
  useEffect(() => {
    const text = ref.current
    if (time === shown || !text) return
    if (reducedMotion()) {
      queueMicrotask(() => setShown(time))
      return
    }
    const out = wipeOut(text, { duration: 250 })
    void out.finished.then(
      () => setShown(time),
      () => {},
    )
    return () => out.cancel()
  }, [time, shown])
  useLayoutEffect(() => {
    const text = ref.current
    if (!text || reducedMotion()) return
    const animation = writeIn(text, { duration: 350 })
    return () => animation.cancel()
  }, [shown])
  return (
    <text
      ref={ref}
      data-time
      x={x}
      y={y}
      textAnchor="start"
      fill="currentColor"
      className={cn(handFont, 'text-[15px]', hintInk)}
    >
      {shown} here
    </text>
  )
}

// =============================================================================================
// Underline "how" as many times as you like

const [howHead, howTail] = around(aboutCopy.taste, 'how')
const howWeight = cssSpring(swiftui.snappy)
const MAX_LINES = 5

/** The nth underline under a word `width` wide: shorter, lower and messier each time. */
function underline(index: number, width: number, baseline: number) {
  const random = mulberry32(17 + index * 31)
  const y = baseline + 3.2 + index * 2.6
  if (index === 0)
    return wobbleLine([-1, y + 0.6], [width + 1.5, y - 0.8], { seed: 3, wobble: 0.3 })
  const share = Math.max(0.45, 0.72 - (index - 1) * 0.08)
  const start = width * (0.06 + random() * 0.12)
  const tilt = (index === 1 ? -2 : jitter(random) * 4) * (Math.PI / 180)
  const length = width * share
  return wobbleLine(
    [start, y + 0.3],
    [start + length * Math.cos(tilt), y + 0.3 + length * Math.sin(tilt)],
    { seed: 40 + index, wobble: 0.3 + index * 0.25, segments: 3 },
  )
}

function HowUnderlines() {
  const word = useRef<HTMLSpanElement>(null)
  const box = useBox(word)
  const [lines, setLines] = useState(2)
  const [round, setRound] = useState(0)
  const [scrubbing, setScrubbing] = useState(false)
  const canHover = useCanHover()

  const add = (tapped: boolean) => {
    if (scrubbing) return
    if (tapped) play('select', { emphasis: 'subtle' })
    if (lines < MAX_LINES) setLines(lines + 1)
    else setScrubbing(true)
  }
  const weight = scrubbing ? 400 : 400 + lines * 40

  return (
    <Para>
      {howHead}
      <button
        type="button"
        aria-label="how"
        onPointerEnter={(event) => {
          if (canHover && event.pointerType === 'mouse') add(false)
        }}
        onClick={(event) => {
          if (canHover && event.detail > 0) return
          add(true)
        }}
        className="inline-block cursor-default rounded-sm align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <em
          ref={word}
          aria-hidden="true"
          className="relative inline-block text-neutral-800 dark:text-neutral-200"
          style={{
            fontVariationSettings: `'wght' ${weight}`,
            transition: `font-variation-settings ${howWeight.duration}s ${howWeight.easing}`,
          }}
        >
          how
          <BaselineProbe />
          {box && (
            <UnderlineStack
              key={round}
              count={lines}
              width={box.width}
              baseline={box.baseline}
              entrance={round === 0}
              scrubbing={scrubbing}
              onScrubbed={() => {
                setScrubbing(false)
                setLines(2)
                setRound((n) => n + 1)
              }}
            />
          )}
        </em>
      </button>
      {howTail}
    </Para>
  )
}

function UnderlineStack({
  count,
  width,
  baseline,
  entrance,
  scrubbing,
  onScrubbed,
}: {
  count: number
  width: number
  baseline: number
  entrance: boolean
  scrubbing: boolean
  onScrubbed: () => void
}) {
  const mask = `ink-how-${useId().replaceAll(':', '')}`
  const ref = useRef<SVGSVGElement>(null)
  const done = useRef(onScrubbed)
  useLayoutEffect(() => {
    done.current = onScrubbed
  })
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg || !scrubbing) return
    const animations = reducedMotion()
      ? [svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' })]
      : [
          ...[...svg.querySelectorAll('[data-scrub]')].map((scrub, index) =>
            scrub.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
              delay: index * 150,
              duration: 250,
              easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
              fill: 'forwards',
            }),
          ),
          svg.animate([{ opacity: 1 }, { opacity: 0 }], {
            delay: 320,
            duration: 80,
            fill: 'forwards',
          }),
        ]
    let cancelled = false
    void Promise.all(animations.map((animation) => animation.finished)).then(
      () => {
        if (!cancelled) done.current()
      },
      () => {},
    )
    return () => {
      cancelled = true
      cancelAll(animations)
    }
  }, [scrubbing])
  const top = baseline + 1
  const bottom = baseline + 18
  const scrubs = [
    `M-4 ${top} L${width + 4} ${top + 3} L-4 ${top + 7} L${width + 4} ${top + 10} L-4 ${top + 14} L${width + 4} ${bottom}`,
    `M${width + 4} ${bottom - 1} L-4 ${bottom - 4} L${width + 4} ${top + 9} L-4 ${top + 5} L${width + 4} ${top + 1}`,
  ]
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      width={width}
      height={1}
      className={cn('pointer-events-none absolute top-0 left-0 overflow-visible', signatureInk)}
    >
      <defs>
        <mask
          id={mask}
          maskUnits="userSpaceOnUse"
          x={-10}
          y={top - 6}
          width={width + 20}
          height={30}
        >
          <rect x={-10} y={top - 6} width={width + 20} height={30} fill="#fff" />
          {scrubs.map((d) => (
            <path
              key={d}
              data-scrub
              d={d}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1}
              fill="none"
              stroke="#000"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </mask>
      </defs>
      <g mask={`url(#${mask})`}>
        {Array.from({ length: count }, (_, index) => (
          <PenPath
            key={index}
            d={underline(index, width, baseline)}
            strokeWidth={1.3}
            // The first two flick in after the paragraph lands; later ones as they're asked for.
            delay={entrance && index < 2 ? LAND_AT + index * 240 : index < 2 ? index * 200 : 0}
            duration={index === 0 ? 180 : 140}
          />
        ))}
      </g>
    </svg>
  )
}

// =============================================================================================
// Toys found: things to poke

const toys = [
  { id: 'wand', label: 'wand', where: 'the blind’s rod, hanging top right' },
  { id: 'avatar', label: 'avatar', where: 'the photo at the top' },
  { id: 'photo', label: 'photo', where: 'the Gallery, further down' },
  { id: 'see-more', label: 'see more', where: 'the Gallery’s See more tile' },
  { id: 'doohickey', label: 'doohickey', where: 'the Doohickeys row' },
  { id: 'pile', label: 'pile', where: 'the postmarks at the very bottom' },
  { id: 'wow', label: 'wow', where: 'the “wow” at the end of this paragraph' },
] as const
type ToyId = (typeof toys)[number]['id']
const listToys: { id: ToyId; label: string }[] = [
  { id: 'wand', label: 'the wand' },
  { id: 'photo', label: 'a photo' },
  { id: 'doohickey', label: 'a doohickey' },
]

// The store each toy would mark itself found in; the lab simulates the finds.
const TOYS_KEY = 'inline-lab:toys'
const toyListeners = new Set<() => void>()
let toyCache: string | null = null
const readToys = () => {
  if (toyCache === null) toyCache = localStorage.getItem(TOYS_KEY) ?? ''
  return toyCache
}
const writeToys = (found: string[]) => {
  toyCache = found.join(',')
  localStorage.setItem(TOYS_KEY, toyCache)
  for (const listener of toyListeners) listener()
}
const subscribeToys = (listener: () => void) => {
  toyListeners.add(listener)
  return () => toyListeners.delete(listener)
}
function useToys() {
  const raw = useSyncExternalStore(subscribeToys, readToys, () => '')
  return raw ? raw.split(',') : []
}
/** What each feature would call when it's played with. */
function markFound(id: ToyId, counted: readonly string[]) {
  const found = readToys().split(',').filter(Boolean)
  if (found.includes(id)) return
  const next = [...found, id]
  writeToys(next)
  const left = counted.filter((each) => !next.includes(each))
  play(left.length === 0 ? 'success' : 'count')
}

const [toysHead, toysTail] = around(aboutCopy.taste, 'playing around with this site')
const toyForms = ['dots', 'list'] as const
type ToyForm = (typeof toyForms)[number]

function ToysFound() {
  useHand()
  const [form, setForm] = useSessionValue('toys-form', 'dots')
  const current: ToyForm = form === 'list' ? 'list' : 'dots'
  const found = useToys()
  const counted = current === 'list' ? listToys.map((toy) => toy.id) : toys.map((toy) => toy.id)
  return (
    <div>
      {current === 'dots' ? <ToyDots found={found} /> : <ToyList found={found} />}
      <ChoiceChips label="Form" options={toyForms} value={current} onChange={setForm} />
      <ChipRow label="Simulate">
        {toys.map((toy) => (
          <Chip
            key={toy.id}
            pressed={found.includes(toy.id)}
            onClick={() => markFound(toy.id, counted)}
          >
            {toy.label}
          </Chip>
        ))}
        <Chip onClick={() => writeToys([])}>Reset</Chip>
      </ChipRow>
    </div>
  )
}

function ToyDots({ found }: { found: string[] }) {
  const root = useRef<HTMLDivElement>(null)
  const phrase = useRef<HTMLSpanElement>(null)
  const [track, setTrack] = useState<{ points: Point[]; line: string; anchor: Point } | null>(null)
  const [hovered, setHovered] = useState(false)
  const canHover = useCanHover()
  const reduce = useReducedMotion()
  const count = found.filter((id) => toys.some((toy) => toy.id === id)).length
  const all = count === toys.length
  // Toys found before the demo mounted show found; only new finds pop.
  const [foundAtMount] = useState(found)

  // Seven dots spread along the phrase, across however many lines it takes.
  useLayoutEffect(() => {
    const [container, words] = [root.current, phrase.current]
    if (!container || !words) return
    const measure = () => {
      const origin = container.getBoundingClientRect()
      const probe = words.querySelector('[data-ink-baseline]')
      const rects = [...words.getClientRects()].filter((rect) => rect.width > 2)
      if (!rects.length) return
      const drop = probe ? probe.getBoundingClientRect().top - rects.at(-1)!.top + 7 : 22
      const total = rects.reduce((sum, rect) => sum + rect.width, 0)
      const points: Point[] = []
      for (let index = 0; index < toys.length; index++) {
        let at = ((index + 0.5) / toys.length) * total
        for (const rect of rects) {
          if (at <= rect.width) {
            points.push([rect.left - origin.left + at, rect.top - origin.top + drop])
            break
          }
          at -= rect.width
        }
      }
      const line = rects
        .map((rect, index) =>
          wobbleLine(
            [rect.left - origin.left, rect.top - origin.top + drop],
            [rect.right - origin.left, rect.top - origin.top + drop - 0.6],
            { seed: 70 + index, wobble: 0.5 },
          ),
        )
        .join(' ')
      const first = rects[0]
      setTrack({
        points,
        line,
        anchor: [first.left - origin.left + first.width / 2, first.top - origin.top],
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={root} className="relative">
      <Para>
        {toysHead}
        <span
          ref={phrase}
          className="text-neutral-800 dark:text-neutral-200"
          onPointerEnter={() => canHover && setHovered(true)}
          onPointerLeave={() => setHovered(false)}
        >
          playing around with this site
          <BaselineProbe />
        </span>
        <span className="sr-only">
          {' '}
          ({count} of {toys.length} things to play with found)
        </span>
        {toysTail}
      </Para>
      {track && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {all && (
            <g className={signatureInk}>
              <PenPath d={track.line} duration={reduce ? 0 : 520} strokeWidth={1.4} />
            </g>
          )}
          {track.points.map(([x, y], index) => {
            const done = found.includes(toys[index].id)
            return (
              <g
                key={toys[index].id}
                className={cn(
                  'origin-center [transform-box:fill-box]',
                  !reduce && 'animate-[ink-dot-in_420ms_both]',
                )}
                style={{ animationDelay: `${LAND_AT + index * 30}ms` }}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={done ? 1.9 : 1.6}
                  className={cn(
                    'origin-center transition-[opacity,fill] duration-300 [transform-box:fill-box]',
                    done
                      ? 'fill-neutral-500 dark:fill-neutral-400'
                      : 'fill-neutral-300 dark:fill-neutral-700',
                    all && 'opacity-0',
                    done &&
                      !reduce &&
                      !foundAtMount.includes(toys[index].id) &&
                      'animate-[ink-dot-pop_520ms_both]',
                  )}
                />
              </g>
            )
          })}
        </svg>
      )}
      {track && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-full px-2 py-0.5 text-xs leading-5 whitespace-nowrap text-neutral-600 tabular-nums transition-[opacity,translate] duration-200 dark:text-neutral-300',
            surfaceClasses(3),
            hovered ? 'opacity-100' : 'translate-y-[calc(-100%+4px)] opacity-0',
          )}
          style={{ left: track.anchor[0], top: track.anchor[1] - 6 }}
        >
          {count} of {toys.length} found
        </span>
      )}
    </div>
  )
}

function ToyList({ found }: { found: string[] }) {
  const root = useRef<HTMLDivElement>(null)
  const room = useGutter(root)
  const done = listToys.filter((toy) => found.includes(toy.id)).length
  const all = done === listToys.length
  const [tip, setTip] = useState<ToyId | null>(null)

  useEffect(() => {
    if (!tip) return
    const timer = setTimeout(() => setTip(null), 2200)
    return () => clearTimeout(timer)
  }, [tip])

  if (room > 0 && room < 190)
    return (
      <div ref={root}>
        <Para>
          {toysHead}playing around with this site{' '}
          <span className={cn(handFont, hintInk, 'text-[1.05em]')}>
            ({done}/{listToys.length} poked)
          </span>
          {toysTail}
        </Para>
      </div>
    )

  return (
    <div ref={root} className="relative">
      <Para>
        {toysHead}playing around with this site{toysTail}
      </Para>
      <div
        className={cn(
          'w-fit text-[17px] leading-[1.45]',
          handFont,
          hintInk,
          room >= 190 ? 'absolute top-1 left-[calc(100%+1.5rem)]' : 'mt-4 ml-4',
        )}
        style={{ rotate: '-1.5deg' }}
      >
        <WrittenLine delay={LAND_AT}>
          things to poke:
          {all && <Star />}
        </WrittenLine>
        <ul>
          {listToys.map((toy, index) => {
            const ticked = found.includes(toy.id)
            const where = toys.find((each) => each.id === toy.id)?.where
            return (
              <li key={toy.id} className="relative">
                <WrittenLine delay={LAND_AT + 520 + index * 120}>
                  <button
                    type="button"
                    disabled={ticked}
                    onClick={() => setTip(tip === toy.id ? null : toy.id)}
                    className="relative cursor-pointer rounded-sm text-left focus-visible:outline-2 focus-visible:outline-focus-ring disabled:cursor-default"
                  >
                    <TickBox ticked={ticked} seed={index + 4} />
                    <span className={cn('relative ml-1.5', ticked && 'opacity-60')}>
                      {toy.label}
                      {ticked && <Strike seed={index} />}
                    </span>
                  </button>
                </WrittenLine>
                {tip === toy.id && where && (
                  <output
                    className={cn(
                      'absolute top-[110%] left-4 z-10 rounded-lg px-2.5 py-1 font-sans text-xs leading-5 font-normal whitespace-nowrap text-neutral-600 dark:text-neutral-300',
                      surfaceClasses(3),
                    )}
                    style={{ rotate: '1.5deg' }}
                  >
                    {where}
                  </output>
                )}
              </li>
            )
          })}
        </ul>
        {all && <WrittenLine delay={300}>all done. nice.</WrittenLine>}
      </div>
    </div>
  )
}

function WrittenLine({ delay, children }: { delay: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const line = ref.current
    if (!line || reducedMotion()) return
    const animation = writeIn(line, { delay, duration: 400 })
    return () => animation.cancel()
    // Each line writes itself once, as it mounts.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])
  return (
    <div ref={ref} className="relative w-fit whitespace-nowrap">
      {children}
    </div>
  )
}

function TickBox({ ticked, seed }: { ticked: boolean; seed: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      className="inline-block size-[0.72em] overflow-visible align-[-0.04em]"
    >
      <g fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round">
        <path d={roughBox(1, 1, 12, seed)} />
      </g>
      {ticked && (
        <PenPath
          d="M3 7.5 L6.2 11 L15.5 -1.5"
          strokeWidth={1.5}
          duration={260}
          easing={writeEase}
        />
      )}
    </svg>
  )
}

function Strike({ seed }: { seed: number }) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
    >
      <PenPath
        d={wobbleLine([-2, 6], [102, 5], { seed, wobble: 0.4 })}
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
        delay={240}
        duration={220}
      />
    </svg>
  )
}

function Star() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="ml-1 inline-block size-[0.8em] overflow-visible align-[-0.02em]"
    >
      <PenPath
        d="M8 1.5 L9.8 6.2 L14.6 6.4 L10.8 9.4 L12.2 14.2 L8 11.4 L3.8 14.4 L5.2 9.4 L1.4 6.6 L6.3 6.1 Z"
        strokeWidth={1.2}
        duration={520}
        easing={writeEase}
      />
    </svg>
  )
}

// =============================================================================================
// Doodle on the page

const [doodleHead] = around(aboutCopy.taste, '“wow.”')

type Stroke = { id: number; outline: string; spine: string; reach: number; length: number }

/**
 * A stroke's filled outline, its width going with the pen's speed (fast is thin), in the spirit of
 * perfect-freehand: offsets along each point's normal, smoothed, with round ends.
 */
function outlineOf(points: { x: number; y: number; w: number }[]) {
  if (points.length < 2) {
    const [p] = points
    const r = (p?.w ?? 2) / 2
    return p ? `M${p.x - r} ${p.y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0` : ''
  }
  const left: Point[] = []
  const right: Point[] = []
  for (let index = 0; index < points.length; index++) {
    const previous = points[Math.max(0, index - 1)]
    const next = points[Math.min(points.length - 1, index + 1)]
    const dx = next.x - previous.x
    const dy = next.y - previous.y
    const length = Math.hypot(dx, dy) || 1
    const nx = -dy / length
    const ny = dx / length
    const { x, y, w } = points[index]
    left.push([x + (nx * w) / 2, y + (ny * w) / 2])
    right.push([x - (nx * w) / 2, y - (ny * w) / 2])
  }
  const end = points.at(-1)!
  const start = points[0]
  const back = smoothPath([...right].reverse()).replace(/^M/, 'L')
  return `${smoothPath(left)} A${end.w / 2} ${end.w / 2} 0 0 1 ${right.at(-1)![0]} ${right.at(-1)![1]} ${back} A${start.w / 2} ${start.w / 2} 0 0 1 ${left[0][0]} ${left[0][1]} Z`
}

const nib = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14"><circle cx="7" cy="7" r="3.2" fill="#525252" stroke="#fff" stroke-width="1.4"/></svg>',
)}") 7 7, crosshair`

function DoodleOnThePage() {
  useHand()
  const root = useRef<HTMLDivElement>(null)
  const [armed, setArmed] = useState(false)
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [live, setLive] = useState<string | null>(null)
  const pending = useRef<{ id: number; x: number; y: number; started: boolean } | null>(null)
  const points = useRef<{ x: number; y: number; w: number; t: number }[]>([])
  const nextId = useRef(1)

  useEffect(() => {
    if (!armed) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setArmed(false)
        play('toggle', { direction: 'back' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [armed])

  const local = (event: React.PointerEvent) => {
    const rect = root.current?.getBoundingClientRect()
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!armed || !event.isPrimary || event.button !== 0) return
    if (event.target instanceof Element && event.target.closest('[data-doodle-pencil]')) return
    const { x, y } = local(event)
    pending.current = { id: event.pointerId, x, y, started: false }
  }
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const stroke = pending.current
    if (!stroke || stroke.id !== event.pointerId) return
    const { x, y } = local(event)
    const now = performance.now()
    if (!stroke.started) {
      // Only a drag draws, so a plain click on a link still works.
      if (Math.hypot(x - stroke.x, y - stroke.y) < 4) return
      stroke.started = true
      event.currentTarget.setPointerCapture(event.pointerId)
      points.current = [{ x: stroke.x, y: stroke.y, w: 2.2, t: now - 16 }]
    }
    const last = points.current.at(-1)!
    const distance = Math.hypot(x - last.x, y - last.y)
    if (distance < 1.2) return
    const speed = distance / Math.max(1, now - last.t)
    const target = Math.max(1, Math.min(2.5, 2.6 - speed * 0.9))
    points.current.push({ x, y, w: last.w + (target - last.w) * 0.35, t: now })
    setLive(outlineOf(points.current))
  }
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const stroke = pending.current
    if (!stroke || stroke.id !== event.pointerId) return
    pending.current = null
    if (!stroke.started) return
    const drawn = points.current
    let length = 0
    for (let index = 1; index < drawn.length; index++)
      length += Math.hypot(drawn[index].x - drawn[index - 1].x, drawn[index].y - drawn[index - 1].y)
    setStrokes((all) => [
      ...all,
      {
        id: nextId.current++,
        outline: outlineOf(drawn),
        spine: smoothPath(drawn.map(({ x, y }) => [x, y])),
        reach: Math.max(...drawn.map((point) => point.w)) + 3,
        length,
      },
    ])
    setLive(null)
  }

  const toggle = () => {
    play('toggle', { direction: armed ? 'back' : 'forward' })
    setArmed(!armed)
  }

  return (
    <div
      ref={root}
      className={cn('relative space-y-[1.8em]', armed && 'touch-none select-none')}
      style={{ cursor: armed ? nib : undefined }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* Ruled paper, its rules under each line of text. */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -inset-x-3 -top-2 -bottom-2 text-neutral-900 transition-opacity duration-500 dark:text-white',
          armed ? 'opacity-[0.07]' : 'opacity-0',
        )}
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0 calc(1.8em - 1px), currentColor calc(1.8em - 1px) 1.8em)',
          backgroundPositionY: 'calc(0.5rem + 1.42em - 1.8em)',
          maskImage: `url("data:image/svg+xml,${encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.4 -0.1"/></filter><rect width="64" height="64" filter="url(#n)"/></svg>',
          )}")`,
        }}
      />
      <Lead>{aboutCopy.intro}</Lead>
      <Para>
        {doodleHead}“wow.”{' '}
        <button
          type="button"
          data-doodle-pencil
          aria-pressed={armed}
          aria-label="Doodle on the page"
          onClick={toggle}
          className={cn(
            'group/pencil -my-1 inline-flex cursor-pointer items-baseline gap-1 rounded-full px-1 align-baseline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring',
          )}
        >
          <Pencil armed={armed} />
          <span
            className={cn(
              'text-[1.1em] transition-colors',
              handFont,
              armed
                ? 'text-neutral-600 dark:text-neutral-300'
                : 'text-neutral-400 group-hover/pencil:text-neutral-500 dark:text-neutral-500',
            )}
          >
            {armed ? 'done?' : 'doodle?'}
          </span>
        </button>
      </Para>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full overflow-visible text-neutral-500 dark:text-neutral-400"
      >
        {strokes.map((stroke) => (
          <EvaporatingStroke
            key={stroke.id}
            stroke={stroke}
            onGone={() => setStrokes((all) => all.filter((each) => each.id !== stroke.id))}
          />
        ))}
        {live && <path d={live} className="fill-current" />}
      </svg>
    </div>
  )
}

/** A finished stroke: it lingers three seconds, then evaporates along its length. */
function EvaporatingStroke({ stroke, onGone }: { stroke: Stroke; onGone: () => void }) {
  const mask = `ink-doodle-${stroke.id}`
  const ref = useRef<SVGPathElement>(null)
  const group = useRef<SVGGElement>(null)
  const gone = useRef(onGone)
  useLayoutEffect(() => {
    gone.current = onGone
  })
  useLayoutEffect(() => {
    const [spine, layer] = [ref.current, group.current]
    if (!spine || !layer) return
    const animation = reducedMotion()
      ? layer.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: 3000,
          duration: 300,
          fill: 'forwards',
        })
      : eraseStroke(spine, { delay: 3000, duration: Math.max(260, stroke.length / 0.7) })
    let cancelled = false
    void animation.finished.then(
      () => {
        if (!cancelled) gone.current()
      },
      () => {},
    )
    return () => {
      cancelled = true
      animation.cancel()
    }
  }, [stroke.length])
  return (
    <g ref={group}>
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">
          <path
            ref={ref}
            d={stroke.spine}
            pathLength={1}
            strokeDasharray="1 1"
            fill="none"
            stroke="#fff"
            strokeWidth={stroke.reach}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <path d={stroke.outline} mask={`url(#${mask})`} className="fill-current" />
    </g>
  )
}

function Pencil({ armed }: { armed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      className={cn(
        'inline-block size-3.5 overflow-visible align-[-0.1em] transition-transform duration-300',
        armed ? '-translate-y-px -rotate-12' : '',
        armed ? 'text-neutral-600 dark:text-neutral-300' : signatureInk,
      )}
    >
      {/* Body, ferrule and tip, each a stroke, drawn in that order. */}
      <PenPath
        d="M3.2 9.4 L9.6 3 L11.2 4.6 L4.8 11"
        delay={1200}
        duration={180}
        strokeWidth={1.2}
      />
      <PenPath d="M8.3 4.3 L9.9 5.9" delay={1390} duration={60} strokeWidth={1.2} />
      <PenPath
        d="M3.2 9.4 L2.4 11.8 L4.8 11 M2.6 11.2 L3 11.6"
        delay={1460}
        duration={140}
        strokeWidth={1.2}
      />
    </svg>
  )
}

// =============================================================================================

export const concepts: InlineConcept[] = [
  {
    id: 'ink-timeline-bracket',
    name: 'Before, during, after: a pen timeline',
    lens: 'Hand-drawn',
    note: 'One pen line under “before, during, and after”: a tick, a red recording light, a check. Hover the words or the Meeting.ai pill to scrub it again.',
    Demo: TimelineBracket,
  },
  {
    id: 'ink-asterisk-footnote',
    name: 'Asterisk with a margin footnote',
    lens: 'Hand-drawn',
    note: 'A pen asterisk after “love.”. Hover, focus or tap it and a margin note writes itself in, joined by a dashed leader while you point. The note stays for the session.',
    needs:
      'The margin quip is a joke in Imo’s voice, not a fact: approve “don’t quote me on that” or supply your own.',
    credits: 'Caveat (OFL).',
    Demo: AsteriskFootnote,
  },
  {
    id: 'ink-jakarta-sketch',
    name: 'Jakarta, sketched in the margin',
    lens: 'Hand-drawn',
    note: 'A dotted pen underline under “Jakarta”. Hover, focus or tap it: Jakarta’s outline traces itself above with a terracotta × and the live time there; leave and it all erases.',
    credits: 'Jakarta boundary © OpenStreetMap contributors (ODbL). Caveat (OFL).',
    Demo: JakartaSketch,
  },
  {
    id: 'ink-how-underlines',
    name: 'Underline “how” as many times as you like',
    lens: 'Hand-drawn',
    note: 'Two quick pen flicks under “how”. Each hover (or tap) adds another, shorter and messier, and the word gets heavier; the sixth rubs them all out and starts again.',
    Demo: HowUnderlines,
  },
  {
    id: 'ink-toys-found',
    name: 'Toys found: things to poke',
    lens: 'Motion',
    note: '“playing around with this site” tracks what you’ve found. Dots: one per toy under the phrase (hover for the count). List: a pen to-do list in the margin; click an unticked item for a hint. Use the Simulate chips to find things.',
    needs:
      'Which toys to point at, and hooks in the wand, avatar, lightbox, See more, doohickey route and pile that mark them found.',
    credits: 'Caveat (OFL).',
    Demo: ToysFound,
  },
  {
    id: 'ink-doodle',
    name: 'Doodle on the page',
    lens: 'Hand-drawn',
    note: 'Click the little pencil after “wow.” and the column turns to ruled paper you can draw on. Each stroke lingers three seconds, then evaporates in the order you drew it. Escape or the pencil puts it away.',
    credits: 'Caveat (OFL). Stroke outlines after perfect-freehand.',
    Demo: DoodleOnThePage,
  },
]
