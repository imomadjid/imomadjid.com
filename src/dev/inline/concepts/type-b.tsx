import { play } from 'cuelume'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { Spring } from '#/lib/flight-springs'
import { glassSurface } from '#/lib/glass'
import { useSleepFocus } from '#/lib/sleep-focus-client'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, aboutCopy, labAsset, useFontFace, useGoogleFonts, useStylesheet } from '../kit'
import type { InlineConcept } from '../kit'
import {
  ALLO_EX,
  Accent,
  Chip,
  ChipRow,
  ChoiceChips,
  LAND_AT,
  Letters,
  axes,
  lettersOf,
  registerTypeProperties,
  useCanHover,
  useSpringTransition,
} from '../type/shared'

const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

// ---------------------------------------------------------------------------------------------
// "wow." inflates: Allo at its display cut, which a click blows up into Honk's 3D balloon type.

function WowLetter({
  char,
  weight,
  lift,
}: {
  char: string
  weight: MotionValue<number>
  lift: MotionValue<number>
}) {
  const settings = useTransform(weight, (value) => axes({ wght: value, opsz: 32 }))
  const y = useTransform(lift, (value) => `${value}em`)
  return (
    <motion.span className="inline-block" style={{ fontVariationSettings: settings, y }}>
      {char}
    </motion.span>
  )
}

const inflatedFaces = ['Honk', 'Shantell Sans (fallback)'] as const
type InflatedFace = (typeof inflatedFaces)[number]

function HonkWow() {
  useGoogleFonts(
    'Honk:MORF,SHLN@0..45,0..100',
    'Shantell Sans:ital,wght,BNCE,INFM,SPAC@0,300..800,-100..100,0..100,0..100;1,300..800,-100..100,0..100,0..100',
  )
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [face, setFace] = useState<InflatedFace>('Honk')
  const [inflated, setInflated] = useState(false)
  const [pumping, setPumping] = useState<'fill' | 'deflate' | null>(null)
  const w0 = useMotionValue(reduced ? 650 : 400)
  const w1 = useMotionValue(reduced ? 650 : 400)
  const w2 = useMotionValue(reduced ? 650 : 400)
  const l0 = useMotionValue(0)
  const l1 = useMotionValue(0)
  const l2 = useMotionValue(0)
  const weights = [w0, w1, w2]
  const lifts = [l0, l1, l2]
  const motionRef = useRef({ weights, lifts })

  // One squeeze as the paragraph lands: each letter springs heavy and settles at 650.
  useEffect(() => {
    if (reduced) return
    const timers = motionRef.current.weights.map((weight, index) =>
      window.setTimeout(
        () => {
          void animate(weight, 900, toMotion(spring(0.22))).then(() => {
            void animate(weight, 650, toMotion(swiftui.bouncy))
          })
        },
        LAND_AT + index * 60,
      ),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced])

  const hop = () => {
    if (reduced || inflated) return
    for (const [index, lift] of motionRef.current.lifts.entries())
      window.setTimeout(() => {
        void animate(lift, -0.18, toMotion(spring(0.18))).then(() => {
          void animate(lift, 0, toMotion(swiftui.bouncy))
        })
      }, index * 40)
  }

  const toggle = () => {
    const next = !inflated
    setInflated(next)
    setPumping(reduced ? null : next ? 'fill' : 'deflate')
    play(next ? 'open' : 'close')
  }

  const honk = face === 'Honk'
  const inflatedStyle = honk
    ? {
        fontFamily: "'Honk', 'Shantell Sans', sans-serif",
        fontSize: '1.9em',
        animation:
          pumping === 'fill'
            ? 'type-honk-fill 700ms cubic-bezier(0.3, 0.7, 0.3, 1) both'
            : pumping === 'deflate'
              ? 'type-honk-deflate 260ms ease-in both'
              : undefined,
        fontVariationSettings: axes({ MORF: 0, SHLN: 30 }),
      }
    : {
        fontFamily: "'Shantell Sans', sans-serif",
        fontSizeAdjust: `ex-height ${ALLO_EX}`,
        fontWeight: 800,
        animation: reduced ? undefined : 'type-shantell-wobble 900ms ease-in-out infinite',
        fontVariationSettings: axes({ BNCE: 100, INFM: 100 }),
      }

  return (
    <div>
      <Para>
        {split(aboutCopy.taste, 'wow')[0]}
        <button
          type="button"
          aria-pressed={inflated}
          aria-label={inflated ? 'wow, inflated. Click to let it down' : 'wow. Click to inflate'}
          className="inline-grid cursor-pointer items-baseline rounded-sm align-baseline text-neutral-900 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-100 [&>*]:[grid-area:1/1]"
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') hop()
          }}
          onClick={toggle}
        >
          <span
            aria-hidden="true"
            className={cn(
              'whitespace-nowrap transition-opacity duration-200',
              inflated ? 'w-0 opacity-0' : 'opacity-100',
            )}
          >
            {'wow'.split('').map((char, index) => (
              <WowLetter
                key={char + String(index)}
                char={char}
                weight={weights[index] ?? w0}
                lift={lifts[index] ?? l0}
              />
            ))}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'type-honk -my-[0.12em] leading-none whitespace-nowrap transition-opacity',
              inflated ? 'opacity-100 duration-150' : 'w-0 opacity-0 delay-200 duration-200',
            )}
            style={{ ...inflatedStyle, verticalAlign: honk ? '-0.12em' : undefined }}
            onAnimationEnd={(event) => {
              if (
                event.animationName === 'type-honk-fill' ||
                event.animationName === 'type-honk-deflate'
              )
                setPumping(null)
            }}
          >
            wow
          </span>
        </button>
        {split(aboutCopy.taste, 'wow')[1]}
      </Para>
      <ChoiceChips label="Inflated face" options={inflatedFaces} value={face} onChange={setFace} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Mycelium on "messy": Fungal's grow axis sprouts hairline filaments off the stems.

const fungal = { display: 'swap' } satisfies FontFaceDescriptors
const mouldVariants = ['Fungal on “messy”', 'Climate Crisis'] as const
type MouldVariant = (typeof mouldVariants)[number]

function FungalMessy() {
  useFontFace('Fungal', labAsset('fonts/fungal-vf.woff2'), fungal)
  useGoogleFonts('Climate Crisis:YEAR@1979..2050')
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [variant, setVariant] = useState<MouldVariant>('Fungal on “messy”')
  const [stage, setStage] = useState<'rest' | 'crept' | 'grown'>(reduced ? 'crept' : 'rest')
  const hold = useRef(0)

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => setStage('crept'), LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced, variant])

  const grow = stage === 'grown' ? 900 : stage === 'crept' ? 250 : 0
  // Growth has no momentum: an ease out, slower in than out.
  const timing =
    stage === 'grown'
      ? '1.2s cubic-bezier(0.2, 0.7, 0.3, 1)'
      : stage === 'crept'
        ? '1.6s cubic-bezier(0.2, 0.7, 0.3, 1)'
        : '0.6s ease-out'
  const handlers = {
    onPointerEnter: (event: ReactPointerEvent) => {
      if (!reduced && canHover && event.pointerType === 'mouse') setStage('grown')
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse' && stage === 'grown') setStage('crept')
    },
    // On touch, a long press lets it grow; letting go recedes it.
    onPointerDown: (event: ReactPointerEvent) => {
      if (reduced || event.pointerType === 'mouse') return
      hold.current = window.setTimeout(() => setStage('grown'), 500)
    },
    onPointerUp: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse') return
      window.clearTimeout(hold.current)
      if (stage === 'grown') setStage('crept')
    },
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  }

  const [before, after] = split(aboutCopy.intro, 'messy world of tech')
  return (
    <div>
      <Lead>
        {variant === 'Fungal on “messy”' ? (
          <>
            {before}
            <Accent
              family="'Fungal', sans-serif"
              className="select-none [-webkit-touch-callout:none]"
              style={{
                // Fungal is drawn on Bitstream Vera, whose x-height (0.547) is Allo's already; its
                // OS/2 table has none, which would send font-size-adjust astray.
                fontSizeAdjust: 'none',
                fontVariationSettings: axes({ grow: reduced ? 250 : grow, THCK: 300 }),
                transition: reduced ? 'none' : `font-variation-settings ${timing}`,
              }}
              {...handlers}
            >
              messy
            </Accent>
            {' world of tech'}
            {after}
          </>
        ) : (
          <>
            {before}
            <Accent
              family="'Climate Crisis', sans-serif"
              className="select-none [-webkit-touch-callout:none]"
              style={{
                fontSize: '0.88em',
                fontVariationSettings: axes({
                  YEAR: reduced || stage !== 'grown' ? 1979 : 2050,
                }),
                transition: reduced ? 'none' : `font-variation-settings ${timing}`,
              }}
              {...handlers}
            >
              messy world of tech
            </Accent>
            {after}
          </>
        )}
      </Lead>
      <ChoiceChips label="Variant" options={mouldVariants} value={variant} onChange={setVariant} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Fast-paced, in a hurry: the letters lean into the pointer's speed and brake upright.

const LEAN_LIMIT = 14
const dash = springOf(spring(0.24))
const chase = springOf(swiftui.interactive)
const brake = springOf(swiftui.snappy)
const DASH_STAGGER = 0.025

function createHurry(count: number) {
  const letters: (HTMLSpanElement | null)[] = []
  const state = {
    values: Array.from({ length: count }, () => 0),
    velocities: Array.from({ length: count }, () => 0),
  }
  // The lean asked for over time, newest last, so each letter can follow it a beat behind the one
  // before, and the dash runs through the word.
  const history: { at: number; lean: number; spring: Spring }[] = []
  let frame = 0
  let last = 0
  let settledSince = 0

  const ask = (lean: number, spring: Spring, at = performance.now()) => {
    history.push({ at, lean, spring })
    while (history.length > 2 && (history[1]?.at ?? Infinity) < at - 1) history.shift()
    wake()
  }
  const askedAt = (at: number) => {
    let asked = history[0]
    for (const each of history) if (each.at <= at) asked = each
    return asked ?? { at: 0, lean: 0, spring: brake }
  }

  const paint = () => {
    for (const [index, el] of letters.entries()) {
      if (!el) continue
      const lean = state.values[index] ?? 0
      const amount = Math.min(1, Math.abs(lean) / 10)
      if (amount < 0.01) {
        el.style.transform = ''
        el.style.fontVariationSettings = ''
        el.style.letterSpacing = ''
        el.style.textShadow = ''
        continue
      }
      // Leaning right is skewing the tops forward; the smear trails behind the way it goes.
      const behind = lean > 0 ? -1 : 1
      el.style.transform = `skewX(${-lean}deg)`
      el.style.fontVariationSettings = axes({ wght: 400 + 200 * amount })
      el.style.letterSpacing = `${-0.05 * amount}em`
      el.style.textShadow = `${2 * behind}px 0 0 color-mix(in srgb, currentColor ${15 * amount}%, transparent), ${4 * behind}px 0 0 color-mix(in srgb, currentColor ${7 * amount}%, transparent)`
    }
  }

  function tick(now: number) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    const asks = state.values.map((_, index) => askedAt(now - index * DASH_STAGGER * 1000))
    const settled = stepSprings(
      state,
      asks.map((each) => each.lean),
      asks.map((each) => each.spring),
      asks.map(() => 0.02),
      dt,
    )
    paint()
    const newest = history.at(-1)
    if (settled && (!newest || now - newest.at > count * DASH_STAGGER * 1000 + 50)) {
      if (!settledSince) settledSince = now
      if (now - settledSince > 100) {
        frame = 0
        last = 0
        settledSince = 0
        return
      }
    } else settledSince = 0
    frame = requestAnimationFrame(tick)
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  return {
    letters,
    /** The entrance: lean in, hold a beat, then snap upright. */
    dash(direction: 1 | -1) {
      const now = performance.now()
      ask(10 * direction, dash, now)
      ask(0, dash, now + 160)
    },
    lean(lean: number) {
      ask(Math.max(-LEAN_LIMIT, Math.min(LEAN_LIMIT, lean)), chase)
    },
    release() {
      ask(0, brake)
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}

function FastPaced() {
  const reduced = useReducedMotion()
  const text = 'fast-paced'
  const [hurry] = useState(() => createHurry(lettersOf(text).length))
  const pointer = useRef<{ x: number; at: number; idle: number } | null>(null)

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => hurry.dash(1), LAND_AT)
    return () => {
      window.clearTimeout(timer)
      hurry.stop()
    }
  }, [hurry, reduced])

  const [before, after] = split(aboutCopy.intro, text)
  if (reduced) return <Lead>{aboutCopy.intro}</Lead>

  const onMove = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const now = performance.now()
    const previous = pointer.current
    if (previous) {
      const dt = Math.max(8, now - previous.at) / 1000
      const vx = (event.clientX - previous.x) / dt
      hurry.lean(vx * 0.04)
      window.clearTimeout(previous.idle)
    }
    // The pointer stopping is braking: the letters snap upright.
    const idle = window.setTimeout(() => hurry.release(), 90)
    pointer.current = { x: event.clientX, at: now, idle }
  }

  return (
    <Lead>
      {before}
      <span
        className="touch-pan-y"
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse')
            pointer.current = { x: event.clientX, at: performance.now(), idle: 0 }
        }}
        onPointerMove={onMove}
        onPointerLeave={() => {
          if (pointer.current) window.clearTimeout(pointer.current.idle)
          pointer.current = null
          hurry.release()
        }}
        onPointerDown={(event) => {
          // A tap on a touch screen reruns the dash.
          if (event.pointerType !== 'mouse') hurry.dash(1)
        }}
      >
        <Letters
          text={text}
          letter={(char, index) => (
            <span
              key={index}
              ref={(el) => {
                hurry.letters[index] = el
              }}
              className="inline-block origin-bottom"
            >
              {char}
            </span>
          )}
        />
      </span>
      {after}
    </Lead>
  )
}

// ---------------------------------------------------------------------------------------------
// Name sweep: a band of the room's light crosses "Imo", warm by day and moonlit at night.

const nameFaces = ['Allo 500', 'Corben 700', 'Bonny'] as const
type NameFace = (typeof nameFaces)[number]
const SWEEP_EVERY = 4000

const sweepTones = tw(
  '[--name-band-a:color-mix(in_oklch,var(--name-ink)_45%,oklch(0.8_0.12_75))] [--name-band-b:color-mix(in_oklch,var(--name-ink)_45%,oklch(0.72_0.14_50))] [--name-ink:var(--color-neutral-900)] dark:[--name-band-a:color-mix(in_oklch,var(--name-ink)_45%,oklch(0.8_0.05_250))] dark:[--name-band-b:color-mix(in_oklch,var(--name-ink)_45%,oklch(0.7_0.08_280))] dark:[--name-ink:var(--color-neutral-100)]',
)
const sleepyInk = 'color-mix(in oklch, var(--color-neutral-500) 55%, oklch(0.62 0.05 290))'
const sweepGradient =
  'linear-gradient(90deg, var(--name-ink) 0, var(--name-ink) calc(var(--type-sweep) - 28%), var(--name-band-a) calc(var(--type-sweep) - 7%), var(--name-band-b) calc(var(--type-sweep) + 7%), var(--name-ink) calc(var(--type-sweep) + 28%), var(--name-ink) 100%)'

function NameSweep() {
  useGoogleFonts('Corben:wght@400;700')
  useStylesheet('https://api.fontshare.com/v2/css?f[]=bonny@1&display=swap')
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const awake = !useSleepFocus()
  const [preview, setPreview] = useState(false)
  const asleep = preview || !awake
  const [face, setFace] = useState<NameFace>('Allo 500')
  const nameRef = useRef<HTMLButtonElement>(null)
  const lastSweep = useRef(0)
  const [zs, setZs] = useState(0)

  const sweep = (withWeight: boolean) => {
    const el = nameRef.current
    if (!el || reduced) return
    if (el.getAnimations().some((each) => each.playState === 'running')) return
    lastSweep.current = performance.now()
    const easing = 'cubic-bezier(0.45, 0, 0.55, 1)'
    el.animate([{ '--type-sweep': '-40%' }, { '--type-sweep': '140%' }], { duration: 900, easing })
    if (withWeight)
      el.animate([{ '--type-reveal': '-30%' }, { '--type-reveal': '130%' }], {
        duration: 900,
        easing,
        fill: 'backwards',
      })
  }

  useEffect(() => {
    registerTypeProperties()
    if (reduced || asleep) return
    const timer = window.setTimeout(() => sweep(true), 300)
    return () => window.clearTimeout(timer)
    // The entrance runs once per face.
    // eslint-disable-next-line react/exhaustive-deps
  }, [face, asleep, reduced])

  const onEnter = () => {
    if (asleep) {
      setZs((count) => count + 1)
      return
    }
    if (performance.now() - lastSweep.current > SWEEP_EVERY) sweep(false)
  }

  const family =
    face === 'Allo 500'
      ? { fontFamily: 'Allo', fontVariationSettings: axes({ wght: 500 }) }
      : face === 'Corben 700'
        ? { fontFamily: "'Corben', serif", fontSizeAdjust: `ex-height ${ALLO_EX}` }
        : { fontFamily: "'Bonny', serif", fontSizeAdjust: `ex-height ${ALLO_EX}`, fontWeight: 600 }
  const layer = (weight?: number, mask?: string) => (
    <span
      aria-hidden="true"
      className={cn('whitespace-nowrap', !asleep && 'bg-clip-text text-transparent')}
      style={{
        ...family,
        fontWeight: weight ?? family.fontWeight,
        backgroundImage: asleep ? undefined : sweepGradient,
        color: asleep ? sleepyInk : undefined,
        maskImage: mask,
        transition: 'color 600ms ease',
      }}
    >
      Imo
    </span>
  )

  return (
    <div>
      <Lead>
        Hey, I’m{' '}
        <button
          type="button"
          ref={nameRef}
          className={cn(
            'relative inline-grid cursor-default rounded-sm text-left outline-offset-2 [--type-reveal:140%] [--type-sweep:140%] focus-visible:outline-2 focus-visible:outline-focus-ring [&>*]:[grid-area:1/1]',
            sweepTones,
          )}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) onEnter()
          }}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') onEnter()
          }}
          onClick={() => {
            if (!canHover) onEnter()
            if (asleep) play('toggle', { emphasis: 'subtle' })
          }}
        >
          <span className="sr-only">Imo</span>
          {face === 'Corben 700' ? (
            <>
              {/* Corben comes in two weights, so the light crossing it fills it in: the 700 shows
                  behind the band, the 400 ahead of it. */}
              {layer(
                400,
                'linear-gradient(90deg, transparent calc(var(--type-reveal) - 2%), black calc(var(--type-reveal) + 6%))',
              )}
              {layer(
                700,
                'linear-gradient(90deg, black calc(var(--type-reveal) - 2%), transparent calc(var(--type-reveal) + 6%))',
              )}
            </>
          ) : (
            layer()
          )}
          {asleep && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[-0.15em] left-full ml-[0.08em] text-[0.55em] leading-none"
              style={{ color: sleepyInk }}
            >
              <AnimatePresence initial={false}>
                <motion.span
                  key={zs}
                  className="absolute top-0 left-0"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: '0.3em', scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          x: '0.6em',
                          y: '-1.4em',
                          scale: 1.3,
                          transition: { duration: 1.2, ease: [0.2, 0.6, 0.3, 1] },
                        }
                  }
                  transition={{ ...toMotion(swiftui.smooth), delay: zs > 0 ? 0.45 : 0 }}
                >
                  z
                </motion.span>
              </AnimatePresence>
            </span>
          )}
        </button>
        {aboutCopy.intro.slice('Hey, I’m Imo'.length)}
      </Lead>
      <ChipRow label="Face">
        {nameFaces.map((option) => (
          <Chip key={option} pressed={face === option} onClick={() => setFace(option)}>
            {option}
          </Chip>
        ))}
        <span className="mx-1 h-3 w-px bg-neutral-500/20" />
        <Chip pressed={preview} onClick={() => setPreview(!preview)}>
          preview asleep
        </Chip>
        <Chip onClick={() => sweep(face === 'Corben 700')}>sweep</Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Steve Jobs, set tight: the name pulls its letters together as Apple tightened Garamond.

const basteleur = { display: 'swap' } satisfies FontFaceDescriptors
const steveFaces = ['Instrument Serif Italic', 'Basteleur Moonlight'] as const
type SteveFace = (typeof steveFaces)[number]
const captions = ['Set tight, like Apple Garamond.', 'One more thing…'] as const
type Caption = (typeof captions)[number]

function SteveTight() {
  useGoogleFonts('Instrument Serif:ital@0;1')
  useFontFace('Basteleur', labAsset('fonts/basteleur-moonlight.woff2'), basteleur)
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [face, setFace] = useState<SteveFace>('Instrument Serif Italic')
  const [caption, setCaption] = useState<Caption>('Set tight, like Apple Garamond.')
  const [tight, setTight] = useState(Boolean(reduced))
  const [shown, setShown] = useState(false)
  const tighten = useSpringTransition(swiftui.smooth, 'letter-spacing')
  const lift = useSpringTransition(swiftui.smooth, 'opacity', 'scale')

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => setTight(true), LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])

  const [before, after] = split(aboutCopy.academy, 'Steve Jobs')
  return (
    <div>
      <Para>
        {before}
        <button
          type="button"
          // The caption is a description, read with the name; focus shows it as hover does.
          aria-describedby="type-steve-caption"
          className="relative inline-block cursor-default rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setShown(true)
          }}
          onPointerLeave={() => setShown(false)}
          onFocus={() => setShown(true)}
          onBlur={() => setShown(false)}
          onClick={() => {
            if (!canHover) setShown(!shown)
          }}
        >
          <Accent
            family={
              face === 'Basteleur Moonlight' ? "'Basteleur', serif" : "'Instrument Serif', serif"
            }
            className="text-neutral-900 dark:text-neutral-100"
            style={{
              fontStyle: face === 'Basteleur Moonlight' ? 'normal' : 'italic',
              letterSpacing: tight ? '-0.035em' : '0em',
              transition: reduced ? 'none' : tighten,
            }}
          >
            Steve Jobs
          </Accent>
          <span
            id="type-steve-caption"
            role="tooltip"
            className={cn(
              'group pointer-events-none absolute bottom-full -left-2.5 isolate mb-1 [transform-origin:0%_100%] rounded-full px-2.5 py-1 text-xs leading-4 whitespace-nowrap text-neutral-500 motion-reduce:transition-opacity dark:text-neutral-400',
              shown ? 'opacity-100' : 'scale-96 opacity-0',
            )}
            style={{ transition: lift, transitionDelay: shown ? '80ms' : '0ms' }}
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 rounded-[inherit] bg-white/95 dark:bg-neutral-800/95"
            />
            <span
              aria-hidden="true"
              className={cn('absolute -z-10 rounded-[inherit]', glassSurface.rest)}
            />
            {caption}
          </span>
        </button>
        {after}
      </Para>
      <ChoiceChips label="Face" options={steveFaces} value={face} onChange={setFace} />
      <ChoiceChips label="Caption" options={captions} value={caption} onChange={setCaption} />
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'type-honk-wow',
    name: '“wow.” inflates',
    lens: 'Type play',
    note: '“wow” is Allo at 650 and its display optical size; it squeezes once as the paragraph lands and hops on hover. Click it to blow it up into Honk’s inflatable 3D letters, in a pearl palette, with a glint; click again to let it down. The chip shows Shantell Sans wobbling instead, for browsers without COLRv1 (Safari may be one).',
    credits:
      'Honk by Ek Type (OFL); Shantell Sans by Shantell Martin and Arrow Type (OFL); both via Google Fonts.',
    Demo: HonkWow,
  },
  {
    id: 'type-fungal-messy',
    name: 'Mycelium on “messy”',
    lens: 'Type play',
    note: 'Only “messy” is in Fungal: just after load it creeps a little fuzzy, as if it went off while you read. Hover (or long-press on touch) to let the mould grow; leave and it recedes. Chip B sets “messy world of tech” in Climate Crisis, which melts from 1979 to 2050 on hover.',
    credits:
      'Fungal by Hjalmar Nordwall (Bitstream Vera licence); Climate Crisis by Daniel Coull and Eino Korkala for Helsingin Sanomat (OFL), via Google Fonts.',
    Demo: FungalMessy,
  },
  {
    id: 'type-fast-paced',
    name: 'Fast-paced, in a hurry',
    lens: 'Type play',
    note: 'Just after load, “fast-paced” dashes: the letters lean in one after another and snap upright. Sweep the pointer across it fast, from either side: the letters lean with your speed, tighten and smear, and brake upright when you stop. On touch, a tap reruns the dash.',
    Demo: FastPaced,
  },
  {
    id: 'type-name-sweep',
    name: 'Name sweep in the room’s light',
    lens: 'Motion',
    note: 'A band of warm light (moonlight in dark mode) crosses “Imo” once on load; hover replays it, at most every 4 s. With Corben the name fills in from 400 to 700 as the light crosses. Preview asleep (or when Imo’s phone is in Sleep Focus) to see the name dim with a z, which floats off on hover.',
    credits:
      'Corben by Vernon Adams (OFL), via Google Fonts; Bonny by Indian Type Foundry (ITF Free Font Licence), via Fontshare.',
    Demo: NameSweep,
  },
  {
    id: 'type-steve-1984',
    name: 'Steve Jobs, set tight',
    lens: 'Type play',
    note: '“Steve Jobs” in Instrument Serif Italic pulls its letters together just after load, as Apple tightened Garamond in the old ads. Hover or focus it for a small glass caption. Chips try Basteleur Moonlight and the other caption.',
    credits:
      'Instrument Serif by Rodrigo Fuenzalida and Jordan Egstad (OFL), via Google Fonts; Basteleur by Keussel (Velvetyne, OFL).',
    Demo: SteveTight,
  },
]
