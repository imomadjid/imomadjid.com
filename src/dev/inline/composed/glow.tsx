import { Fragment, useEffect, useRef, useState } from 'react'

import {
  ChargeFigure,
  chargeAt,
  percentOf,
  ROLL_EVERY,
  setCharge,
  switchTheme,
  words,
} from '../type/glow'
import { PressTip } from '../type/glow-tip'
import { useReduced } from '../type/round2'
import { cssVars, useDark } from '../type/shared'

import '../type/type-c.css'

/**
 * “lasting impression” in glow-in-the-dark ink (type-glow-impression), as the phrase alone: the
 * concept's own component holds its whole paragraph and its chips, so this is its body with both
 * taken off it. The ink's charge is the concept's own, one for the page, so both cards show the
 * same charge; the tooltip and its rolling figure are the concept's.
 */
export function GlowPhrase() {
  const reduced = useReduced()
  const dark = useDark()
  const phrase = useRef<HTMLButtonElement>(null)
  // Where the charge stands as the demo mounts: Replay keeps it.
  const [arrivedAt] = useState(() => chargeAt(performance.now()))
  // The charge the tooltip shows, and which way it last went.
  const [charge, setFigure] = useState<{ percent: number; trend: 1 | -1 }>(() => ({
    percent: percentOf(arrivedAt),
    trend: 1,
  }))

  // The clock notes which way the charge runs whenever the theme changes.
  useEffect(() => setCharge(), [dark])

  // The words follow the charge while their card is on screen, easing over a jump (a theme
  // change, a chip) instead of snapping: in the light it is how far the green has filled them,
  // in the dark how bright they glow (type-c.css). The tooltip's figure follows the same eased
  // charge, so it reads what the words show. With reduced motion the ink is simply full.
  useEffect(() => {
    const el = phrase.current
    if (!el) return
    if (reduced) {
      el.style.setProperty('--glow-level', '1')
      return
    }
    let frame = 0
    let shown = chargeAt(performance.now())
    let last = performance.now()
    let written = -1
    let figure = percentOf(shown)
    let figureAt = 0
    const write = (now: number) => {
      if (Math.abs(shown - written) >= 0.0005) {
        written = shown
        el.style.setProperty('--glow-level', shown.toFixed(4))
      }
      const percent = percentOf(shown)
      if (percent !== figure && now - figureAt >= ROLL_EVERY) {
        const trend = percent > figure ? 1 : -1
        figure = percent
        figureAt = now
        setFigure({ percent, trend })
      }
    }
    const step = (now: number) => {
      const target = chargeAt(now)
      shown += (target - shown) * (1 - Math.exp(-Math.min(now - last, 100) / 140))
      last = now
      write(now)
      frame = requestAnimationFrame(step)
    }
    write(performance.now())
    const seen = new IntersectionObserver((entries) => {
      cancelAnimationFrame(frame)
      frame = 0
      if (entries.at(-1)?.isIntersecting) {
        delete el.dataset.away
        last = performance.now()
        frame = requestAnimationFrame(step)
      } else el.dataset.away = ''
    })
    seen.observe(el)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [reduced])

  // Each word's share of the phrase, so the charge runs through them as through one bar.
  useEffect(() => {
    const el = phrase.current
    if (!el) return
    const measure = () => {
      const parts = [...el.querySelectorAll<HTMLElement>('[data-glow-word]')]
      const widths = parts.map((part) => part.getBoundingClientRect().width)
      const total = widths.reduce((sum, width) => sum + width, 0) || 1
      let before = 0
      for (const [index, part] of parts.entries()) {
        const width = widths[index] ?? 0
        part.style.setProperty('--from', (before / total).toFixed(4))
        part.style.setProperty('--span', Math.max(width / total, 0.001).toFixed(4))
        before += width
      }
    }
    measure()
    // The words are inline, which a ResizeObserver can't watch: their paragraph reflows them.
    const resized = new ResizeObserver(measure)
    resized.observe(el.parentElement ?? el)
    void document.fonts.ready.then(measure)
    return () => resized.disconnect()
  }, [])

  const tip = dark ? 'Recharge in light mode' : 'Try switching to dark mode'
  return (
    <>
      <PressTip target={phrase} onPress={switchTheme}>
        <span className="flex items-center gap-[0.4em]">
          <ChargeFigure percent={reduced ? 100 : charge.percent} trend={charge.trend} />
          <span className="opacity-50">·</span>
          {tip}
        </span>
      </PressTip>
      {/* A press switches the theme, as the wand does, and the glass card says so. */}
      <button
        ref={phrase}
        type="button"
        className="type-glow"
        style={cssVars({ '--glow-level': arrivedAt.toFixed(4) })}
      >
        {words.map((word, index) => (
          <Fragment key={word}>
            {index > 0 && ' '}
            <span data-glow-word className="type-glow-word">
              <span className="type-glow-base">{word}</span>
              <span aria-hidden="true" className="type-glow-lit">
                {word}
              </span>
            </span>
          </Fragment>
        ))}
        <span className="sr-only">. {tip}</span>
      </button>
    </>
  )
}
