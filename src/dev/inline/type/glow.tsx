import Scritto from '@scritto/react'
import { play } from 'cuelume'
import { Fragment, useEffect, useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { toggleScheme } from '#/lib/theme'
import { cn } from '#/lib/utils'

import { Para, aboutCopy } from '../kit'
import { PressTip } from './glow-tip'
import { useReduced } from './round2'
import { Chip, ChipRow, cssVars, useDark } from './shared'

import './type-c.css'

// The ink charges in the light and spends its glow in the dark. Charging is quick at first and
// then a trickle, as a phone's is: half full in about four seconds, four fifths in ten. In the
// dark the glow halves every twelve.
const CHARGE_TAU = 6
const GLOW_HALF_LIFE = 12
// The glow never dies out: a faint charge stays, so the phrase is never duller than the text round it.
const GLOW_FLOOR = 0.3
// The ink has seen some light before the visitor came, so there is a glow to find at once.
const ARRIVES_WITH = 0.4

// One charge for the page, kept by the clock: `level` as it was at `at`, in the light or not.
// It survives Replay, and keeps charging while its card is off screen.
const ink = { level: ARRIVES_WITH, at: 0, dark: false, started: false }
const isDark = () => document.documentElement.classList.contains('dark')
export const chargeAt = (now: number) => {
  if (!ink.started) return ink.level
  const seconds = Math.max(0, now - ink.at) / 1000
  return ink.dark
    ? Math.max(GLOW_FLOOR, ink.level * 2 ** (-seconds / GLOW_HALF_LIFE))
    : 1 - (1 - ink.level) * Math.exp(-seconds / CHARGE_TAU)
}
/** Sets the charge, or with no level notes the page's theme as it is now. */
export const setCharge = (level?: number) => {
  const now = performance.now()
  ink.level = level ?? chargeAt(now)
  ink.at = now
  ink.dark = isDark()
  ink.started = true
}

const PHRASE = 'lasting impression'
export const words = PHRASE.split(' ')
const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

/** The charge as the tooltip shows it, a whole percentage. */
export const percentOf = (level: number) => Math.round(Math.min(1, Math.max(0, level)) * 100)
// Each glyph's roll. The charge ticks over a percent at a time, a tenth of a second apart at
// its quickest, so a roll is short and lands without a bounce, as a phone's battery figure does.
const ROLL = { duration: 420 }
// However quickly the ink charges (a chip's jump), the figure rolls over at most this often.
export const ROLL_EVERY = 110

/**
 * The charge, rolling over glyph by glyph with Scritto, the way it is going. Its box is always
 * as wide as “100%”, in tabular figures with the number flush right against the dot after it, so
 * the tooltip never changes width as it rolls (Scritto's own width animation starts a frame
 * late).
 */
export function ChargeFigure({ percent, trend }: { percent: number; trend: 1 | -1 }) {
  return (
    <span className={cn('grid justify-items-end [&>*]:[grid-area:1/1]', figuresClass)}>
      <span aria-hidden="true" className="invisible [font-kerning:none]">
        100%
      </span>
      <Scritto value={`${percent}%`} trend={trend} transition={ROLL} />
    </span>
  )
}

// The theme toggle's cue, played from here because on a touch screen the first tap only opens
// the card: whether a tap is a press is the card's call.
export const switchTheme = () => {
  play('toggle')
  toggleScheme()
}

export function GlowImpression() {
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
  const [before, after] = split(aboutCopy.taste, PHRASE)
  return (
    <div>
      <PressTip target={phrase} onPress={switchTheme}>
        <span className="flex items-center gap-[0.4em]">
          <ChargeFigure percent={reduced ? 100 : charge.percent} trend={charge.trend} />
          <span className="opacity-50">·</span>
          {tip}
        </span>
      </PressTip>
      <Para>
        {before}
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
        {after}
      </Para>
      <ChipRow label="Ink">
        <Chip onClick={() => setCharge(1)}>charge it</Chip>
        <Chip onClick={() => setCharge(0)}>drain it</Chip>
      </ChipRow>
    </div>
  )
}
