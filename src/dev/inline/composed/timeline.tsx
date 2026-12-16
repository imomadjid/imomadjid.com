import { useEffect, useId, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react'

import {
  RIPPLE_LEAD,
  RIPPLE_SPEED,
  RIPPLE_WEIGHT,
  RIPPLE_WIDTH,
  RippleText,
  SHINE_HALF,
  Timeline,
  along,
  bell,
  trackOf,
  useWords,
} from '../concepts/ink-b'
import { BaselineProbe, reducedMotion, useCanHover, useOnScreen } from '../ink/pen'

type TimelineParts = {
  /** “before, during, and after”, to set in the paragraph. */
  phrase: ReactNode
  /** The pen's line and marks, to render after the paragraph inside `root`'s element. */
  line: ReactNode
  /** Sends the ripple along the phrase, as a hover on it does. */
  ripple: () => void
}

/**
 * The pen timeline under “before, during, and after” (ink-timeline-bracket), in two parts. The
 * concept's own component holds its whole paragraph, so this is that component with the paragraph
 * taken off it: the words go in the caller's paragraph, and the drawing, which is laid over the
 * paragraph, in the positioned element `root` that holds it.
 */
export function useTimeline(root: RefObject<HTMLElement | null>): TimelineParts {
  const before = useRef<HTMLSpanElement>(null)
  const during = useRef<HTMLSpanElement>(null)
  const after = useRef<HTMLSpanElement>(null)
  const words = useWords(root, [before, during, after])
  const frame = useRef(0)
  const canHover = useCanHover()
  const onScreen = useOnScreen(root)
  const id = useId()

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // A ripple runs along the phrase, left to right: under its crest the letters turn heavier and
  // brighter, the line shines and each mark swells as it passes. One at a time.
  const ripple = () => {
    const container = root.current
    if (!container || !words || frame.current || reducedMotion()) return
    const track = trackOf(words)
    const origin = container.getBoundingClientRect()
    const letters = [...container.querySelectorAll<HTMLElement>('[data-ripple] [data-glyph]')].map(
      (glyph) => {
        const rect = (glyph.parentElement ?? glyph).getBoundingClientRect()
        const x = rect.left + rect.width / 2 - origin.left
        return { glyph, at: along(track, x, rect.bottom - origin.top) }
      },
    )
    const marks = [...container.querySelectorAll<SVGElement>('[data-mark]')].map((mark) => ({
      mark,
      at: Number(mark.dataset.mark),
    }))
    const shines = [...container.querySelectorAll<SVGLinearGradientElement>('[data-shine]')]
    const began = performance.now()
    const travel = track.length + RIPPLE_LEAD * 2
    const step = (now: number) => {
      const crest = -RIPPLE_LEAD + ((now - began) / 1000) * RIPPLE_SPEED
      const done = crest >= travel - RIPPLE_LEAD
      for (const { glyph, at } of letters) {
        const lift = done ? 0 : bell(at - crest, RIPPLE_WIDTH)
        glyph.style.fontWeight = lift > 0.004 ? String(Math.round(400 + RIPPLE_WEIGHT * lift)) : ''
        glyph.style.color =
          lift > 0.004
            ? `color-mix(in oklab, var(--ink-bright) ${(lift * 100).toFixed(1)}%, currentColor)`
            : ''
      }
      for (const { mark, at } of marks) {
        const lift = done ? 0 : bell(at - crest, RIPPLE_WIDTH * 1.2)
        mark.style.scale = lift > 0.004 ? (1 + 0.4 * lift).toFixed(3) : ''
      }
      for (const [index, shine] of shines.entries()) {
        const run = track.runs[index]
        const x = done || !run ? -1000 : run.left + crest - run.start
        shine.setAttribute('x1', String(x - SHINE_HALF))
        shine.setAttribute('x2', String(x + SHINE_HALF))
      }
      frame.current = done ? 0 : requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const word = (text: string, ref: RefObject<HTMLSpanElement | null>, tail = '') => (
    <span className="whitespace-nowrap">
      <span ref={ref}>
        <RippleText text={text} />
        <BaselineProbe />
      </span>
      <RippleText text={tail} />
    </span>
  )

  return {
    phrase: (
      <>
        <span className="sr-only">before, during, and after</span>
        {/* A tap sends the ripple too, where there is no pointer to hover with. */}
        <span
          data-ripple
          onPointerEnter={(event: ReactPointerEvent) => {
            if (canHover && event.pointerType === 'mouse') ripple()
          }}
          onPointerDown={(event) => {
            if (event.pointerType !== 'mouse' || !canHover) ripple()
          }}
        >
          {word('before', before, ',')} {word('during', during, ',')}{' '}
          <span className="whitespace-nowrap">
            <RippleText text="and" />
          </span>{' '}
          {word('after', after)}
        </span>
      </>
    ),
    line: words && <Timeline words={words} breathing={onScreen} id={id} />,
    ripple,
  }
}
