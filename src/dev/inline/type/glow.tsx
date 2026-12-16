import { play } from 'cuelume'
import { Fragment, useEffect, useRef, useState } from 'react'

import { toggleScheme } from '#/lib/theme'

import { Para, aboutCopy } from '../kit'
import { PressTip } from './glow-tip'
import { useReduced } from './round2'
import { Chip, ChipRow, LAND_AT, cssVars, useDark } from './shared'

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
const chargeAt = (now: number) => {
  if (!ink.started) return ink.level
  const seconds = Math.max(0, now - ink.at) / 1000
  return ink.dark
    ? Math.max(GLOW_FLOOR, ink.level * 2 ** (-seconds / GLOW_HALF_LIFE))
    : 1 - (1 - ink.level) * Math.exp(-seconds / CHARGE_TAU)
}
/** Sets the charge, or with no level notes the page's theme as it is now. */
const setCharge = (level?: number) => {
  const now = performance.now()
  ink.level = level ?? chargeAt(now)
  ink.at = now
  ink.dark = isDark()
  ink.started = true
}

const PHRASE = 'lasting impression'
const words = PHRASE.split(' ')
const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

/** The note's arrow, drawn by hand from the note back to the paragraph. */
function NoteArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M26.5 6 C 20 1.6, 10.5 3, 3.4 11.2" />
      <path d="M2.9 4.6 L3.4 11.2 L9.8 9.4" />
    </svg>
  )
}

// The theme toggle's cue, played from here because on a touch screen the first tap only opens
// the card: whether a tap is a press is the card's call.
const switchTheme = () => {
  play('toggle')
  toggleScheme()
}

export function GlowImpression() {
  const reduced = useReduced()
  const dark = useDark()
  const wrap = useRef<HTMLDivElement>(null)
  const phrase = useRef<HTMLButtonElement>(null)
  const [landed, setLanded] = useState(false)
  // Where the charge stands as the demo mounts: Replay keeps it.
  const [arrivedAt] = useState(() => chargeAt(performance.now()))

  // The clock notes which way the charge runs whenever the theme changes.
  useEffect(() => setCharge(), [dark])

  // The words follow the charge while their card is on screen, easing over a jump (a theme
  // change, a chip) instead of snapping: in the light it is how far the green has filled them,
  // in the dark how bright they glow (type-c.css). With reduced motion the ink is simply full.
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
    const write = () => {
      if (Math.abs(shown - written) < 0.0005) return
      written = shown
      el.style.setProperty('--glow-level', shown.toFixed(4))
    }
    const step = (now: number) => {
      const target = chargeAt(now)
      shown += (target - shown) * (1 - Math.exp(-Math.min(now - last, 100) / 140))
      last = now
      write()
      frame = requestAnimationFrame(step)
    }
    write()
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

  // Each word's share of the phrase, so the charge runs through them as through one bar, and
  // the phrase's line, which the margin note hangs beside.
  useEffect(() => {
    const el = phrase.current
    const box = wrap.current
    if (!el || !box) return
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
      const line = el.getClientRects()[0]
      if (line) {
        const y = line.top + line.height / 2 - box.getBoundingClientRect().top
        box.style.setProperty('--note-y', `${y.toFixed(1)}px`)
      }
    }
    measure()
    const resized = new ResizeObserver(measure)
    resized.observe(box)
    void document.fonts.ready.then(measure)
    return () => resized.disconnect()
  }, [])

  // The note comes into focus once the paragraph has landed.
  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => setLanded(true), LAND_AT + 300)
    return () => window.clearTimeout(timer)
  }, [reduced])
  const noted = landed || reduced

  const tip = dark ? 'Recharge in light mode' : 'Try switching to dark mode'
  const [before, after] = split(aboutCopy.taste, PHRASE)
  return (
    <div>
      <PressTip target={phrase} onPress={switchTheme}>
        {tip}
      </PressTip>
      <div ref={wrap} className="relative max-[999px]:mb-9">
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
        <span className="type-glow-note font-hand" data-shown={noted ? '' : undefined}>
          <NoteArrow />
          <span>{dark ? 'switch to light mode to charge!' : 'i glow in the dark!'}</span>
        </span>
      </div>
      <ChipRow label="Ink">
        <Chip onClick={() => setCharge(1)}>charge it</Chip>
        <Chip onClick={() => setCharge(0)}>drain it</Chip>
      </ChipRow>
    </div>
  )
}
