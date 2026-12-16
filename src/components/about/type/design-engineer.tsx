import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { timerSlot } from '#/components/about/shared/timer'
import { cssSpring, cssTransition } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

import { alloEx } from './faces'

// “design engineer.”, the end of the intro, in Geist Serif, whose ELSH axis turns its dots into
// hearts: rose, large enough to read as hearts with nothing touched, and beating slowly. They
// pop in one after another once the phrase has come into focus, after the three disciplines'
// marks (./discipline.tsx). A press turns them back into plain dots until the next visit.

const phrase = 'design engineer.'
// The phrase in pieces: plain runs, each i, and the full stop, which are the three dots.
const pieces = phrase.split(/([i.])/).filter(Boolean)
const isDot = (piece: string) => piece === 'i' || piece === '.'
const dots = pieces.filter(isDot).length
// Which dot each piece is, counting along the phrase.
const dotOf = pieces.map((_, index) => pieces.slice(0, index).filter(isDot).length)

/** After the phrase has come into focus, the first heart waits for the marks to have popped. */
const heartsAfter = 240
const heartStagger = 110

const swell = cssSpring(swiftui.bouncy)
const morph = cssTransition('font-variation-settings', swell)
const face: CSSProperties = {
  fontFamily: "'About Geist Serif', Georgia, serif",
  fontSizeAdjust: alloEx,
  // SAFETY: custom properties, which an inline style takes as string values.
  ...({
    '--type-heart-easing': swell.easing,
    '--type-heart-duration': `${swell.duration}s`,
  } as CSSProperties),
}

export function DesignEngineer() {
  const hint = useId()
  const button = useRef<HTMLButtonElement>(null)
  const calm = useCalm()
  const canHover = useCanHover()
  const inFocus = useInFocus(button, heartsAfter)
  const onScreen = useOnScreen(button)
  const [hearts, setHearts] = useState(true)
  const [near, setNear] = useState(false)
  // How many dots have turned into hearts so far.
  const [popped, setPopped] = useState(0)

  useEffect(() => {
    if (!inFocus || calm) return
    // One after another, each `heartStagger` after the first, timed from the start so they
    // don't drift.
    const timer = timerSlot()
    const start = performance.now()
    let count = 0
    const pop = () => {
      count += 1
      setPopped(count)
      if (count < dots) timer.start(pop, start + count * heartStagger - performance.now())
    }
    timer.start(pop, 0)
    return () => timer.stop()
  }, [inFocus, calm])
  const arrived = calm ? dots : popped

  return (
    <button
      ref={button}
      type="button"
      aria-pressed={hearts}
      aria-label="design engineer."
      aria-describedby={hint}
      data-cuelume-toggle
      data-hearts={hearts || undefined}
      data-near={near || undefined}
      data-live={(onScreen && !calm && arrived === dots) || undefined}
      className="type-hearts cursor-pointer rounded-sm text-neutral-900 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-100"
      style={face}
      onPointerEnter={(event) => {
        if (canHover && event.pointerType === 'mouse') setNear(true)
      }}
      onPointerLeave={() => setNear(false)}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) setNear(true)
      }}
      onBlur={() => setNear(false)}
      onClick={() => setHearts(!hearts)}
    >
      <span aria-hidden="true">
        {pieces.map((piece, index) => {
          if (!isDot(piece)) return piece
          // The split never changes, so each piece's place is its key.
          const key = `${index}${piece}`
          const dot = dotOf[index] ?? 0
          const on = hearts && dot < arrived
          const style = {
            fontVariationSettings: `'ELSH' ${on ? 100 : 0}`,
            transition: calm ? undefined : morph,
          }
          const heart = {
            'data-heart': on ? 'on' : 'off',
            // SAFETY: a custom property, which an inline style takes as a string value.
            style: { '--type-heart-index': dot } as CSSProperties,
          }
          return piece === 'i' ? (
            <span key={key} className="type-heart" style={style}>
              <span className="type-heart-stem">i</span>
              <span className="type-heart-dot" {...heart}>
                i
              </span>
            </span>
          ) : (
            <span key={key} style={style}>
              <span className="type-heart-stop" {...heart}>
                .
              </span>
            </span>
          )
        })}
      </span>
      {/* What a press does, read after the phrase's name rather than in the sentence. */}
      <span id={hint} hidden>
        Hearts in the dots
      </span>
    </button>
  )
}
