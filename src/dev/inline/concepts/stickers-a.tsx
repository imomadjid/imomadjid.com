import Scritto from '@scritto/react'
import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, labAsset, useFontFace, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import { jakartaVersusYou, useJakartaTime } from '../stickers/clock'
import { PeelArt, localVector, peelGeometry } from '../stickers/peel'
import {
  Chip,
  ChipRow,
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
import { DieCutDefs, Sticker, shade } from '../stickers/sticker'

const leadAfterJakarta =
  ', but in the fast-paced, messy world of tech we’re in, I like to think my love for design, engineering, and product makes me worthy of being called a design engineer.'

// ---------------------------------------------------------------------------------------------
// Slap-on pin: a pushpin sticker slapped down before "Jakarta".

function SlapPin() {
  const [art, setArt] = useState<'vinyl' | 'clay' | 'colour'>('vinyl')
  const cut = useSvgId('stickers-pin-cut')
  const tap = () => play('tap')
  return (
    <div>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in{' '}
        <span className="whitespace-nowrap">
          {art === 'vinyl' ? (
            <Sticker key="vinyl" src={stickerSrc('round-pushpin')} onPress={tap} />
          ) : (
            <>
              <DieCutDefs id={cut} rim={3} />
              <Sticker
                key={art}
                src={labAsset(`3d/3dicons/map-pin-${art === 'clay' ? 'clay' : 'color'}.png`)}
                size="1.3em"
                align="-0.24em"
                margin="-0.2em 0.18em -0.2em 0.12em"
                filterId={cut}
                dim={false}
                onPress={tap}
              />
            </>
          )}
          Jakarta
        </span>
        {leadAfterJakarta}
      </Lead>
      <ChoiceChips
        label="Art"
        options={['vinyl', 'clay', 'colour'] as const}
        value={art}
        onChange={setArt}
      />
    </div>
  )
}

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
// Peel the sticker off "wow.": drag it off, and it sticks in the margin.

const WOW_ROTATE = 9
const WOW_UNITS = 256
// The bottom-left corner, lifted a little: a crescent of liner says it peels.
const restPull = { x: 0.7071 * 62, y: -0.7071 * 62 }
const WOW_ROUND = 0.86
const tasteLead =
  'I want you to guess my taste in design and engineering from just playing around with this site. I’m the type of guy who cares less about what I’m building and more how to make it leave a lasting impression, something that inspires people and genuinely makes them say “'

let angleRegistered = false
function registerShimmerAngle() {
  if (angleRegistered || !('registerProperty' in CSS)) return
  angleRegistered = true
  try {
    CSS.registerProperty({
      name: '--stickers-angle',
      syntax: '<angle>',
      inherits: false,
      initialValue: '0deg',
    })
  } catch {
    // Registered already, by an earlier mount.
  }
}

function WowPeel() {
  const reduced = useReducedMotion() ?? false
  const [peeled, setPeeled] = useSessionState('wow-peeled', false, writeFlag, readFlag)
  const landed = useAfter(LAND_AT)
  const pullX = useMotionValue(restPull.x)
  const pullY = useMotionValue(restPull.y)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useMotionValue(WOW_ROTATE)
  const scale = useMotionValue(1.3)
  const opacity = useMotionValue(0)
  const filter = useMotionValue(`blur(4px) ${shade(6, 8, 0.2)}`)
  const root = useRef<HTMLDivElement>(null)
  const word = useRef<HTMLSpanElement>(null)
  const sticker = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; y: number; samples: { t: number; x: number; y: number }[] }>(
    undefined,
  )
  const [after, setAfter] = useState<'none' | 'ghost' | 'shimmer'>('none')

  useEffect(registerShimmerAngle, [])

  // Where the sticker rests in the margin, as an offset from its place on the word.
  const marginSpot = useCallback(() => {
    const column = root.current?.getBoundingClientRect()
    const home = word.current?.getBoundingClientRect()
    const card = root.current?.closest('article')?.getBoundingClientRect()
    if (!column || !home || !card) return { x: 80, y: 0 }
    const centre = home.left + home.width / 2
    const room = card.right - column.right
    if (room > 110) return { x: column.right + 56 - centre, y: 0 }
    return { x: home.width / 2 + 22, y: 0 }
  }, [])

  // A stored peel puts the sticker straight in the margin.
  useLayoutEffect(() => {
    if (!peeled) return
    const spot = marginSpot()
    x.set(spot.x)
    y.set(spot.y)
    rotate.set(-6)
    pullX.set(0)
    pullY.set(0)
  }, [marginSpot, peeled, pullX, pullY, rotate, x, y])

  // The slap-on.
  useEffect(() => {
    if (reduced || landed) {
      const spring = toMotion(spring045)
      void animate(scale, 1, reduced ? { duration: 0 } : spring)
      void animate(opacity, 1, reduced ? { duration: 0 } : { duration: 0.12 })
      void animate(filter, `blur(0px) ${shade(2, 3, 0.2)}`, reduced ? { duration: 0 } : spring)
    }
  }, [filter, landed, opacity, reduced, scale])

  const comeAway = (velocity: { x: number; y: number }) => {
    play('open')
    const spot = marginSpot()
    if (reduced) {
      void animate(opacity, 0, { duration: 0.15 }).then(() => {
        x.set(spot.x)
        y.set(spot.y)
        rotate.set(-6)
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
      void animate(rotate, -6 + turns, { ...flight, velocity: velocity.x * 0.4 })
      void animate(scale, [1, 1.08, 1.08, 1], { duration: 0.75, times: [0, 0.15, 0.7, 1] })
      void animate(
        filter,
        [
          `blur(0px) ${shade(2, 3, 0.2)}`,
          `blur(0px) ${shade(10, 14, 0.2)}`,
          `blur(0px) ${shade(10, 14, 0.2)}`,
          `blur(0px) ${shade(2, 3, 0.2)}`,
        ],
        { duration: 0.75, times: [0, 0.15, 0.7, 1] },
      )
    }
    setPeeled(true)
    setAfter('ghost')
    window.setTimeout(() => setAfter('shimmer'), 1000)
    window.setTimeout(() => setAfter('none'), 2200)
  }

  const stickBack = () => {
    play('select')
    setPeeled(undefined)
    const spring = toMotion(swiftui.smooth)
    void animate(x, 0, spring)
    void animate(y, 0, spring)
    void animate(rotate, WOW_ROTATE, spring)
    void animate(pullX, restPull.x, spring)
    void animate(pullY, restPull.y, spring)
  }

  const units = () => WOW_UNITS / (sticker.current?.offsetWidth ?? 30)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (peeled || reduced || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const t = performance.now()
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      samples: [{ t, x: event.clientX, y: event.clientY }],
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
    const first = start.samples[0]
    const dt = Math.max(16, performance.now() - first.t) / 1000
    const velocity = { x: (event.clientX - first.x) / dt, y: (event.clientY - first.y) / dt }
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (moved < 3) return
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

  // Enter (or a click without a drag) peels it off as a drag would.
  const peelByKey = () => {
    if (peeled) {
      stickBack()
      return
    }
    if (reduced) {
      comeAway({ x: 0, y: 0 })
      return
    }
    const ease = { duration: 0.32, ease: [0.3, 0, 0.2, 1] as const }
    void animate(pullX, 150, ease)
    void animate(pullY, -150, ease).then(() => comeAway({ x: 420, y: -60 }))
  }

  return (
    <div ref={root}>
      <Para>
        {tasteLead}
        <span ref={word} className="relative inline-block">
          <span
            className={cn(
              'font-bold text-neutral-900 dark:text-neutral-100',
              after === 'shimmer' && 'stickers-shimmer',
            )}
          >
            wow.
          </span>
          {/* The adhesive it left. */}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-x-0 top-1/2 h-[1.1em] -translate-y-1/2 rounded-full bg-white blur-[3px] transition-opacity duration-1000 ease-out dark:bg-neutral-200',
              after === 'ghost' ? 'opacity-20' : 'opacity-0',
            )}
          />
          <motion.button
            ref={sticker}
            type="button"
            aria-label={peeled ? 'Stick it back on' : 'Peel sticker'}
            className="absolute top-[calc(50%-1em)] left-[calc(50%-0.72em)] size-[1.9em] cursor-grab touch-none rounded-full outline-offset-0 select-none focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing"
            style={{
              x,
              y,
              rotate,
              scale,
              opacity,
              filter,
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={(event) => {
              // A keyboard press arrives as a click with no pointer.
              if (event.detail === 0) peelByKey()
            }}
            onDoubleClick={() => peeled && stickBack()}
          >
            <PeelArt
              width={WOW_UNITS}
              height={WOW_UNITS}
              pullX={pullX}
              pullY={pullY}
              shadowUnit={8}
              round={WOW_ROUND}
              className="size-full"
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
        ”
      </Para>
      <ChipRow>
        <Chip onClick={() => (peeled ? stickBack() : undefined)}>Reset</Chip>
      </ChipRow>
    </div>
  )
}

const spring045 = { type: 'spring', visualDuration: 0.45, bounce: 0.3 } as const

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-slap-pin',
    name: 'Slap-on pin',
    lens: 'Stickers',
    note: 'A pushpin sticker slaps down before “Jakarta” as the paragraph lands. Hover to lift it, press to squash it. Try the clay and colour pins, cut live.',
    credits:
      'Pushpin sticker from Microsoft’s Fluent UI Emoji 3D (MIT); clay and colour pins from 3dicons by Vijay Verma (CC0).',
    Demo: SlapPin,
  },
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
    note: 'Its corner is already lifted. Drag the sticker to peel it: past 40% it comes away and sticks in the margin, and “wow.” catches the light. Double-click it to stick it back.',
    credits: 'Star-struck sticker from Fluent UI Emoji 3D (MIT).',
    Demo: WowPeel,
  },
]
