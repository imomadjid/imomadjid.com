import Scritto from '@scritto/react'
import { play } from 'cuelume'
import {
  animate,
  motion,
  type MotionStyle,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, labAsset, useFontFace, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import { jakartaVersusYou, useJakartaTime } from '../stickers/clock'
import { useOnScreen } from '../stickers/on-screen'
import { PeelArt, localVector, peelGeometry } from '../stickers/peel'
import {
  ChoiceChips,
  LAND_AT,
  readFlag,
  stickerSrc,
  useAfter,
  useFinePointer,
  useSessionState,
  useSvgId,
  writeFlag,
} from '../stickers/shared'
import { DieCutDefs, shade } from '../stickers/sticker'

import '../stickers/vivid.css'

const leadAfterJakarta =
  ', but in the fast-paced, messy world of tech we’re in, my love for design, engineering, and product is why I’d call myself a design engineer.'

// ---------------------------------------------------------------------------------------------
// Jakarta, a word sticker: the word itself is die-cut vinyl, and its liner carries the time.

const jakartaFaces = ['Corben', 'Averia Serif Libre'] as const
type JakartaFace = (typeof jakartaFaces)[number]
const departureMono = { display: 'swap' } satisfies FontFaceDescriptors

// The curl: from the right edge, a little down, as a thumbnail lifts a corner.
const curlDirection = { x: -0.994, y: 0.11 }

function JakartaPeel() {
  useGoogleFonts(
    'Corben:wght@400;700',
    'Averia Serif Libre:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700',
  )
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), departureMono)
  const [face, setFace] = useState<JakartaFace>('Corben')
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const time = useJakartaTime()
  const set = useAfter(LAND_AT)
  const cut = useSvgId('stickers-jakarta-cut')
  const text = useRef<SVGTextElement>(null)
  // The word's box in px: its advance, and the font's ascent and descent around the baseline.
  const [metrics, setMetrics] = useState({ width: 62, ascent: 15, descent: 5 })
  const pullX = useMotionValue(0)
  const pullY = useMotionValue(0)
  const [peeled, setPeeled] = useState<'no' | 'curl' | 'open'>('no')
  const holding = useRef(0)

  useLayoutEffect(() => {
    const measure = () => {
      if (!text.current) return
      const box = text.current.getBBox()
      // The box is in the SVG's space, where the text already sits on its baseline: measure
      // from there, or each measure feeds on the last one's layout.
      const y = text.current.y.baseVal[0]?.value ?? 0
      setMetrics({ width: box.width, ascent: y - box.y, descent: box.height + box.y - y })
    }
    measure()
    let live = true
    void document.fonts.load(`700 16px "${face}"`).then(() => live && measure())
    // The face's stylesheet may not be in yet, so the load above finds nothing: measure again
    // whenever any font finishes loading, or the vinyl is cut to the fallback's narrower word.
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      live = false
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [face])

  const pad = 4
  const width = Math.ceil(metrics.width + pad * 2)
  const height = Math.ceil(metrics.ascent + metrics.descent + pad * 2)
  const baseline = pad + metrics.ascent

  const pullTo = useCallback(
    (share: number) => {
      const reach =
        (width / 2) * Math.abs(curlDirection.x) + (height / 2) * Math.abs(curlDirection.y)
      const length = 4 * reach * share
      const spring = toMotion(swiftui.snappy)
      void animate(pullX, curlDirection.x * length, spring)
      void animate(pullY, curlDirection.y * length, spring)
    },
    [height, pullX, pullY, width],
  )

  useEffect(() => () => window.clearTimeout(holding.current), [])

  const curl = (on: boolean) => {
    if (peeled === 'open') return
    setPeeled(on ? 'curl' : 'no')
    if (!reduced) pullTo(on ? 0.5 : 0)
  }
  const open = () => {
    play('select')
    setPeeled('open')
    if (!reduced) pullTo(0.6)
    window.clearTimeout(holding.current)
    holding.current = window.setTimeout(() => {
      setPeeled('no')
      if (!reduced) pullTo(0)
    }, 1200)
  }

  const ahead = jakartaVersusYou()
  const liner = (
    <span
      className="absolute inset-y-[3px] right-[3px] left-0 flex items-center justify-end rounded-[6px] bg-[var(--stickers-liner)] pr-[0.4em] text-[var(--stickers-liner-ink)] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.08)]"
      style={{ fontFamily: '"Departure Mono", ui-monospace, monospace', fontSize: '0.62em' }}
    >
      <Scritto value={time || '00:00'} trend={1} bounce />
    </span>
  )

  const glyphs = (
    <text
      ref={text}
      x={pad}
      y={baseline}
      style={{ fontFamily: `"${face}", serif`, fontWeight: 700, fontSize: '1em' }}
    >
      Jakarta
    </text>
  )

  return (
    <div>
      <DieCutDefs id={cut} rim={2.5} />
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in{' '}
        <button
          type="button"
          aria-label={`Jakarta, where it’s ${time} now`}
          className="relative -mb-[0.2em] inline-block cursor-pointer rounded-md align-baseline outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
          style={{ fontSizeAdjust: 'ex-height from-font' }}
          onPointerEnter={() => fine && curl(true)}
          onPointerLeave={() => fine && curl(false)}
          onFocus={() => curl(true)}
          onBlur={() => curl(false)}
          onClick={open}
        >
          <span className="sr-only">Jakarta</span>
          <PeelArt
            width={width}
            height={height}
            pullX={pullX}
            pullY={pullY}
            mark={false}
            under={liner}
            // Dark ink on the white vinyl in either theme, as printed stickers are.
            className="inline-block text-neutral-900"
            style={{
              width,
              height,
              // The box's foot is its baseline: drop it by the word's descent and pad so the
              // word sits on the line, and pull only its top in so the line keeps its height.
              verticalAlign: -(height - baseline),
              marginTop: '-0.4em',
              marginInline: -pad + 2,
              rotate: '-2deg',
            }}
            face={
              <g fill="currentColor">
                <g
                  filter={`url(#${cut})`}
                  className="transition-opacity duration-200 ease-out motion-reduce:transition-none"
                  style={{ opacity: set || reduced ? 1 : 0 }}
                >
                  {glyphs}
                </g>
                <text
                  x={pad}
                  y={baseline}
                  style={{ fontFamily: `"${face}", serif`, fontWeight: 700, fontSize: '1em' }}
                >
                  Jakarta
                </text>
              </g>
            }
            silhouette={
              <text
                x={pad}
                y={baseline}
                stroke="#fff"
                strokeWidth={5}
                strokeLinejoin="round"
                style={{ fontFamily: `"${face}", serif`, fontWeight: 700, fontSize: '1em' }}
              >
                Jakarta
              </text>
            }
          />
          {/* The liner's whole line, on a tab of it lifted above the word. */}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute bottom-[calc(100%+0.4em)] left-1/2 -translate-x-1/2 rounded-[4px] bg-[var(--stickers-liner)] px-[0.6em] py-[0.15em] leading-[1.5] whitespace-nowrap text-[var(--stickers-liner-ink)] shadow-[0_1px_2px_rgb(0_0_0/0.12)] transition-[opacity,filter,translate] duration-300 ease-out motion-reduce:transition-none',
              peeled === 'open' || (reduced && peeled === 'curl')
                ? 'blur-0 opacity-100'
                : 'translate-y-0.5 opacity-0 blur-[3px]',
            )}
            style={{ fontFamily: '"Departure Mono", ui-monospace, monospace', fontSize: '0.62em' }}
          >
            Jakarta · {time} · {ahead}
          </span>
        </button>
        {leadAfterJakarta}
      </Lead>
      <ChoiceChips label="Face" options={jakartaFaces} value={face} onChange={setFace} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Peel the sticker off "wow.": the word turns a slow rainbow, and the sticker beside it peels
// away by a drag, a click or a key.

const WOW_ROTATE = 9
const WOW_AWAY_ROTATE = -6
const WOW_UNITS = 256
// The bottom-left corner, the one by the word, lifted a little: it says the sticker peels.
const restPull = { x: 0.7071 * 62, y: -0.7071 * 62 }
const WOW_ROUND = 0.86
const wowShade = { rest: shade(2, 3, 0.2), lifted: shade(10, 14, 0.2) }
const tasteLead =
  'I want you to guess my taste in design and engineering from just playing around with this site. I’m the type of guy who cares less about what I’m building and more how to make it leave a lasting impression, something that inspires people and genuinely makes them say “'

export function WowPeel() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const [peeled, setPeeled] = useSessionState('wow-peeled', false, writeFlag, readFlag)
  const landed = useAfter(LAND_AT)
  const root = useRef<HTMLDivElement>(null)
  const sticker = useRef<HTMLButtonElement>(null)
  const onScreen = useOnScreen(root)

  // The peel, as a drag or a press sets it, and the breath that lifts the corner a little more.
  const pullX = useMotionValue(restPull.x)
  const pullY = useMotionValue(restPull.y)
  const breath = useMotionValue(0)
  const artX = useTransform(() => pullX.get() * (1 + breath.get() * 0.3))
  const artY = useTransform(() => pullY.get() * (1 + breath.get() * 0.3))
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useMotionValue(WOW_ROTATE)
  const scale = useMotionValue(1.3)
  const opacity = useMotionValue(0)
  const filter = useMotionValue(`blur(4px) ${shade(6, 8, 0.2)}`)
  // The rainbow's extra turn, a whole one each time the sticker comes off.
  const boost = useMotionValue(0)
  // SAFETY: motion sets CSS variables from motion values in style; MotionStyle doesn't list them.
  const rainbow = { '--stickers-rainbow-boost': useMotionTemplate`${boost}deg` } as MotionStyle

  const [busy, setBusy] = useState(false)
  const drag = useRef<{ x: number; y: number; samples: { t: number; x: number; y: number }[] }>(
    undefined,
  )
  // A click that ends a drag isn't a press, and presses wait while the corner is being lifted.
  const dragged = useRef(false)
  const lifting = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Where the sticker rests once it's off, as an offset from its place by the word: out in the
  // margin where the card has one, else just under the paragraph's last line.
  const awaySpot = useCallback(() => {
    const column = root.current?.getBoundingClientRect()
    const card = root.current?.closest('article')?.getBoundingClientRect()
    const button = sticker.current
    const slot = button?.offsetParent?.getBoundingClientRect()
    if (!column || !button || !slot) return { x: 0, y: 28 }
    const centre = slot.left + button.offsetLeft + button.offsetWidth / 2
    if (card && card.right - column.right > 110) return { x: column.right + 56 - centre, y: 0 }
    return { x: Math.min(4, column.right - 16 - centre), y: button.offsetWidth * 1.05 }
  }, [])

  // A stored peel puts the sticker straight where it was left.
  useLayoutEffect(() => {
    if (!peeled) return
    const spot = awaySpot()
    x.set(spot.x)
    y.set(spot.y)
    rotate.set(WOW_AWAY_ROTATE)
    pullX.set(0)
    pullY.set(0)
  }, [awaySpot, peeled, pullX, pullY, rotate, x, y])

  // The slap-on.
  useEffect(() => {
    if (!reduced && !landed) return
    const spring = toMotion(spring045)
    void animate(scale, 1, reduced ? { duration: 0 } : spring)
    void animate(opacity, 1, reduced ? { duration: 0 } : { duration: 0.12 })
    void animate(filter, `blur(0px) ${wowShade.rest}`, reduced ? { duration: 0 } : spring)
  }, [filter, landed, opacity, reduced, scale])

  // At rest the lifted corner breathes, slowly, while it's stuck on, in view and left alone.
  const breathing = onScreen && landed && !reduced && !peeled && !busy
  useEffect(() => {
    const controls = breathing
      ? animate(breath, [0, 1, 0], { duration: 5.2, ease: 'easeInOut', repeat: Infinity })
      : animate(breath, 0, { duration: 0.2 })
    return () => controls.stop()
  }, [breath, breathing])

  const comeAway = (velocity: { x: number; y: number }) => {
    play('open')
    const spot = awaySpot()
    if (reduced) {
      void animate(opacity, 0, { duration: 0.15 }).then(() => {
        x.set(spot.x)
        y.set(spot.y)
        rotate.set(WOW_AWAY_ROTATE)
        pullX.set(0)
        pullY.set(0)
        void animate(opacity, 1, { duration: 0.2 })
      })
    } else {
      const flatten = { duration: 0.28, ease: [0.2, 0, 0, 1] as const }
      void animate(pullX, 0, flatten)
      void animate(pullY, 0, flatten)
      const flight = toMotion({ type: 'spring', visualDuration: 0.62, bounce: 0.18 })
      void animate(x, spot.x, { ...flight, velocity: velocity.x })
      void animate(y, spot.y, { ...flight, velocity: velocity.y })
      // It tumbles the way it was thrown, a whole turn if thrown hard.
      const turns = Math.abs(velocity.x) > 500 ? Math.sign(velocity.x) * 360 : 0
      void animate(rotate, WOW_AWAY_ROTATE + turns, { ...flight, velocity: velocity.x * 0.4 })
      const hop = { duration: 0.75, times: [0, 0.15, 0.7, 1] }
      void animate(scale, [1, 1.08, 1.08, 1], hop)
      void animate(
        filter,
        [wowShade.rest, wowShade.lifted, wowShade.lifted, wowShade.rest].map(
          (shadow) => `blur(0px) ${shadow}`,
        ),
        hop,
      )
      // The word catches the light as the sticker leaves it: one quick turn of its rainbow.
      void animate(boost, boost.get() + 360, { duration: 1.1, ease: [0.33, 0, 0.2, 1] })
    }
    setPeeled(true)
  }

  const stickBack = () => {
    play('select')
    setPeeled(undefined)
    const spring = toMotion(swiftui.smooth)
    // A tumble's whole turns are dropped, so it doesn't spin back through them.
    const turned = rotate.get()
    rotate.set(turned - 360 * Math.round((turned - WOW_AWAY_ROTATE) / 360))
    void animate(x, 0, spring)
    void animate(y, 0, spring)
    void animate(rotate, WOW_ROTATE, spring)
    void animate(pullX, restPull.x, spring)
    void animate(pullY, restPull.y, spring)
    void animate(scale, 1, spring)
    void animate(filter, `blur(0px) ${wowShade.rest}`, spring)
  }

  // A press (a click, Enter or Space) peels it as a drag would, or sticks it back on.
  const press = () => {
    if (lifting.current) return
    if (peeled) {
      stickBack()
      return
    }
    if (reduced) {
      comeAway({ x: 0, y: 0 })
      return
    }
    lifting.current = true
    const lift = { duration: 0.32, ease: [0.3, 0, 0.2, 1] as const }
    void animate(pullX, 150, lift)
    void animate(pullY, -150, lift).then(() => {
      lifting.current = false
      if (alive.current) comeAway({ x: 420, y: -60 })
    })
  }

  // Under a hovering pointer the corner lifts further.
  const hover = (on: boolean) => {
    if (!fine || drag.current) return
    setBusy(on)
    if (peeled || lifting.current || reduced) return
    const spring = toMotion(swiftui.snappy)
    void animate(pullX, restPull.x * (on ? 1.7 : 1), spring)
    void animate(pullY, restPull.y * (on ? 1.7 : 1), spring)
  }

  const units = () => WOW_UNITS / (sticker.current?.offsetWidth ?? 27)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    if (peeled || reduced || lifting.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setBusy(true)
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      samples: [{ t: performance.now(), x: event.clientX, y: event.clientY }],
    }
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    if (!start) return
    const t = performance.now()
    start.samples = [
      ...start.samples.filter((sample) => t - sample.t < 90),
      { t, x: event.clientX, y: event.clientY },
    ]
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 3) return
    dragged.current = true
    const pull = localVector(event.clientX - start.x, event.clientY - start.y, WOW_ROTATE, units())
    // The corner already lifted gives way to the pull as it grows.
    const blend = Math.max(0, 1 - Math.hypot(pull.x, pull.y) / 120)
    pullX.set(pull.x + restPull.x * blend)
    pullY.set(pull.y + restPull.y * blend)
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = drag.current
    drag.current = undefined
    if (!start) return
    setBusy(false)
    if (!dragged.current) return
    const first = start.samples[0]
    const dt = Math.max(16, performance.now() - first.t) / 1000
    const velocity = { x: (event.clientX - first.x) / dt, y: (event.clientY - first.y) / dt }
    const { progress } = peelGeometry(WOW_UNITS, WOW_UNITS, pullX.get(), pullY.get(), WOW_ROUND)
    if (progress >= 0.4) {
      comeAway(velocity)
      return
    }
    const spring = toMotion(swiftui.smooth)
    const local = localVector(velocity.x, velocity.y, WOW_ROTATE, units())
    void animate(pullX, restPull.x, { ...spring, velocity: local.x })
    void animate(pullY, restPull.y, { ...spring, velocity: local.y })
  }

  return (
    <div ref={root}>
      <Para>
        {tasteLead}
        {/* The word, its closing mark and the sticker's place wrap as one, so the sticker never
            hangs off the column, and its place stays reserved once it has gone. */}
        <span className="whitespace-nowrap">
          <motion.span
            className="stickers-rainbow font-bold"
            data-resting={onScreen ? undefined : ''}
            style={rainbow}
          >
            wow.
          </motion.span>
          ”
          <span className="relative inline-block h-0 w-[1.5em] align-baseline">
            <motion.button
              ref={sticker}
              type="button"
              aria-label={peeled ? 'Stick the sticker back on' : 'Peel the sticker off'}
              className={cn(
                'group absolute -bottom-[0.42em] -left-[0.14em] size-[1.7em] touch-none rounded-full outline-offset-0 select-none focus-visible:outline-2 focus-visible:outline-focus-ring',
                peeled ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing',
              )}
              style={{ x, y, rotate, scale, opacity, filter }}
              onPointerEnter={() => hover(true)}
              onPointerLeave={() => hover(false)}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(event) => {
                // A keyboard press arrives as a click with no pointer; a drag's click isn't one.
                if (event.detail !== 0 && dragged.current) return
                press()
              }}
            >
              <PeelArt
                width={WOW_UNITS}
                height={WOW_UNITS}
                pullX={artX}
                pullY={artY}
                mark={false}
                shadowUnit={8}
                round={WOW_ROUND}
                // Off the word it lifts a little under the pointer, ready to go back.
                className={cn(
                  'size-full transition-transform duration-200 ease-out motion-reduce:transition-none',
                  peeled && 'group-hover:scale-[1.08] group-hover:rotate-3',
                )}
                face={
                  <image
                    href={stickerSrc('star-struck')}
                    width={WOW_UNITS}
                    height={WOW_UNITS}
                    className="dark:brightness-[.92]"
                  />
                }
                silhouette={
                  <image href={stickerSrc('star-struck')} width={WOW_UNITS} height={WOW_UNITS} />
                }
              />
            </motion.button>
          </span>
        </span>
      </Para>
    </div>
  )
}

const spring045 = { type: 'spring', visualDuration: 0.45, bounce: 0.3 } as const

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-jakarta-peel',
    name: 'Jakarta, a word sticker that peels to its time',
    lens: 'Stickers',
    note: 'The word is die-cut vinyl. Hover to curl its edge back: Jakarta’s time is printed on the liner. Click to peel it further for how far ahead of you it is.',
    credits:
      'Corben by Vernon Adams and Averia Serif Libre by Dan Sayers (OFL, Google Fonts); Departure Mono by Helena Zhang (OFL).',
    Demo: JakartaPeel,
  },
  {
    id: 'stickers-wow-peel',
    name: 'Peel the sticker off “wow”',
    lens: 'Stickers',
    note: '“wow.” turns a slow rainbow, with a star-struck sticker stuck by it, one corner lifted and breathing. Click it, press Enter on it or drag it: it peels, tumbles into the margin, and the rainbow spins once. Click it there to stick it back.',
    changed:
      'A click or Enter now peels it and sticks it back, as well as a drag. The rainbow is brighter and always on, turning slowly, and the sticker sits beside the word so “wow.” reads at rest; the Reset chip is gone.',
    credits: 'Star-struck sticker from Fluent UI Emoji 3D (MIT).',
    Demo: WowPeel,
  },
]
