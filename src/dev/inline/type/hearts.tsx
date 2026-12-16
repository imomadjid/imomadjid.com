import { play } from 'cuelume'
import { useEffect, useMemo, useRef, useState } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, aboutCopy, labAsset, useFontFace } from '../kit'
import { useCalm, useLive } from '../work/live'
import { ALLO_EX, LAND_AT, axes, cssVars, useCanHover, useSpringTransition } from './shared'

import './type-a.css'

// Hearts in the dots: “design engineer.” in Geist Serif, whose ELSH axis turns its dots into
// hearts. They are rose, large enough to read as hearts with nothing touched, and they beat.

const geistSerif = { weight: '400', display: 'swap' } satisfies FontFaceDescriptors
const phrase = 'design engineer.'
// The phrase in pieces: plain runs, each i, and the full stop, which are the three dots.
const pieces = phrase.split(/([i.])/).filter(Boolean)
const isDot = (piece: string) => piece === 'i' || piece === '.'
const dots = pieces.filter(isDot).length
// Which dot each piece is, counting along the phrase.
const dotOf = pieces.map((_, index) => pieces.slice(0, index).filter(isDot).length)
const intro = aboutCopy.intro.slice(0, aboutCopy.intro.lastIndexOf(phrase))

export function GeistHearts() {
  return (
    <Lead>
      {intro}
      <HeartsPhrase />
    </Lead>
  )
}

/**
 * “design engineer.” with hearts for its dots, as a button on its own, for a sentence that ends
 * on it (type-recursive-trio's too). Its hearts pop in `delay` ms after the paragraph lands.
 */
export function HeartsPhrase({ delay = 0 }: { delay?: number }) {
  useFontFace('Geist Serif', labAsset('fonts/geist-serif-vf.woff2'), geistSerif)
  const reduced = useCalm()
  const canHover = useCanHover()
  const host = useRef<HTMLButtonElement>(null)
  const live = useLive(host)
  // Hearts are how it always starts: a click turns them to plain dots only until the next visit,
  // so nobody has to bring them back.
  const [hearts, setHearts] = useState(true)
  const [near, setNear] = useState(false)
  // How many dots have turned into hearts: one after another as the paragraph lands.
  const [landed, setLanded] = useState(0)
  const pop = useSpringTransition(swiftui.bouncy, 'font-variation-settings')
  const swell = useMemo(() => cssSpring(swiftui.bouncy), [])

  useEffect(() => {
    if (reduced) return
    const timers = Array.from({ length: dots }, (_, index) =>
      window.setTimeout(() => setLanded(index + 1), LAND_AT + delay + index * 110),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [delay, reduced])
  const arrived = reduced ? dots : landed

  return (
    <button
      ref={host}
      type="button"
      aria-pressed={hearts}
      aria-label="design engineer. Hearts in the dots"
      data-hearts={hearts || undefined}
      data-near={near || undefined}
      data-live={live && arrived === dots}
      className="type-hearts cursor-pointer rounded-sm text-neutral-900 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-100"
      style={{
        fontFamily: "'Geist Serif', serif",
        fontSizeAdjust: `ex-height ${ALLO_EX}`,
        ...cssVars({
          '--heart-spring': swell.easing,
          '--heart-spring-duration': `${swell.duration}s`,
        }),
      }}
      onPointerEnter={(event) => {
        if (canHover && event.pointerType === 'mouse') setNear(true)
      }}
      onPointerLeave={() => setNear(false)}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) setNear(true)
      }}
      onBlur={() => setNear(false)}
      onClick={() => {
        setHearts(!hearts)
        play('toggle', { direction: hearts ? 'back' : 'forward' })
      }}
    >
      <span aria-hidden="true">
        {pieces.map((piece, index) => {
          if (!isDot(piece)) return piece
          const dot = dotOf[index] ?? 0
          const on = hearts && dot < arrived
          const style = {
            fontVariationSettings: axes({ ELSH: on ? 100 : 0 }),
            transition: reduced ? undefined : pop,
          }
          const beat = cssVars({ '--heart-index': String(dot) })
          return piece === 'i' ? (
            // The split keeps every piece in its place.
            // eslint-disable-next-line react/no-array-index-key
            <span key={index} className="type-heart" style={style}>
              <span className="type-heart-stem">i</span>
              <span className={cn('type-heart-dot', !on && 'text-inherit!')} style={beat}>
                i
              </span>
            </span>
          ) : (
            // eslint-disable-next-line react/no-array-index-key
            <span key={index} style={style}>
              <span className={cn('type-heart-stop', !on && 'text-inherit!')} style={beat}>
                .
              </span>
            </span>
          )
        })}
      </span>
    </button>
  )
}
