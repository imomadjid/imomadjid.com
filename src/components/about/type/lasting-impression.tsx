import { play } from 'cuelume'
import {
  Fragment,
  Suspense,
  lazy,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { CSSProperties } from 'react'

import { useCalm } from '#/components/about/shared/media'
import { useFrames, useOnScreen } from '#/components/about/shared/on-screen'
import { useSceneDark } from '#/components/about/shared/scene-dark'
import { arrivesWith, chargeAt, freshInk, percentOf, turn } from '#/lib/about/type-glow'
import { figuresClass } from '#/lib/figures'
import { toggleScheme } from '#/lib/theme'
import { cn } from '#/lib/utils'

import { PressTip } from './press-tip'

// “lasting impression” in glow-in-the-dark ink. On the light wall it charges, and the words are
// their own charge bar; on the dark wall it glows, as bright as its charge, and slowly spends it
// (src/lib/about/type-glow.ts). A press switches the theme, as the wand and the theme toggle do,
// and a glass card says so, with the charge rolling over in it.

// The card's figure comes with the card, not with the page.
const loadChargeFigure = () => import('./charge-figure')
const ChargeFigure = lazy(loadChargeFigure)

/**
 * The charge as plain text in the rolling figure's box, while that loads: the tooltip shows its
 * number at once on its first opening, and the rolling one takes over in the same place.
 */
function PlainFigure({ percent }: { percent: number }) {
  return (
    <span className={cn('grid justify-items-end [&>*]:[grid-area:1/1]', figuresClass)}>
      <span aria-hidden="true" className="invisible [font-kerning:none]">
        100%
      </span>
      <span>{percent}%</span>
    </span>
  )
}

const words = ['lasting', 'impression']
/**
 * Each word's share of the phrase in Allo at 600, so the charge runs through them as through one
 * bar. Measured again on the page once the face has loaded; these hold until then.
 */
const shares = [
  { from: 0, span: 0.4 },
  { from: 0.4, span: 0.6 },
]
// However quickly the ink charges, the figure rolls over at most this often.
const rollEvery = 110
// How quickly the words follow the charge, easing over a jump such as the wall turning.
const followMs = 140

// The theme toggle's cue, played from here because on a touch screen the first tap only opens
// the card: whether a tap is a press is the card's call.
const switchTheme = () => {
  play('toggle')
  toggleScheme()
}

type Figure = { percent: number; trend: 1 | -1 }
const firstFigure: Figure = { percent: percentOf(arrivesWith), trend: 1 }

// SAFETY: custom properties, which an inline style takes as string values.
const vars = (values: Record<string, string>) => values as CSSProperties

export function LastingImpression() {
  const phrase = useRef<HTMLButtonElement>(null)
  const hint = useId()
  const calm = useCalm()
  const dark = useSceneDark(phrase)
  const onScreen = useOnScreen(phrase)
  const [firstInk] = useState(freshInk)
  const ink = useRef(firstInk)
  // The charge the words show, easing after the ink's.
  const level = useRef(arrivesWith)
  const written = useRef(-1)
  const tipShown = useRef(false)
  // The charge the card shows, and which way it last went; `shown` holds it for the frame loop.
  const [figure, setFigure] = useState<Figure>(firstFigure)
  const shown = useRef(figure)
  const figureAt = useRef(0)
  const show = (next: Figure) => {
    shown.current = next
    setFigure(next)
  }

  const write = (now: number) => {
    const el = phrase.current
    if (el && Math.abs(level.current - written.current) >= 0.0005) {
      written.current = level.current
      el.style.setProperty('--type-glow-level', level.current.toFixed(4))
    }
    if (!tipShown.current) return
    const percent = percentOf(level.current)
    const last = shown.current
    if (percent === last.percent || now - figureAt.current < rollEvery) return
    figureAt.current = now
    show({ percent, trend: percent > last.percent ? 1 : -1 })
  }

  // The words follow the charge while they are on screen, and the loop sleeps once the charge
  // has settled (full on the light wall, at its floor on the dark one).
  const wake = useFrames(
    phrase,
    (dt) => {
      const now = performance.now()
      const target = chargeAt(ink.current, now)
      level.current += (target - level.current) * (1 - Math.exp((-dt * 1000) / followMs))
      write(now)
      const still = Math.abs(chargeAt(ink.current, now + 1000) - target) < 0.0005
      return !(still && Math.abs(target - level.current) < 0.0005)
    },
    !calm,
  )

  // The clock notes which way the charge runs whenever the wall turns.
  useEffect(() => {
    ink.current = turn(ink.current, dark, performance.now())
    wake()
  }, [dark, wake])

  // Each word's share of the phrase, measured in the face it is shown in.
  useLayoutEffect(() => {
    const el = phrase.current
    if (!el) return
    let live = true
    const measure = () => {
      if (!live) return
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
    void document.fonts.ready.then(measure)
    return () => {
      live = false
    }
  }, [])

  const onOpen = (open: boolean) => {
    tipShown.current = open
    if (open) show({ ...shown.current, percent: percentOf(level.current) })
  }

  const tip = dark ? 'Recharge in light mode' : 'Try switching to dark mode'
  return (
    <>
      <PressTip target={phrase} onPress={switchTheme} onOpen={onOpen}>
        <span className="flex items-center gap-[0.4em]">
          <Suspense fallback={<PlainFigure percent={calm ? 100 : figure.percent} />}>
            <ChargeFigure percent={calm ? 100 : figure.percent} trend={figure.trend} />
          </Suspense>
          <span className="opacity-50">·</span>
          {tip}
        </span>
      </PressTip>
      <button
        ref={phrase}
        type="button"
        aria-describedby={hint}
        data-live={(onScreen && !calm) || undefined}
        // The rolling figure starts loading as the pointer or focus reaches the phrase, ahead of
        // the tooltip.
        onPointerEnter={() => void loadChargeFigure()}
        onFocus={() => void loadChargeFigure()}
        className="type-glow relative cursor-pointer rounded-[0.3em] font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
        style={vars({ '--type-glow-level': calm ? '1' : arrivesWith.toFixed(4) })}
      >
        {words.map((word, index) => (
          <Fragment key={word}>
            {index > 0 && ' '}
            <span
              data-glow-word
              className="relative inline-grid whitespace-nowrap [&>*]:[grid-area:1/1]"
              style={vars({
                '--from': String(shares[index]?.from ?? 0),
                '--span': String(shares[index]?.span ?? 1),
              })}
            >
              <span className="type-glow-base">{word}</span>
              <span aria-hidden="true" className="type-glow-lit">
                {word}
                <span className="type-glow-breath">{word}</span>
              </span>
            </span>
          </Fragment>
        ))}
        {/* What a press does, read after the phrase's name rather than in the sentence. */}
        <span id={hint} hidden>
          {tip}
        </span>
      </button>
    </>
  )
}
