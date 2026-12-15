import { play } from 'cuelume'
import {
  animate,
  motion,
  type MotionStyle,
  useDragControls,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, companyLogos, labAsset, useFontFace, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
import { PeelArt, localPoint } from '../stickers/peel'
import {
  Chip,
  ChipRow,
  ChoiceChips,
  LAND_AT,
  readPoint,
  stickerSrc,
  useAfter,
  useFinePointer,
  useSessionState,
  writePoint,
} from '../stickers/shared'
import { shade } from '../stickers/sticker'

const academyHref = 'https://developer.apple.com/academies/'
const academyRest =
  ', where I learned to build native experiences for the Apple ecosystem alongside world-class developers and mentors, in an environment even Steve Jobs would love.'

// ---------------------------------------------------------------------------------------------
// Laptop-lid company stickers: the company pills as vinyl, stuck on at a tilt.

const pillRest =
  '0px 0px 0px 2px rgba(255, 255, 255, 1), 0px 0px 0px 2.5px rgba(0, 0, 0, 0.07), 0px 1.5px 2px rgba(0, 0, 0, 0.16)'
const pillLifted =
  '0px 0px 0px 2px rgba(255, 255, 255, 1), 0px 0px 0px 2.5px rgba(0, 0, 0, 0.05), 0px 4px 8px rgba(0, 0, 0, 0.16)'
const holoFace = `conic-gradient(from 200deg at 30% 50%, ${[0, 60, 120, 180, 240, 300, 360]
  .map((hue) => `color-mix(in oklch, white 85%, oklch(0.75 0.17 ${hue}))`)
  .join(', ')})`
// The glint: a soft rainbow-edged band, so it shows on a white face too.
const glint = tw(
  'pointer-events-none absolute inset-y-0 left-0 w-[30%] -translate-x-full bg-[linear-gradient(105deg,transparent_10%,oklch(0.92_0.06_250/0.55)_35%,rgb(255_255_255/0.9)_50%,oklch(0.93_0.07_70/0.55)_65%,transparent_90%)] group-hover:animate-[stickers-glint_450ms_ease-out]',
)

function VinylPill({
  href,
  logo,
  tilt,
  index,
  holo,
  children,
}: {
  href: string
  logo: string
  tilt: number
  index: number
  holo: boolean
  children: ReactNode
}) {
  const reduced = useReducedMotion() ?? false
  const tilted = useAfter(LAND_AT + index * 120)
  return (
    <motion.a
      href={href}
      className="group relative isolate inline-block h-7 rounded-full px-2.5 py-1.5 leading-none font-medium whitespace-nowrap text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
      initial={{ rotate: reduced ? tilt : 0, scale: 1, boxShadow: pillRest }}
      animate={{ rotate: tilted || reduced ? tilt : 0, scale: 1, boxShadow: pillRest }}
      transition={toMotion(spring(0.5, 0.2))}
      whileHover={{
        rotate: 0,
        scale: 1.04,
        boxShadow: pillLifted,
        transition: toMotion(spring(0.3, 0.15)),
      }}
      whileTap={{ scale: 0.97, transition: toMotion(swiftui.interactive) }}
      onTapStart={() => play('tap')}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit] bg-neutral-50"
        style={holo ? { backgroundImage: holoFace } : undefined}
      >
        <span className={cn(glint, holo && 'mix-blend-soft-light')} />
      </span>
      <img
        src={logo}
        alt=""
        width={16}
        height={16}
        className="mr-1.5 inline-block size-4 object-contain align-[-0.125em]"
      />
      {children}
    </motion.a>
  )
}

function CompanyVinyl() {
  const [finish, setFinish] = useState<'matte' | 'holo'>('matte')
  const holo = finish === 'holo'
  return (
    <div className="space-y-8">
      <Para>
        I’m a software engineer at{' '}
        <VinylPill
          href="https://docdraft.ai"
          logo={companyLogos.docdraft}
          tilt={-3}
          index={0}
          holo={holo}
        >
          DocDraft
        </VinylPill>
        , building experiences that help Americans through high-stress, anxious legal situations.
        Before that, I was a UX engineer at{' '}
        <VinylPill
          href="https://meeting.ai"
          logo={companyLogos.meetingAi}
          tilt={2}
          index={1}
          holo={holo}
        >
          Meeting.ai
        </VinylPill>
        , where I designed and built apps across web and mobile that use AI before, during, and
        after meetings.
      </Para>
      <Para>
        I was lucky enough to get selected for the{' '}
        <VinylPill href={academyHref} logo={companyLogos.apple} tilt={-1.5} index={2} holo={holo}>
          Apple Developer Academy
        </VinylPill>
        {academyRest}
      </Para>
      <ChoiceChips
        label="Finish"
        options={['matte', 'holo'] as const}
        value={finish}
        onChange={setFinish}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Apple and cap stickers on the Academy pill's corner. The cap can be tossed.

const CAP_REST = -10
const capShadow = (height: number) =>
  `${shade(1.5 + height * 0.04, 2 + height * 0.06, Math.max(0.06, 0.2 - height * 0.006))}`

function AcademyCorner() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const apple = useAfter(LAND_AT)
  const capIn = useAfter(LAND_AT + 90)
  const [fanned, setFanned] = useState(false)
  const capX = useMotionValue(0)
  const capY = useMotionValue(0)
  const capRotate = useMotionValue(CAP_REST)
  const capScale = useMotionValue(1)
  const capFilter = useMotionValue(capShadow(0))
  const flying = useRef(false)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const toss = () => {
    if (flying.current) return
    if (reduced) {
      void animate(capRotate, [CAP_REST, CAP_REST + 6, CAP_REST], { duration: 0.4 })
      play('tap')
      return
    }
    flying.current = true
    play('open')
    // A thrown arc: up at 320 px/s against 1500 px/s² of gravity, two turns, a little drift.
    const v = 320
    const g = 1500
    const flight = (2 * v) / g
    const drift = Math.random() < 0.5 ? -7 : 7
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(flight, (now - start) / 1000)
      const p = t / flight
      const height = v * t - (g * t * t) / 2
      capY.set(-height)
      capX.set(drift * Math.sin(Math.PI * p))
      capRotate.set(CAP_REST + 720 * (1 - (1 - p) ** 1.6))
      capFilter.set(capShadow(height))
      if (p < 1) {
        frame.current = requestAnimationFrame(step)
        return
      }
      flying.current = false
      capRotate.set(CAP_REST)
      capFilter.set(capShadow(0))
      play('select')
      capScale.set(0.92)
      void animate(capScale, 1, toMotion(swiftui.bouncy))
    }
    frame.current = requestAnimationFrame(step)
  }

  const fan = toMotion(swiftui.snappy)
  const slapIn = toMotion(spring(0.45, 0.25))
  const shown = (on: boolean) =>
    on || reduced
      ? { opacity: 1, scale: 1, filter: 'blur(0px)' }
      : { opacity: 0, scale: 1.25, filter: 'blur(3px)' }

  return (
    <div>
      <Para>
        I was lucky enough to get selected for the{' '}
        <span
          className="relative inline-block"
          onPointerEnter={() => fine && setFanned(true)}
          onPointerLeave={() => setFanned(false)}
        >
          <LinkButton href={academyHref} logoSrc={companyLogos.apple}>
            Apple Developer Academy
          </LinkButton>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[0.46em] -right-[0.72em] size-[1.22em]"
            initial={shown(false)}
            animate={{
              ...shown(apple),
              x: fanned ? 3 : 0,
              y: fanned ? -1 : 0,
            }}
            transition={{ default: slapIn, x: fan, y: fan }}
          >
            <img
              src={stickerSrc('red-apple')}
              alt=""
              className="size-full rotate-12 transition-[filter] duration-300 dark:brightness-[.92]"
              style={{ filter: fanned ? shade(3, 4, 0.18) : shade(1, 1.5, 0.14) }}
            />
          </motion.span>
          <motion.span
            className="absolute -top-[0.56em] right-[0.2em] size-[1.1em]"
            initial={shown(false)}
            animate={{ ...shown(capIn), x: fanned ? -3 : 0, y: fanned ? -1 : 0 }}
            transition={{ default: slapIn, x: fan, y: fan }}
          >
            <motion.button
              type="button"
              aria-label="Toss the cap"
              className="block size-full cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
              style={{ x: capX, y: capY, rotate: capRotate, scale: capScale, filter: capFilter }}
              onClick={toss}
            >
              <img
                src={stickerSrc('graduation-cap')}
                alt=""
                draggable={false}
                className="size-full dark:brightness-[.92]"
              />
            </motion.button>
          </motion.span>
        </span>
        {academyRest}
      </Para>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Peel the Apple sticker off the Academy pill and keep it.

const APPLE_UNITS = 256
const APPLE_ROTATE = -8
const APPLE_ROUND = 0.84
const noPoint = { x: 0, y: 0 }

function ApplePeelKeep() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const landed = useAfter(LAND_AT)
  const [kept, setKept] = useSessionState('apple-kept', noPoint, writePoint, readPoint)
  const away = kept.x !== 0 || kept.y !== 0
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const tiltRaw = useTransform(useVelocity(x), (v) =>
    reduced ? APPLE_ROTATE : APPLE_ROTATE + Math.max(-12, Math.min(12, v * 0.02)),
  )
  const rotate = useSpring(tiltRaw, toMotion(swiftui.interactive))
  const pullX = useMotionValue(0)
  const pullY = useMotionValue(0)
  const [lifted, setLifted] = useState(false)
  const controls = useDragControls()
  const card = useRef<HTMLElement | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const sticker = useRef<HTMLButtonElement>(null)
  const hold = useRef(0)

  useEffect(() => {
    card.current = root.current?.closest('article') ?? null
  }, [])
  // A kept sticker starts where it was left.
  useEffect(() => {
    x.set(kept.x)
    y.set(kept.y)
  }, [kept, x, y])
  // It lands with a soft tap.
  useEffect(() => {
    if (landed && !reduced) play('tap', { emphasis: 'subtle' })
  }, [landed, reduced])
  useEffect(() => () => window.clearTimeout(hold.current), [])

  const curl = (to: { x: number; y: number }) => {
    const motion = toMotion(swiftui.snappy)
    void animate(pullX, to.x, motion)
    void animate(pullY, to.y, motion)
  }
  const onHover = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!fine || lifted || reduced || !sticker.current) return
    const point = localPoint(event, sticker.current, APPLE_ROTATE, APPLE_UNITS, APPLE_UNITS)
    // Toward the middle from the corner nearest the pointer.
    const cx = point.x < APPLE_UNITS / 2 ? -1 : 1
    const cy = point.y < APPLE_UNITS / 2 ? -1 : 1
    const length = 4 * (APPLE_UNITS / 2) * APPLE_ROUND * 0.18
    curl({ x: -cx * length * Math.SQRT1_2, y: -cy * length * Math.SQRT1_2 })
  }

  const fly = (to: { x: number; y: number }) => {
    const motion = toMotion(swiftui.smooth)
    void animate(x, to.x, motion)
    void animate(y, to.y, motion).then(() => play('select'))
    setKept(to.x === 0 && to.y === 0 ? undefined : to)
  }
  const home = () => fly(noPoint)
  // Enter sends it to the margin beside the line, or home again.
  const toggle = () => {
    if (away) {
      home()
      return
    }
    const column = root.current?.getBoundingClientRect()
    const box = sticker.current?.getBoundingClientRect()
    if (!column || !box) return
    fly({ x: column.right + 40 - (box.left + box.width / 2), y: 4 })
  }

  const start = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    if (event.pointerType === 'mouse') {
      controls.start(event)
      return
    }
    // A touch has to hold a moment, so a tap on the line doesn't tear it off.
    window.clearTimeout(hold.current)
    hold.current = window.setTimeout(() => controls.start(event), 320)
  }

  const shown = landed || reduced
  return (
    <div ref={root}>
      <Para>
        I was lucky enough to get selected for the{' '}
        <span className="relative inline-block">
          <LinkButton href={academyHref} logoSrc={companyLogos.apple}>
            Apple Developer Academy
          </LinkButton>
          {/* Where it was. */}
          <button
            type="button"
            aria-label="Put the Apple sticker back"
            tabIndex={away ? 0 : -1}
            className={cn(
              'absolute -top-[0.3em] -right-[0.56em] size-[1.08em] rounded-full border border-dashed border-neutral-300 transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-focus-ring dark:border-neutral-700',
              away ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
            onDoubleClick={home}
            onClick={(event) => event.detail === 0 && home()}
          />
          <motion.button
            ref={sticker}
            type="button"
            aria-label={
              away ? 'Apple sticker, peeled off. Enter puts it back' : 'Peel off the Apple sticker'
            }
            className="absolute -top-[0.44em] -right-[0.7em] z-10 size-[1.3em] cursor-grab touch-none rounded-full select-none focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing"
            style={{ x, y, rotate }}
            initial={{ opacity: 0, scale: 1.25, filter: `blur(4px) ${shade(6, 8)}` }}
            animate={{
              opacity: shown ? 1 : 0,
              scale: !shown ? 1.25 : lifted ? 1.06 : 1,
              filter: !shown
                ? `blur(4px) ${shade(6, 8)}`
                : lifted
                  ? `blur(0px) ${shade(9, 12, 0.24)}`
                  : `blur(0px) ${shade(1.5, 2)}`,
            }}
            transition={reduced ? { duration: 0 } : toMotion(swiftui.bouncy)}
            drag
            dragListener={false}
            dragControls={controls}
            dragConstraints={card}
            dragElastic={0.12}
            dragMomentum={!reduced}
            dragTransition={{ power: 0.25, timeConstant: 220 }}
            onPointerDown={start}
            onPointerUp={() => window.clearTimeout(hold.current)}
            onPointerMove={onHover}
            onPointerLeave={() => curl(noPoint)}
            onDragStart={() => {
              setLifted(true)
              curl(noPoint)
            }}
            onDragEnd={() => setLifted(false)}
            onDragTransitionEnd={() => {
              play('select')
              setKept({ x: x.get(), y: y.get() })
            }}
            onClick={(event) => event.detail === 0 && toggle()}
          >
            <PeelArt
              width={APPLE_UNITS}
              height={APPLE_UNITS}
              pullX={pullX}
              pullY={pullY}
              shadowUnit={7}
              round={APPLE_ROUND}
              className="size-full"
              face={
                <image
                  href={stickerSrc('red-apple')}
                  width={APPLE_UNITS}
                  height={APPLE_UNITS}
                  className="dark:brightness-[.92]"
                />
              }
              silhouette={
                <image href={stickerSrc('red-apple')} width={APPLE_UNITS} height={APPLE_UNITS} />
              }
            />
          </motion.button>
        </span>
        {academyRest}
      </Para>
      <ChipRow>
        <Chip onClick={home}>Put it back</Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Puffy vinyl name: "Imo" as a domed sticker you can squish.

const puffyFaces = ['Corben', 'Bagel Fat One', 'DynaPuff'] as const
type PuffyFace = (typeof puffyFaces)[number]

function PuffyName() {
  useGoogleFonts('Corben:wght@400;700', 'Bagel Fat One', 'DynaPuff:wdth,wght@75..100,400..700')
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const [face, setFace] = useState<PuffyFace>('Corben')
  const inflated = useAfter(600)
  const scaleX = useMotionValue(1)
  const scaleY = useMotionValue(reduced ? 1 : 0.92)
  const rotate = useMotionValue(0)
  const hx = useSpring(30, toMotion(swiftui.interactive))
  const hy = useMotionValue(reduced ? 20 : 60)
  const hyFollow = useSpring(0, toMotion(swiftui.interactive))
  const lightX = useMotionTemplate`${hx}%`
  const lightY = useMotionTemplate`calc(${hy}% + ${hyFollow}%)`
  // SAFETY: motion sets CSS variables from motion values in style; MotionStyle doesn't list them.
  const lightVars = { '--hx': lightX, '--hy': lightY } as MotionStyle
  const pokes = useRef<number[]>([])
  const [waving, setWaving] = useState(false)
  const waveTimer = useRef(0)

  useEffect(() => {
    if (!inflated || reduced) return
    const bouncy = toMotion(swiftui.bouncy)
    void animate(scaleY, 1, bouncy)
    void animate(hy, 20, bouncy)
  }, [hy, inflated, reduced, scaleY])
  useEffect(() => () => window.clearTimeout(waveTimer.current), [])

  const squish = () => {
    if (reduced) return
    const press = toMotion(swiftui.interactive)
    void animate(scaleX, 1.06, press)
    void animate(scaleY, 0.9, press)
  }
  const release = () => {
    play('tap')
    if (reduced) return
    const bouncy = toMotion(swiftui.bouncy)
    void animate(scaleX, 1, bouncy)
    void animate(scaleY, 1, bouncy)
    const now = performance.now()
    pokes.current = [...pokes.current.filter((at) => now - at < 2000), now]
    const count = pokes.current.length
    const amplitude = Math.min(8, 2 * count)
    void animate(rotate, [0, amplitude, -amplitude * 0.7, amplitude * 0.4, -amplitude * 0.18, 0], {
      duration: 0.55 + count * 0.05,
      ease: 'easeOut',
    })
    if (count === 5) {
      setWaving(true)
      window.clearTimeout(waveTimer.current)
      waveTimer.current = window.setTimeout(() => setWaving(false), 1500)
    }
  }

  const family =
    face === 'DynaPuff'
      ? '"DynaPuff", cursive'
      : face === 'Bagel Fat One'
        ? '"Bagel Fat One"'
        : '"Corben", serif'
  return (
    <div>
      <Lead>
        Hey, I’m{' '}
        <button
          type="button"
          aria-label="Imo"
          className="relative mx-[0.12em] inline-grid cursor-pointer touch-manipulation rounded-md align-baseline outline-offset-4 select-none focus-visible:outline-2 focus-visible:outline-focus-ring"
          style={{ fontSizeAdjust: 'ex-height from-font' }}
          onPointerDown={squish}
          onPointerUp={release}
          onPointerCancel={() => {
            void animate(scaleX, 1, toMotion(swiftui.bouncy))
            void animate(scaleY, 1, toMotion(swiftui.bouncy))
          }}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) squish()
          }}
          onKeyUp={(event) => {
            if (event.key === 'Enter' || event.key === ' ') release()
          }}
          onClick={(event) => event.preventDefault()}
          onPointerMove={(event) => {
            if (!fine || reduced) return
            const box = event.currentTarget.getBoundingClientRect()
            hx.set(30 + ((event.clientX - box.left) / box.width - 0.5) * 16)
            hyFollow.set(((event.clientY - box.top) / box.height - 0.5) * 16)
          }}
          onPointerLeave={() => {
            hx.set(30)
            hyFollow.set(0)
          }}
        >
          {/* The waving hand, tucked behind the "o" until the fifth poke. */}
          <motion.img
            aria-hidden="true"
            src={stickerSrc('waving-hand')}
            alt=""
            className="pointer-events-none absolute right-[-0.15em] bottom-[0.1em] size-[1em] dark:brightness-[.92]"
            initial={false}
            animate={
              waving
                ? { y: '-0.8em', rotate: 12, scale: 1, opacity: 1 }
                : { y: '0em', rotate: -10, scale: 0.6, opacity: 0 }
            }
            transition={toMotion(swiftui.bouncy)}
          />
          <motion.span
            aria-hidden="true"
            className="relative inline-grid origin-bottom text-[1.08em] leading-none [&>*]:[grid-area:1/1]"
            style={{
              scaleX,
              scaleY,
              rotate,
              fontFamily: family,
              fontWeight: face === 'Bagel Fat One' ? 400 : 700,
              fontStretch: '100%',
              ...lightVars,
            }}
          >
            <span className="stickers-puffy-rim">Imo</span>
            <span className="stickers-puffy-face relative">Imo</span>
          </motion.span>
        </button>
        . I’m a software engineer based in Jakarta, but in the fast-paced, messy world of tech we’re
        in, I like to think my love for design, engineering, and product makes me worthy of being
        called a design engineer.
      </Lead>
      <ChoiceChips label="Face" options={puffyFaces} value={face} onChange={setFace} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Label-maker tape: a phrase embossed on Dymo tape, printing itself.

const tapes = ['black', 'red', 'clear'] as const
type Tape = (typeof tapes)[number]
const tapeFaces = ['Departure Mono', 'Katagami Mono'] as const
type TapeFace = (typeof tapeFaces)[number]
const katagami = { weight: '100 700', display: 'swap' } satisfies FontFaceDescriptors
const departure = { display: 'swap' } satisfies FontFaceDescriptors

const tapeLook = {
  black: tw(
    'bg-neutral-900 text-white [text-shadow:0_1px_0_rgb(255_255_255/0.25),0_-1px_0_rgb(0_0_0/0.6)] dark:bg-neutral-100 dark:text-neutral-900 dark:[text-shadow:0_1px_0_rgb(255_255_255/0.8),0_-1px_0_rgb(0_0_0/0.25)]',
  ),
  red: tw(
    'bg-[oklch(0.55_0.2_25)] text-white [text-shadow:0_1px_0_rgb(255_255_255/0.25),0_-1px_0_rgb(0_0_0/0.45)]',
  ),
  clear: tw(
    'bg-white/30 text-neutral-900 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.28)] [text-shadow:0_1px_0_rgb(255_255_255/0.7)] dark:bg-white/5 dark:text-neutral-100 dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.28)] dark:[text-shadow:0_-1px_0_rgb(0_0_0/0.6)]',
  ),
} satisfies Record<Tape, string>

function LabelTapeStrip({ text, tape, face }: { text: string; tape: Tape; face: TapeFace }) {
  const reduced = useReducedMotion() ?? false
  const ready = useAfter(LAND_AT)
  const [take, setTake] = useState(0)
  const letters = text.length + 1
  const feeding = ready && !reduced
  return (
    <motion.button
      type="button"
      className="relative -my-[0.3em] inline-block cursor-pointer align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      style={{
        rotate: 0.6,
        transformPerspective: 200,
        originX: 0,
        filter: 'drop-shadow(0 1px 1px rgb(0 0 0 / 0.2))',
      }}
      whileHover={reduced ? undefined : { rotateY: -8 }}
      transition={toMotion(swiftui.snappy)}
      onClick={() => {
        play('select')
        setTake((n) => n + 1)
      }}
    >
      <span
        key={take}
        className="block"
        style={
          feeding
            ? { animation: `stickers-feed ${letters * 45}ms steps(${letters}) both` }
            : reduced
              ? undefined
              : { clipPath: 'inset(0 100% 0 0)' }
        }
      >
        <span
          className={cn(
            'relative flex h-[1.35em] items-center rounded-[2px] pr-[0.5em] pl-[0.62em] text-[0.78em] leading-none tracking-[0.08em] uppercase',
            tapeLook[tape],
          )}
          style={{
            fontFamily:
              face === 'Departure Mono'
                ? '"Departure Mono", monospace'
                : '"Katagami Mono", monospace',
            fontWeight: face === 'Katagami Mono' ? 600 : 400,
            height: 'calc(1.35em / 0.78)',
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 0.32em 50%)',
          }}
        >
          {/* The plastic's sheen. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/0.14),transparent_50%)]"
          />
          {text}
        </span>
      </span>
    </motion.button>
  )
}

function LabelTape() {
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), departure)
  useFontFace('Katagami Mono', labAsset('fonts/katagami-mono.woff2'), katagami)
  const [where, setWhere] = useState<'UX engineer' | 'design engineer'>('UX engineer')
  const [tape, setTape] = useState<Tape>('black')
  const [face, setFace] = useState<TapeFace>('Departure Mono')
  const strip = (text: string) => (
    <LabelTapeStrip key={`${text}-${tape}-${face}`} text={text} tape={tape} face={face} />
  )
  return (
    <div>
      {where === 'UX engineer' ? (
        <Para>
          I’m a software engineer at DocDraft, building experiences that help Americans through
          high-stress, anxious legal situations. Before that, I was a {strip('UX engineer')} at
          Meeting.ai, where I designed and built apps across web and mobile that use AI before,
          during, and after meetings.
        </Para>
      ) : (
        <Lead>
          Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
          of tech we’re in, I like to think my love for design, engineering, and product makes me
          worthy of being called a {strip('design engineer')}.
        </Lead>
      )}
      <ChoiceChips
        label="Phrase"
        options={['UX engineer', 'design engineer'] as const}
        value={where}
        onChange={setWhere}
      />
      <ChoiceChips label="Tape" options={tapes} value={tape} onChange={setTape} />
      <ChoiceChips label="Face" options={tapeFaces} value={face} onChange={setFace} />
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-company-vinyl',
    name: 'Laptop-lid company stickers',
    lens: 'Stickers',
    note: 'The company pills as die-cut vinyl, settling to a tilt as if stuck on a laptop lid. Hover straightens one and a holographic glint crosses it. Try the holo finish.',
    Demo: CompanyVinyl,
  },
  {
    id: 'stickers-academy-corner',
    name: 'Apple and cap stickers on the Academy pill',
    lens: 'Stickers',
    note: 'Two stickers overhang the pill’s corner, as on a laptop edge. Hover the pill to fan them; click the cap to toss it.',
    credits: 'Red apple and graduation cap stickers from Fluent UI Emoji 3D (MIT).',
    Demo: AcademyCorner,
  },
  {
    id: 'stickers-apple-peel-keep',
    name: 'Peel the Apple sticker off and keep it',
    lens: '3D objects',
    note: 'Hover the apple and its nearest edge curls up. Drag it off (hold first on touch) and drop it anywhere on the card; it stays for the session. Double-click the outline, or Put it back.',
    credits: 'Red apple sticker from Fluent UI Emoji 3D (MIT); peel after ui-topia’s sticker-peel.',
    Demo: ApplePeelKeep,
  },
  {
    id: 'stickers-puffy-name',
    name: 'Puffy vinyl name',
    lens: 'Stickers',
    note: '“Imo” as a domed vinyl sticker that inflates in. Press and hold to squish it; poke it a few times quickly, and see who comes out on the fifth.',
    credits:
      'Corben (Vernon Adams), Bagel Fat One (Kyungwon Kim, JAMO), DynaPuff (Toshi Omagari, Jennifer Daniel): OFL, Google Fonts. Waving hand from Fluent UI Emoji 3D (MIT).',
    Demo: PuffyName,
  },
  {
    id: 'stickers-label-tape',
    name: 'Label-maker tape',
    lens: 'Stickers',
    note: 'A phrase printed on embossed label tape, a letter at a time. Hover lifts its loose end; click reprints it. Try the red and clear tapes.',
    credits: 'Departure Mono (Helena Zhang, OFL); Katagami Mono (Kevin Liu, OFL).',
    Demo: LabelTape,
  },
]
