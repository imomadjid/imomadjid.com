import Scritto from '@scritto/react'
import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { fujiRecipes } from '#/lib/fuji-settings'
import { glassSurface } from '#/lib/glass'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, aboutCopy, labAsset, useFontFace, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import {
  ALLO_EX,
  Chip,
  ChipRow,
  ChoiceChips,
  LAND_AT,
  axes,
  cssVars,
  registerTypeProperties,
  useCanHover,
  useDark,
  useSpringTransition,
} from '../type/shared'

const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

const glassBack = tw('absolute inset-0 -z-10 rounded-[inherit] bg-white/95 dark:bg-neutral-800/95')

/** A small static-glass caption over a word, rising from its bottom edge. */
function GlassCaption({
  shown,
  children,
  className,
  id,
}: {
  shown: boolean
  children: React.ReactNode
  className?: string
  id?: string
}) {
  const lift = useSpringTransition(swiftui.smooth, 'opacity', 'scale')
  return (
    <span
      id={id}
      role="tooltip"
      className={cn(
        'group pointer-events-none absolute bottom-full -left-2.5 isolate mb-1 [transform-origin:0%_100%] rounded-full px-2.5 py-1 text-xs leading-4 whitespace-nowrap text-neutral-500 motion-reduce:transition-opacity dark:text-neutral-400',
        shown ? 'opacity-100' : 'scale-96 opacity-0',
        className,
      )}
      style={{ transition: lift, transitionDelay: shown ? '80ms' : '0ms' }}
    >
      <span aria-hidden="true" className={glassBack} />
      <span
        aria-hidden="true"
        className={cn('absolute -z-10 rounded-[inherit]', glassSurface.rest)}
      />
      {children}
    </span>
  )
}

// ---------------------------------------------------------------------------------------------
// A lasting impression, pressed in: the words debossed into the wall, lit from the room's sun.

type Sun = { x: number; y: number }
const sunAt = (degrees: number): Sun => ({
  x: Math.cos((degrees * Math.PI) / 180),
  y: Math.sin((degrees * Math.PI) / 180),
})
// The light comes from the upper left, as the lab has no Sunlit renderer to ask.
const UPPER_LEFT = -135

const deboss = (sun: Sun, depth: number, dark: boolean) => {
  const shade = dark ? 'rgb(0 0 0 / 0.6)' : 'rgb(0 0 0 / 0.28)'
  const light = dark ? 'rgb(255 255 255 / 0.1)' : 'rgb(255 255 255 / 0.9)'
  const [x, y] = [sun.x * depth, sun.y * depth].map((value) => Number(value.toFixed(2)))
  // The groove's wall facing the sun is in shade; the one facing away catches the light.
  return `${x}px ${y}px 0 ${shade}, ${-(x ?? 0)}px ${-(y ?? 0)}px 0 ${light}`
}
const raised = '0 2px 3px rgb(0 0 0 / 0.15), 0 0 0 transparent'
const PRESS_EASE = 'cubic-bezier(0.3, 1.35, 0.55, 1)'

/** A dial for where the sun is: drag the dot around, or turn it with the arrow keys. */
function SunDial({ degrees, onChange }: { degrees: number; onChange: (next: number) => void }) {
  const turn = (event: ReactPointerEvent<HTMLInputElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const angle = Math.atan2(
      event.clientY - (box.top + box.height / 2),
      event.clientX - (box.left + box.width / 2),
    )
    onChange(Math.round((angle * 180) / Math.PI))
  }
  const sun = sunAt(degrees)
  return (
    <span className="relative inline-block size-6">
      {/* The keyboard turns a native range under the dial; the pointer drags the dial itself. */}
      <input
        type="range"
        min={-180}
        max={180}
        step={15}
        value={degrees}
        aria-label="Where the sun is, in degrees"
        className="peer absolute inset-0 cursor-grab appearance-none opacity-0"
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          turn(event)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) turn(event)
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full border border-neutral-500/25 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring"
      >
        <span className="absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full bg-neutral-500/40" />
        <span
          className="absolute size-2 -translate-1/2 rounded-full bg-amber-400 shadow-[0_0_6px_oklch(0.85_0.15_80)]"
          style={{ left: `${50 + sun.x * 34}%`, top: `${50 + sun.y * 34}%` }}
        />
      </span>
    </span>
  )
}

const pressPhrases = ['lasting impression', 'impression'] as const
type PressPhrase = (typeof pressPhrases)[number]
const pressFaces = ['Allo 600', 'Young Serif'] as const
type PressFace = (typeof pressFaces)[number]

function Letterpress() {
  useGoogleFonts('Young Serif')
  const reduced = useReducedMotion()
  const dark = useDark()
  const canHover = useCanHover()
  const [phrase, setPhrase] = useState<PressPhrase>('lasting impression')
  const [face, setFace] = useState<PressFace>('Allo 600')
  const [degrees, setDegrees] = useState(UPPER_LEFT)
  const [stamped, setStamped] = useState(Boolean(reduced))
  const [deep, setDeep] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const settle = useSpringTransition(
    swiftui.smooth,
    'text-shadow',
    'font-variation-settings',
    'letter-spacing',
  )
  const sun = sunAt(degrees)
  const shadow = deboss(sun, deep ? 1.5 : 1, dark)

  const press = (lift: boolean) => {
    const el = ref.current
    if (!el || reduced) return
    const frames: Keyframe[] = [
      ...(lift ? [{ scale: 1, textShadow: shadow, offset: 0 }] : []),
      { scale: 1.04, textShadow: raised, offset: lift ? 120 / 640 : 0, easing: PRESS_EASE },
      { scale: 1, textShadow: shadow, offset: 1 },
    ]
    el.animate(frames, { duration: lift ? 640 : 520, easing: 'linear' })
  }

  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => {
      setStamped(true)
      press(false)
    }, LAND_AT)
    return () => window.clearTimeout(timer)
    // Stamped once as the demo lands.
    // eslint-disable-next-line react/exhaustive-deps
  }, [reduced])

  const [before, after] = split(aboutCopy.taste, phrase)
  return (
    <div>
      <Para>
        {before}
        <button
          ref={ref}
          type="button"
          aria-label={`${phrase}, pressed into the page. Click to stamp it again`}
          className="inline-block cursor-pointer rounded-sm text-[color-mix(in_oklch,var(--color-neutral-600)_70%,var(--color-neutral-400))] outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-[color-mix(in_oklch,var(--color-neutral-400)_75%,var(--color-neutral-600))]"
          style={{
            fontFamily: face === 'Young Serif' ? "'Young Serif', serif" : undefined,
            fontSizeAdjust: face === 'Young Serif' ? `ex-height ${ALLO_EX}` : undefined,
            fontVariationSettings:
              face === 'Allo 600' ? axes({ wght: deep ? 700 : 600 }) : undefined,
            // Heavier as ink spreads under pressure, tracked in so the line doesn't move.
            letterSpacing: deep && face === 'Allo 600' ? '-0.012em' : '0em',
            textShadow: stamped ? shadow : undefined,
            transition: settle,
          }}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setDeep(true)
          }}
          onPointerLeave={() => setDeep(false)}
          onClick={() => {
            press(true)
            // The tap lands with the press, as the letters meet the page.
            window.setTimeout(() => play('tap'), reduced ? 0 : 260)
          }}
        >
          {phrase}
        </button>
        {after}
      </Para>
      <ChipRow label="Sun">
        <SunDial degrees={degrees} onChange={setDegrees} />
        <Chip onClick={() => setDegrees(UPPER_LEFT)}>upper left</Chip>
      </ChipRow>
      <ChoiceChips label="Words" options={pressPhrases} value={phrase} onChange={setPhrase} />
      <ChoiceChips label="Face" options={pressFaces} value={face} onChange={setFace} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Glow-in-the-dark impression: phosphorescent ink that charges in light mode and glows at night.

const CHARGE_TAU = 20
const GLOW_HALF_LIFE = 8
const AFTERGLOW = 0.05
const glow = { charge: 0, last: 0 }
const glowListeners = new Set<() => void>()
let glowTimer = 0
const tickGlow = () => {
  const now = performance.now()
  const dt = glow.last ? (now - glow.last) / 1000 : 0
  glow.last = now
  if (document.visibilityState !== 'visible') return
  const before = glow.charge
  if (document.documentElement.classList.contains('dark')) {
    if (glow.charge > AFTERGLOW)
      glow.charge = AFTERGLOW + (glow.charge - AFTERGLOW) * 2 ** (-dt / GLOW_HALF_LIFE)
  } else glow.charge += (1 - glow.charge) * (1 - Math.exp(-dt / CHARGE_TAU))
  if (Math.abs(glow.charge - before) > 1e-4) for (const listener of glowListeners) listener()
}
const subscribeGlow = (listener: () => void) => {
  glowListeners.add(listener)
  if (!glowTimer) {
    glow.last = performance.now()
    glowTimer = window.setInterval(tickGlow, 250)
  }
  return () => {
    glowListeners.delete(listener)
    if (glowListeners.size) return
    window.clearInterval(glowTimer)
    glowTimer = 0
  }
}
const setCharge = (charge: number) => {
  glow.charge = charge
  for (const listener of glowListeners) listener()
}
const useCharge = () =>
  useSyncExternalStore(
    subscribeGlow,
    () => glow.charge,
    () => 0,
  )

const GLOW = 'oklch(0.9 0.12 165)'

function GlowImpression() {
  useGoogleFonts('Caveat:wght@400..700')
  const charge = useCharge()
  const dark = useDark()
  const canHover = useCanHover()
  const [hovered, setHovered] = useState(false)
  const share = Math.round(charge * 100)
  const style = dark
    ? {
        color: `color-mix(in oklch, var(--color-neutral-400), ${GLOW} ${share}%)`,
        textShadow: `0 0 2px color-mix(in oklch, ${GLOW} ${50 * charge}%, transparent), 0 0 10px color-mix(in oklch, ${GLOW} ${20 * charge}%, transparent)`,
      }
    : { color: 'color-mix(in oklch, var(--color-neutral-600) 85%, oklch(0.6 0.1 160))' }

  const [before, after] = split(aboutCopy.taste, 'lasting impression')
  return (
    <div>
      <Para>
        {before}
        <span
          className="relative transition-[color,text-shadow] duration-250 ease-linear"
          style={style}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setHovered(true)
          }}
          onPointerLeave={() => setHovered(false)}
        >
          lasting impression
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 -rotate-2 text-lg leading-none whitespace-nowrap transition-[opacity,translate] duration-300 [text-shadow:0_0_3px_var(--color-neutral-900),0_0_6px_var(--color-neutral-900),0_0_10px_var(--color-neutral-900)]',
              hovered && dark ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0',
            )}
            style={{
              fontFamily: "'Caveat', cursive",
              color: `color-mix(in oklch, ${GLOW} 70%, var(--color-neutral-400))`,
            }}
          >
            charged by the light
          </span>
        </span>
        {after}
      </Para>
      <ChipRow label="Ink">
        <Chip onClick={() => setCharge(1)}>charge it</Chip>
        <Chip onClick={() => setCharge(0)}>drain it</Chip>
        <span className="ml-2 font-medium text-neutral-400 tabular-nums dark:text-neutral-500">
          charge {share}%
        </span>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Anodised aluminium "Steve Jobs": the name machined in metal, a sheen rolling across it.

const metalTones = tw(
  '[--metal-band:rgb(255_255_255/0.5)] [--metal-hi:oklch(0.62_0_0)] [--metal-line:rgb(0_0_0/0.08)] [--metal-lo:oklch(0.5_0_0)] dark:[--metal-band:rgb(255_255_255/0.35)] dark:[--metal-hi:oklch(0.82_0_0)] dark:[--metal-line:rgb(0_0_0/0.1)] dark:[--metal-lo:oklch(0.7_0_0)]',
)
const metal = [
  'linear-gradient(100deg, transparent calc(var(--type-band) - 12%), var(--metal-band) var(--type-band), transparent calc(var(--type-band) + 12%))',
  // Brushed: hairlines along the stroke, over a slope of light from the top.
  'repeating-linear-gradient(0deg, var(--metal-line) 0 0.5px, transparent 0.5px 1px)',
  'linear-gradient(180deg, var(--metal-hi), var(--metal-lo))',
].join(', ')

type IosOrientation = { requestPermission?: () => Promise<'granted' | 'denied'> }

function AnodisedSteve() {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const ref = useRef<HTMLButtonElement>(null)
  const band = useMotionValue(-20)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    registerTypeProperties()
    const el = ref.current
    if (!el) return
    const unsubscribe = band.on('change', (value) =>
      el.style.setProperty('--type-band', `${value}%`),
    )
    if (reduced) {
      band.set(35)
      return unsubscribe
    }
    // One sheen pass as the paragraph lands, as light rolls across a MacBook lid.
    const timer = window.setTimeout(() => {
      void animate(band, [-20, 120], { duration: 0.9, ease: [0.45, 0, 0.55, 1] })
    }, LAND_AT)
    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [band, reduced])

  // On a phone, tilting it rolls the band across.
  const [tilting, setTilting] = useState(false)
  useEffect(() => {
    if (!tilting || reduced) return
    const onTilt = (event: DeviceOrientationEvent) => {
      const gamma = Math.max(-30, Math.min(30, event.gamma ?? 0))
      void animate(band, 50 + (gamma / 30) * 60, toMotion(spring(0.3)))
    }
    window.addEventListener('deviceorientation', onTilt)
    return () => window.removeEventListener('deviceorientation', onTilt)
  }, [band, reduced, tilting])

  const askTilt = async () => {
    // SAFETY: Safari on iOS adds requestPermission to the constructor; elsewhere it is missing,
    // which the optional property allows.
    const motionApi = DeviceOrientationEvent as typeof DeviceOrientationEvent & IosOrientation
    if (motionApi.requestPermission) {
      const answer = await motionApi.requestPermission().catch(() => 'denied' as const)
      if (answer !== 'granted') return
    }
    setTilting(true)
  }

  const follow = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (reduced || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * 100
    void animate(band, x, toMotion(spring(0.3)))
  }

  const [before, after] = split(aboutCopy.academy, 'Steve Jobs')
  return (
    <div>
      <Para>
        {before}
        <button
          ref={ref}
          type="button"
          aria-describedby="type-anodised-caption"
          className={cn(
            'relative inline-block cursor-default rounded-sm bg-clip-text text-transparent outline-offset-2 [--type-band:-20%] [-webkit-text-stroke:0.5px_color-mix(in_oklch,var(--color-neutral-500)_30%,transparent)] focus-visible:outline-2 focus-visible:outline-focus-ring',
            metalTones,
          )}
          style={{ backgroundImage: metal, fontVariationSettings: axes({ wght: 600 }) }}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') setShown(true)
            follow(event)
          }}
          onPointerMove={follow}
          onPointerLeave={(event) => {
            setShown(false)
            if (!reduced && event.pointerType === 'mouse')
              void animate(band, 120, toMotion(spring(0.5)))
          }}
          onFocus={() => setShown(true)}
          onBlur={() => setShown(false)}
          onClick={() => {
            if (!canHover) void askTilt()
          }}
        >
          Steve Jobs
          <GlassCaption id="type-anodised-caption" shown={shown}>
            <span className="text-neutral-500 [-webkit-text-stroke:0] dark:text-neutral-400">
              one more thing…
            </span>
          </GlassCaption>
        </button>
        {after}
      </Para>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Risograph misregistration on "messy world of tech": two inks a hair apart, tidied on hover.

// Riso tooth: fine noise thresholded so about one speck in fifteen drops out of the ink.
const grain = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='1.8' numOctaves='2' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  16 0 0 0 -4.9'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`
const risoTones = tw(
  '[--riso-blue:oklch(0.5_0.17_260)] [--riso-pink:oklch(0.7_0.2_0)] [--riso-tidy:color-mix(in_oklch,var(--color-neutral-900)_92%,oklch(0.45_0.15_290))] dark:[--riso-blue:oklch(0.75_0.12_260)] dark:[--riso-pink:oklch(0.75_0.17_0)] dark:[--riso-tidy:var(--color-neutral-100)]',
)
const REST = { x: 1.2, y: 0.8 }

function RisoMessy() {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const x = useMotionValue(reduced ? REST.x : 0.6)
  const y = useMotionValue(reduced ? REST.y : 0.4)
  const [tidy, setTidy] = useState(false)
  const fade = '0.45s cubic-bezier(0.2, 0.7, 0.3, 1)'

  useEffect(() => {
    registerTypeProperties()
    if (reduced) return
    // The two drums land a pixel apart and drift out to where this print sits.
    const timer = window.setTimeout(() => {
      void animate(x, REST.x, { duration: 0.6, ease: 'easeOut' })
      void animate(y, REST.y, { duration: 0.6, ease: 'easeOut' })
    }, LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced, x, y])

  const register = (next: boolean) => {
    setTidy(next)
    const to = next ? { x: 0, y: 0 } : REST
    const motion = next ? toMotion(swiftui.smooth) : toMotion(swiftui.bouncy)
    if (reduced) {
      x.set(to.x)
      y.set(to.y)
      return
    }
    void animate(x, to.x, motion)
    void animate(y, to.y, motion)
  }

  const ink = (front: boolean) => ({
    color: tidy ? 'var(--riso-tidy)' : front ? 'var(--riso-blue)' : 'var(--riso-pink)',
    maskImage: `${grain}, linear-gradient(var(--type-solid), var(--type-solid))`,
    maskSize: '96px 96px, 100% 100%',
    transition: reduced ? 'none' : `color ${fade}, --type-solid ${fade}`,
  })

  const [before, after] = split(aboutCopy.intro, 'messy world of tech')
  return (
    <div>
      <Lead>
        {before}
        <span
          className={cn('isolate', risoTones)}
          style={{ ...cssVars({ '--type-solid': tidy ? 'black' : 'transparent' }) }}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') register(true)
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') register(false)
          }}
          onPointerUp={(event) => {
            if (event.pointerType !== 'mouse') register(!tidy)
          }}
        >
          {'messy world of tech'.split(' ').map((word, index) => (
            <span key={word}>
              {index > 0 && ' '}
              <span className="inline-grid [&>*]:[grid-area:1/1]">
                <motion.span aria-hidden="true" style={{ ...ink(false), x, y }}>
                  {word}
                </motion.span>
                <span className="mix-blend-multiply dark:mix-blend-screen" style={ink(true)}>
                  {word}
                </span>
              </span>
            </span>
          ))}
        </span>
        {after}
      </Lead>
      <ChipRow label="Print">
        <Chip pressed={tidy} onClick={() => register(!tidy)}>
          {tidy ? 'mess it up' : 'tidy it'}
        </Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Three inks: design, engineering and product each in its own ink, and "design engineer" in two.

const inkTones = tw(
  '[--ink-base:var(--color-neutral-900)] [--ink-design:oklch(0.6_0.15_35)] [--ink-engineering:oklch(0.56_0.13_250)] [--ink-product:oklch(0.62_0.13_150)] [--ink-sink:var(--color-neutral-400)] dark:[--ink-base:var(--color-neutral-100)] dark:[--ink-design:oklch(0.8_0.1_35)] dark:[--ink-engineering:oklch(0.8_0.1_250)] dark:[--ink-product:oklch(0.8_0.1_150)] dark:[--ink-sink:var(--color-neutral-500)]',
)
const inkWords = ['design', 'engineering', 'product'] as const
type InkWord = (typeof inkWords)[number] | 'design engineer'
const inkButton = tw(
  'relative cursor-default rounded-sm bg-clip-text text-transparent outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring',
)

function ThreeInks() {
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [inked, setInked] = useState(reduced ? 4 : 0)
  const [lit, setLit] = useState<InkWord | null>(null)

  useEffect(() => {
    registerTypeProperties()
    if (reduced) return
    const timers = [0, 1, 2, 3].map((index) =>
      window.setTimeout(() => setInked(index + 1), LAND_AT + index * 120),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced])

  const colour = (word: (typeof inkWords)[number]) => {
    const full = `var(--ink-${word})`
    if (lit === null) return `color-mix(in oklch, var(--ink-base) 65%, ${full})`
    if (lit === word || (lit === 'design engineer' && word !== 'product')) return full
    return 'var(--ink-sink)'
  }
  const wipe = (index: number) => ({
    ...cssVars({ '--type-ink': index < inked ? '100%' : '0%' }),
    transition: reduced
      ? 'none'
      : '--type-ink 420ms cubic-bezier(0.2, 0.7, 0.3, 1), --type-color 350ms ease',
  })
  const handlers = (word: InkWord) => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (canHover && event.pointerType === 'mouse') setLit(word)
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse') setLit(null)
    },
    onFocus: () => setLit(word),
    onBlur: () => setLit(null),
    // A tap lights a word and holds it until the next tap.
    onClick: () => {
      if (!canHover) setLit(lit === word ? null : word)
    },
  })

  const word = (name: (typeof inkWords)[number], index: number) => (
    <button
      type="button"
      aria-pressed={lit === name}
      className={inkButton}
      style={{
        ...wipe(index),
        ...cssVars({ '--type-color': colour(name) }),
        backgroundImage:
          'linear-gradient(90deg, var(--type-color) var(--type-ink), var(--ink-base) var(--type-ink))',
      }}
      {...handlers(name)}
    >
      {name}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 bottom-[0.08em] h-[1.5px] origin-left rounded-full transition-[scale] duration-350 ease-[cubic-bezier(0.2,0.7,0.3,1)] motion-reduce:transition-none',
          lit === name ? 'scale-x-100' : 'scale-x-0',
        )}
        style={{ backgroundColor: `var(--ink-${name})` }}
      />
    </button>
  )

  const both = lit === 'design engineer'
  const [before] = split(aboutCopy.intro, 'design, engineering')
  return (
    <div>
      <Lead className={inkTones}>
        {before}
        {word('design', 0)}, {word('engineering', 1)}, and {word('product', 2)} makes me worthy of
        being called a{' '}
        <button
          type="button"
          aria-pressed={both}
          className={inkButton}
          style={{
            ...wipe(3),
            ...cssVars({
              '--ink-from': both
                ? 'var(--ink-design)'
                : lit === null
                  ? 'color-mix(in oklch, var(--ink-base) 65%, var(--ink-design))'
                  : 'var(--ink-sink)',
              '--ink-to': both
                ? 'var(--ink-engineering)'
                : lit === null
                  ? 'color-mix(in oklch, var(--ink-base) 65%, var(--ink-engineering))'
                  : 'var(--ink-sink)',
            }),
            backgroundImage:
              'linear-gradient(90deg, transparent var(--type-ink), var(--ink-base) var(--type-ink)), linear-gradient(90deg, var(--ink-from) 38%, var(--ink-to) 62%)',
          }}
          {...handlers('design engineer')}
        >
          design engineer
        </button>
        .
      </Lead>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// "how" leans in: a synthetic oblique and a pen flick under it, as if the reader leaned closer.

const PEN = 'M1 5.2 C 9 6.4, 24 6.6, 34 5 C 37 4.4, 38.6 3.2, 39.4 1.2'
const PEN_TWICE = 'M3 7.4 C 11 8.1, 23 8.2, 33 7.2'
const leanFaces = ['Allo oblique', 'Fraunces on hover'] as const
type LeanFace = (typeof leanFaces)[number]

function HowLeans() {
  useGoogleFonts(
    'Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,0..100,0..1;1,9..144,100..900,0..100,0..1',
  )
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [face, setFace] = useState<LeanFace>('Allo oblique')
  const skew = useMotionValue(reduced ? -9 : 0)
  const weight = useMotionValue(reduced ? 560 : 400)
  const transform = useTransform(skew, (value) => `skewX(${value}deg)`)
  const settings = useTransform(weight, (value) => axes({ wght: value }))
  const [drawn, setDrawn] = useState(Boolean(reduced))
  const [twice, setTwice] = useState(false)
  const morph = useSpringTransition(spring(0.4), 'font-variation-settings')

  useEffect(() => {
    if (reduced) return
    const timers = [
      window.setTimeout(() => {
        void animate(skew, -9, toMotion(swiftui.snappy))
        void animate(weight, 560, toMotion(swiftui.snappy))
      }, LAND_AT),
      window.setTimeout(() => setDrawn(true), LAND_AT + 240),
    ]
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [reduced, skew, weight])

  const fraunces = face === 'Fraunces on hover' && twice
  const onEnter = () => {
    setTwice(true)
    if (reduced) return
    void animate(skew, -14, toMotion(spring(0.16))).then(() => {
      void animate(skew, -9, toMotion(swiftui.bouncy))
    })
  }
  const line = (path: string, shown: boolean, faint: boolean, delay: number) => (
    <path
      d={path}
      pathLength={1}
      fill="none"
      stroke="currentColor"
      strokeWidth={faint ? 1 : 1.3}
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
      strokeDasharray="1 1"
      className={cn(faint && 'opacity-60')}
      style={{
        strokeDashoffset: shown ? 0 : 1,
        opacity: faint && !shown ? 0 : undefined,
        transition: reduced
          ? 'none'
          : shown
            ? `stroke-dashoffset 350ms cubic-bezier(0.3, 0.1, 0.6, 1) ${delay}ms, opacity 150ms`
            : 'opacity 250ms ease, stroke-dashoffset 0s 250ms',
      }}
    />
  )

  const [before, rest] = split(aboutCopy.taste, 'how to make')
  const after = ` to make${rest}`
  return (
    <div>
      <Para>
        {before}
        <span
          className="relative mr-[0.05em] inline-block text-neutral-900 dark:text-neutral-100"
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') onEnter()
          }}
          onPointerLeave={() => setTwice(false)}
        >
          <motion.span
            className="inline-block [transform-origin:50%_72%]"
            style={
              fraunces
                ? {
                    fontFamily: "'Fraunces', serif",
                    fontStyle: 'italic',
                    fontSizeAdjust: `ex-height ${ALLO_EX}`,
                    fontVariationSettings: axes({ wght: 500, SOFT: 100, WONK: 1, opsz: 14 }),
                    transition: morph,
                  }
                : { transform, fontVariationSettings: settings }
            }
          >
            how
          </motion.span>
          <svg
            aria-hidden="true"
            viewBox="0 0 40 9"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-[0.02em] -left-[0.08em] h-[0.5em] w-[calc(100%+0.2em)] overflow-visible text-neutral-400 dark:text-neutral-600"
          >
            {line(PEN, drawn, false, 0)}
            {line(PEN_TWICE, twice, true, 60)}
          </svg>
        </span>
        {after}
      </Para>
      <ChoiceChips label="Hover" options={leanFaces} value={face} onChange={setFace} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Grade the ink with a film recipe: a contact-sheet strip after "taste" tints the prose.

const departure = { display: 'swap' } satisfies FontFaceDescriptors
type Grade = {
  name: string
  swatch: string
  hue: number
  /** The body's and the lead's chroma. */
  chroma: [number, number]
  /** The body's and the lead's lightness in light mode; dark mode uses 0.72 and 0.92. */
  light: [number, number]
}
// Eyeballed readings of each film look, not data from the recipes: tune them with Imo.
const looks: Grade[] = [
  {
    name: 'Summer Chrome',
    swatch: 'oklch(0.72 0.12 220)',
    hue: 240,
    chroma: [0.02, 0.03],
    light: [0.48, 0.22],
  },
  {
    name: 'Kodak Portra 400 v2',
    swatch: 'oklch(0.8 0.06 50)',
    hue: 45,
    chroma: [0.02, 0.025],
    light: [0.52, 0.28],
  },
  {
    name: "Reggie's Portra",
    swatch: 'oklch(0.78 0.07 20)',
    hue: 12,
    chroma: [0.025, 0.03],
    light: [0.52, 0.28],
  },
  {
    name: 'Terracotta Sun',
    swatch: 'oklch(0.62 0.12 45)',
    hue: 45,
    chroma: [0.03, 0.04],
    light: [0.5, 0.3],
  },
]
// In the order fuji-settings lists the recipes, each with its look.
const grades = fujiRecipes.flatMap((recipe) => looks.filter((look) => look.name === recipe.name))

function FilmGrade() {
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), departure)
  const reduced = useReducedMotion()
  const canHover = useCanHover()
  const [active, setActive] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const developed = useAfterLand(reduced)
  const shown = preview ?? active
  const grade = grades.find((look) => look.name === shown)

  const vars = grade
    ? cssVars({
        '--grade-body-l': `oklch(${grade.light[0]} ${grade.chroma[0]} ${grade.hue})`,
        '--grade-lead-l': `oklch(${grade.light[1]} ${grade.chroma[1]} ${grade.hue})`,
        '--grade-body-d': `oklch(0.72 ${grade.chroma[0]} ${grade.hue})`,
        '--grade-lead-d': `oklch(0.92 ${grade.chroma[1]} ${grade.hue})`,
      })
    : undefined
  const pick = (name: string) => {
    const next = active === name ? null : name
    setActive(next)
    setPreview(null)
    play('select', { direction: next ? 'forward' : 'back' })
  }

  const [before, after] = split(aboutCopy.taste, 'taste')
  return (
    <div
      className="[--grade-body:var(--grade-body-l,var(--color-neutral-600))] [--grade-lead:var(--grade-lead-l,var(--color-neutral-900))] dark:[--grade-body:var(--grade-body-d,var(--color-neutral-400))] dark:[--grade-lead:var(--grade-lead-d,var(--color-neutral-100))]"
      style={vars}
    >
      <div className="space-y-8 [&_p]:transition-colors [&_p]:duration-350 [&_p]:ease-in-out">
        <Lead className="text-(--grade-lead) dark:text-(--grade-lead)">{aboutCopy.intro}</Lead>
        <Para className="text-(--grade-body)">
          {before}taste{' '}
          <span className="relative inline-flex items-center align-[-0.1em] whitespace-nowrap">
            <span
              className="inline-flex h-[14px] items-center gap-px rounded-[4px] border-[0.5px] border-neutral-500/35 bg-white/60 px-[2px] dark:bg-neutral-900/60"
              onPointerLeave={() => setPreview(null)}
            >
              {grades.map(({ name, swatch }, index) => {
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    aria-pressed={active === name}
                    className={cn(
                      'h-[9px] w-[7.5px] rounded-[1.5px] outline-offset-1 transition-[background-color,box-shadow] duration-300 ease-out focus-visible:outline-2 focus-visible:outline-focus-ring',
                      active === name && 'shadow-[0_0_0_1px_var(--grade-lead)]',
                    )}
                    style={{
                      backgroundColor: developed ? swatch : 'var(--color-neutral-200)',
                      transitionDelay: developed ? `${index * 80}ms, 0ms` : '0ms',
                    }}
                    onPointerEnter={(event) => {
                      if (canHover && event.pointerType === 'mouse') setPreview(name)
                    }}
                    onClick={() => pick(name)}
                  />
                )
              })}
            </span>
            <span
              aria-live="polite"
              // Captioned over the strip, as a contact sheet's edge print is, so the name coming
              // and going never reflows the paragraph.
              className="pointer-events-none absolute bottom-full left-0 mb-[3px] w-max text-[9px] leading-none tracking-wide whitespace-nowrap text-neutral-500 uppercase dark:text-neutral-400"
              style={{ fontFamily: "'Departure Mono', monospace" }}
            >
              <Scritto value={shown ?? ''} trend={1} bounce animated={!reduced} />
            </span>
          </span>
          {after}
        </Para>
      </div>
    </div>
  )
}

/** True once the paragraph has landed (at once with reduced motion). */
function useAfterLand(reduced: boolean | null) {
  const [landed, setLanded] = useState(Boolean(reduced))
  useEffect(() => {
    if (reduced) return
    const timer = window.setTimeout(() => setLanded(true), LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])
  return landed
}

export const concepts: InlineConcept[] = [
  {
    id: 'type-letterpress',
    name: 'A lasting impression, pressed in',
    lens: 'Type play',
    note: '“lasting impression” is stamped into the wall just after load, as the footer’s postmarks are, and stays debossed, its shade and highlight set by where the sun is. Drag the sun dial to turn the light; hover presses it deeper; click to stamp it again. Chips try “impression” alone and Young Serif.',
    credits: 'Young Serif by Bastien Sozeau (OFL), via Google Fonts.',
    Demo: Letterpress,
  },
  {
    id: 'type-glow-impression',
    name: 'Glow-in-the-dark impression',
    lens: 'Colour & material',
    note: '“lasting impression” is printed in phosphorescent ink. Sit in light mode a while (it charges with a 20 s time constant, readout below), then switch to dark: it glows pale green and fades over a few half-lives of 8 s to a faint afterglow. Arriving in dark it has no charge. “charge it” skips the wait; hover it in dark for a note.',
    credits: 'Caveat by Impallari Type (OFL), via Google Fonts.',
    Demo: GlowImpression,
  },
  {
    id: 'type-anodised-steve',
    name: 'Anodised aluminium “Steve Jobs”',
    lens: 'Colour & material',
    note: '“Steve Jobs” is machined graphite aluminium (silver at night): a fine brushed texture under a broad specular band that rolls across once on load. Move the pointer along it and the band follows; on a phone, tap it and tilt. A small glass caption reads “one more thing…”.',
    Demo: AnodisedSteve,
  },
  {
    id: 'type-riso-messy',
    name: 'Risograph misregistration on “messy”',
    lens: 'Colour & material',
    note: '“messy world of tech” is printed in two riso inks, fluorescent pink and blue, a hair out of register with ink tooth. Hover (or tap) to tidy it: the pink springs into register, both inks become one deep ink and the grain fills in; leave and it slips back out.',
    Demo: RisoMessy,
  },
  {
    id: 'type-three-inks',
    name: 'Three inks: design, engineering, product',
    lens: 'Colour & material',
    note: 'Just after load each discipline’s ink wipes in: terracotta, blueprint and leaf, close to grey, and “design engineer” blends the first two. Hover a word (or tap it) to bring its ink to full colour with an underline while the others sink; “design engineer” lights both.',
    Demo: ThreeInks,
  },
  {
    id: 'type-how-leans',
    name: '“how” leans in',
    lens: 'Motion',
    note: 'Just after load “how” leans into a synthetic oblique at Allo 560 and a pen flick draws under it. Hover to lean it further, which springs back, and underline it a second time. The chip morphs it into soft, wonky Fraunces Italic on hover instead.',
    credits: 'Fraunces by Undercase Type (OFL), via Google Fonts.',
    Demo: HowLeans,
  },
  {
    id: 'type-film-grade',
    name: 'Grade the ink with a film recipe',
    lens: 'Colour & material',
    note: 'After “taste” a contact-sheet strip develops four swatches, one per recipe Imo shoots. Hover a swatch to preview its grade on the prose, click to apply it (the name rolls in over it), click again to go back to neutral.',
    needs:
      'The swatch and ink hues are an eyeballed reading of each film look, not data from the recipes; tune them with Imo.',
    credits: 'Departure Mono by Helena Zhang (OFL); Scritto.',
    Demo: FilmGrade,
  },
]
