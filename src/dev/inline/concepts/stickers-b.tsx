import { play } from 'cuelume'
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, companyLogos } from '../kit'
import type { InlineConcept } from '../kit'
import { HelloScript, StripedCap } from '../stickers/apple-box'
import { HoloSticker } from '../stickers/holo-cut'
import { LogoName } from '../stickers/logo-morph'
import { useOnScreen } from '../stickers/on-screen'
import { PeelArt, localPoint } from '../stickers/peel'
import { Role, roleObjects } from '../stickers/role-objects'
import type { RoleObject } from '../stickers/role-objects'
import {
  ChoiceChips,
  LAND_AT,
  readPoint,
  stickerSrc,
  useAfter,
  useFinePointer,
  useSessionState,
  useSvgId,
  writePoint,
} from '../stickers/shared'
import { DieCutDefs, shade } from '../stickers/sticker'

const academyHref = 'https://developer.apple.com/academies/'
const academyRest =
  ', where I learned to build native experiences for the Apple ecosystem alongside world-class developers and mentors. It was what Steve Jobs would call “insanely great”: unlike anything else I’ve known in Indonesia, and a little like being at Apple Park.'

// ---------------------------------------------------------------------------------------------
// Laptop-lid company stickers: each company's mark and name as one contour-cut holographic sticker.

function CompanyVinyl() {
  return (
    <div className="space-y-8">
      <Para>
        I’m a software engineer at{' '}
        <HoloSticker href="https://docdraft.ai" logo={companyLogos.docdraft} tilt={-3} index={0}>
          DocDraft
        </HoloSticker>
        , building experiences that help Americans through high-stress, anxious legal situations.
        Before that, I was a UX engineer at{' '}
        <HoloSticker href="https://meeting.ai" logo={companyLogos.meetingAi} tilt={2.5} index={1}>
          Meeting.ai
        </HoloSticker>
        , where I designed and built apps across web and mobile that use AI before, during, and
        after meetings.
      </Para>
      <Para>
        I was selected for the{' '}
        <HoloSticker href={academyHref} logo={companyLogos.apple} tilt={-2} index={2}>
          Apple Developer Academy
        </HoloSticker>
        {academyRest}
      </Para>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Apple-box stickers on the Academy pill's corner: a "hello" in script and a six-colour cap.

const CAP_REST = 11
const HELLO_REST = -7
const capShadow = (height: number) =>
  shade(1 + height * 0.04, 1.6 + height * 0.06, Math.max(0.08, 0.26 - height * 0.006))
const writeHello = { duration: 1.2, ease: [0.45, 0, 0.25, 1] } as const

export function AcademyCorner() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const root = useRef<HTMLSpanElement>(null)
  const onScreen = useOnScreen(root)
  const landed = useAfter(LAND_AT)
  const capIn = useAfter(LAND_AT + 260)
  const capCut = useSvgId('stickers-b-cap-cut')
  const [fanned, setFanned] = useState(false)
  const drawn = useMotionValue(reduced ? 1 : 0)
  const writing = useRef(false)
  const capX = useMotionValue(0)
  const capY = useMotionValue(0)
  const capRotate = useMotionValue(CAP_REST)
  const capScale = useMotionValue(1)
  const capFilter = useMotionValue(capShadow(0))
  const flying = useRef(false)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // One pass of the pen at a time: a press while it writes is left alone.
  const write = useCallback(() => {
    if (writing.current) return
    writing.current = true
    drawn.set(0)
    void animate(drawn, 1, writeHello).then(() => {
      writing.current = false
    })
  }, [drawn])
  useEffect(() => {
    if (landed && !reduced) write()
  }, [landed, reduced, write])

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
  const lift = reduced || !fine ? undefined : { scale: 1.07, transition: fan }

  return (
    <div>
      <DieCutDefs id={capCut} rim={1.7} shadow={0} />
      <Para>
        I was selected for the{' '}
        <span
          ref={root}
          className="relative mr-[0.3em] inline-block"
          onPointerEnter={() => fine && setFanned(true)}
          onPointerLeave={() => setFanned(false)}
        >
          <LinkButton href={academyHref} logoSrc={companyLogos.apple}>
            Apple Developer Academy
          </LinkButton>
          <motion.span
            className="absolute -top-[1.32em] right-[0.72em] w-[3.9em]"
            initial={{ opacity: reduced ? 1 : 0, rotate: HELLO_REST }}
            animate={{
              opacity: landed || reduced ? 1 : 0,
              rotate: fanned ? HELLO_REST - 4 : HELLO_REST,
              x: fanned ? -3 : 0,
              y: fanned ? -2 : 0,
            }}
            transition={{ default: fan, opacity: { duration: 0.12 } }}
          >
            <motion.button
              type="button"
              aria-label="hello, written again"
              className="block w-full cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
              style={{ filter: shade(1, 1.6, 0.26) }}
              whileHover={lift}
              whileTap={{ scale: 0.95, transition: toMotion(swiftui.interactive) }}
              onClick={() => {
                play('tap')
                if (!reduced) write()
              }}
            >
              <HelloScript
                drawn={drawn}
                still={reduced}
                resting={!onScreen}
                className="block h-auto w-full"
              />
            </motion.button>
          </motion.span>
          <motion.span
            className="absolute -top-[1em] -right-[1.02em] w-[1.9em]"
            initial={shown(false)}
            animate={{ ...shown(capIn), x: fanned ? 4 : 0, y: fanned ? -2 : 0 }}
            transition={{ default: slapIn, x: fan, y: fan }}
          >
            <motion.button
              type="button"
              aria-label="Toss the cap"
              className="block w-full cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
              style={{ x: capX, y: capY, rotate: capRotate, scale: capScale, filter: capFilter }}
              onClick={toss}
            >
              <StripedCap filterId={capCut} className="block h-auto w-full" />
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
/** A pull that curls a corner `share` of the way across, along one axis of its diagonal. */
const cornerPull = (share: number) => 4 * (APPLE_UNITS / 2) * APPLE_ROUND * share * Math.SQRT1_2
/** At rest the lower right corner stands a little off the pill, between these two shares. */
const REST_CURL = { from: 0.07, to: 0.115 }
const HOVER_CURL = 0.2
/** The sticker's and its outline's sizes, in em: the classes below say the same. */
const STICKER_SIZE = 1.6
const OUTLINE_SIZE = 1.24
type Bounds = { left: number; right: number; top: number; bottom: number }
const NUDGE = 14
const nudges = new Map([
  ['ArrowLeft', { x: -NUDGE, y: 0 }],
  ['ArrowRight', { x: NUDGE, y: 0 }],
  ['ArrowUp', { x: 0, y: -NUDGE }],
  ['ArrowDown', { x: 0, y: NUDGE }],
])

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
  const [lifted, setLifted] = useState(false)
  const controls = useDragControls()
  const card = useRef<HTMLElement | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const sticker = useRef<HTMLButtonElement>(null)
  const outline = useRef<HTMLButtonElement>(null)
  const onScreen = useOnScreen(root)
  const hold = useRef(0)
  const dragged = useRef(false)
  const flight = useRef(0)
  const [bounds, setBounds] = useState<Bounds>()

  // The curl is the resting corner, breathing slowly, until the pointer comes: then the corner
  // nearest it. Picked up, the sticker goes flat.
  const breath = useMotionValue(0.5)
  const hoverX = useMotionValue(0)
  const hoverY = useMotionValue(0)
  const toPointer = useSpring(0, toMotion(swiftui.snappy))
  const flat = useSpring(0, toMotion(swiftui.snappy))
  const restShare = () => REST_CURL.from + (REST_CURL.to - REST_CURL.from) * breath.get()
  const pullX = useTransform(() => {
    const rest = -cornerPull(restShare())
    return (rest + (hoverX.get() - rest) * toPointer.get()) * (1 - flat.get())
  })
  const pullY = useTransform(() => {
    const rest = -cornerPull(restShare())
    return (rest + (hoverY.get() - rest) * toPointer.get()) * (1 - flat.get())
  })

  // How far the sticker may go from its place on the pill and stay on the card. Measured here and
  // given to the drag as numbers: given the card itself, the drag re-places a kept sticker on
  // every window resize, and a resize that also scrolls the page threw it hundreds of pixels off.
  const measure = useCallback(() => {
    const edge = card.current?.getBoundingClientRect()
    const place = outline.current?.getBoundingClientRect()
    if (!edge || !place) return
    const half = (place.width / OUTLINE_SIZE) * (STICKER_SIZE / 2)
    const x = place.left + place.width / 2
    const y = place.top + place.height / 2
    const next = {
      left: Math.round(edge.left - (x - half)),
      right: Math.round(edge.right - (x + half)),
      top: Math.round(edge.top - (y - half)),
      bottom: Math.round(edge.bottom - (y + half)),
    }
    setBounds((now) =>
      now &&
      now.left === next.left &&
      now.right === next.right &&
      now.top === next.top &&
      now.bottom === next.bottom
        ? now
        : next,
    )
  }, [])
  useEffect(() => {
    card.current = root.current?.closest('article') ?? null
    measure()
    if (!card.current) return
    const watcher = new ResizeObserver(measure)
    watcher.observe(card.current)
    return () => watcher.disconnect()
  }, [measure])
  // A kept sticker starts where it was left. Once it has flown or been dragged its own motion
  // holds its place: set again here, a flight under way would jump to its end.
  useEffect(() => {
    if (flight.current > 0) return
    x.set(kept.x)
    y.set(kept.y)
  }, [kept, x, y])
  // It lands with a soft tap.
  useEffect(() => {
    if (landed && !reduced) play('tap', { emphasis: 'subtle' })
  }, [landed, reduced])
  useEffect(() => () => window.clearTimeout(hold.current), [])
  useEffect(() => {
    if (reduced || !onScreen) return
    const breathing = animate(breath, [0, 1], {
      duration: 3.4,
      ease: 'easeInOut',
      repeat: Infinity,
      repeatType: 'mirror',
    })
    return () => breathing.stop()
  }, [breath, onScreen, reduced])
  useEffect(() => {
    flat.set(lifted ? 1 : 0)
  }, [flat, lifted])

  const onHover = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!fine || lifted || reduced || !sticker.current) return
    const point = localPoint(event, sticker.current, APPLE_ROTATE, APPLE_UNITS, APPLE_UNITS)
    // Toward the middle from the corner nearest the pointer.
    const length = cornerPull(HOVER_CURL)
    hoverX.set(point.x < APPLE_UNITS / 2 ? length : -length)
    hoverY.set(point.y < APPLE_UNITS / 2 ? length : -length)
    toPointer.set(1)
  }

  // Only the last flight called for plays its landing, however many were asked for on the way.
  const fly = (to: { x: number; y: number }) => {
    const motion = toMotion(swiftui.smooth)
    const mine = ++flight.current
    void animate(x, to.x, motion)
    void animate(y, to.y, motion).then(() => {
      if (flight.current === mine) play('select')
    })
    setKept(to.x === 0 && to.y === 0 ? undefined : to)
  }
  const home = () => fly(noPoint)
  // A click or Enter sends it to the margin beside the line, or home again.
  const toggle = () => {
    if (away) {
      home()
      return
    }
    const column = root.current?.getBoundingClientRect()
    const edge = card.current?.getBoundingClientRect()
    // The outline marks the sticker's place on the pill and never moves, so the way to the margin
    // is measured from it, not from a sticker that may be mid-flight.
    const place = outline.current?.getBoundingClientRect()
    if (!column || !place) return
    const beside = Math.min(column.right + 40, (edge?.right ?? Infinity) - place.width)
    fly({ x: beside - (place.left + place.width / 2), y: 4 })
  }

  const start = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    dragged.current = false
    measure()
    if (event.pointerType === 'mouse') {
      controls.start(event)
      return
    }
    // A touch has to hold a moment, so a scroll that starts on it doesn't tear it off.
    window.clearTimeout(hold.current)
    hold.current = window.setTimeout(() => controls.start(event), 320)
  }

  const shown = landed || reduced
  return (
    <div ref={root}>
      <Para>
        I was selected for the{' '}
        <span className="relative mr-[0.25em] inline-block">
          <LinkButton href={academyHref} logoSrc={companyLogos.apple}>
            Apple Developer Academy
          </LinkButton>
          {/* Where it was: the way back. */}
          <button
            ref={outline}
            type="button"
            aria-label="Put the Apple sticker back"
            tabIndex={away ? 0 : -1}
            className={cn(
              'absolute -top-[0.42em] -right-[0.66em] size-[1.24em] cursor-pointer rounded-full border border-dashed border-neutral-400 transition-[opacity,background-color] duration-300 hover:bg-neutral-500/10 focus-visible:outline-2 focus-visible:outline-focus-ring dark:border-neutral-500',
              away || lifted ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
            onClick={home}
          />
          <motion.button
            ref={sticker}
            type="button"
            aria-label={
              away
                ? 'Apple sticker, peeled off. Enter or Escape puts it back, arrows move it'
                : 'Apple sticker. Enter peels it off, arrows move it'
            }
            className="absolute -top-[0.6em] -right-[0.84em] z-10 size-[1.6em] cursor-grab touch-none rounded-full select-none focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing"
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
            dragConstraints={bounds}
            dragElastic={0.12}
            dragMomentum={!reduced}
            dragTransition={{ power: 0.25, timeConstant: 220 }}
            onPointerDown={start}
            onPointerUp={() => window.clearTimeout(hold.current)}
            onPointerMove={onHover}
            onPointerLeave={() => toPointer.set(0)}
            onDragStart={() => {
              dragged.current = true
              flight.current++
              setLifted(true)
              toPointer.set(0)
            }}
            onDragEnd={() => setLifted(false)}
            onDragTransitionEnd={() => {
              play('select')
              setKept({ x: x.get(), y: y.get() })
            }}
            onClick={() => {
              // The click that ends a drag is the drag's, not a press.
              if (dragged.current) dragged.current = false
              else toggle()
            }}
            onKeyDown={(event) => {
              const nudge = nudges.get(event.key)
              if (nudge) {
                event.preventDefault()
                fly({ x: x.get() + nudge.x, y: y.get() + nudge.y })
              } else if (event.key === 'Escape' && away) home()
            }}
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
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// The logo into the name: the mark's three shapes each morph into their letter of "Imo".

function LogoIntoName() {
  return (
    <Lead>
      Hey, I’m <LogoName />. I’m a software engineer based in Jakarta, but in the fast-paced, messy
      world of tech we’re in, my love for design, engineering, and product is why I’d call myself a
      design engineer.
    </Lead>
  )
}

// ---------------------------------------------------------------------------------------------
// A role as an object: the label-maker tape, and what else could carry a job title.

function RoleAsObject() {
  const root = useRef<HTMLDivElement>(null)
  const onScreen = useOnScreen(root)
  const [as, setAs] = useState<RoleObject>('ID badge')
  return (
    <div ref={root} data-stickers-b-resting={onScreen ? undefined : ''}>
      <Para>
        I’m a <Role key={`now-${as}`} as={as} title="software engineer" company="docdraft" /> at
        DocDraft, building experiences that help Americans through high-stress, anxious legal
        situations. Before that, I was a{' '}
        <Role key={`then-${as}`} as={as} title="UX engineer" company="meetingAi" /> at Meeting.ai,
        where I designed and built apps across web and mobile that use AI before, during, and after
        meetings.
      </Para>
      <ChoiceChips label="As" options={roleObjects} value={as} onChange={setAs} />
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-company-vinyl',
    name: 'Holographic company stickers',
    lens: 'Stickers',
    note: 'Each company is one contour-cut sticker: the vinyl follows the outline of the mark and the letters together, with a white rim and a soft shadow, stuck on at a slight tilt. The foil drifts slowly on its own. Hover straightens a sticker, and moving across it slides the foil as tilting one would.',
    changed:
      'The pills are gone: each sticker is cut along the outline of its logo and its name, and the vinyl is holographic foil that drifts at rest. The matte and holo switch is gone with them.',
    credits: 'Original foil and die-cut, drawn in SVG; the marks are the companies’ own.',
    Demo: CompanyVinyl,
  },
  {
    id: 'stickers-academy-corner',
    name: '“hello” and a six-colour cap on the Academy pill',
    lens: 'Stickers',
    note: 'Two stickers overhang the pill’s corner: a “hello” in one round-capped stroke that writes itself in, the six colours running slowly along it, and a graduation cap striped in the same six. Hover the pill to fan them, click the script to write it again, click the cap to toss it.',
    changed:
      'The emoji stickers are replaced by two original drawings in the spirit of Apple’s own: a monoline “hello” script and a six-colour striped graduation cap, both die-cut with a white rim. The colours flow along the script at rest.',
    credits:
      'Both drawn for this page, after the Macintosh “hello” and the six colours of Apple’s 1977 mark; no Apple or Basic Apple Guy artwork is used.',
    Demo: AcademyCorner,
  },
  {
    id: 'stickers-apple-peel-keep',
    name: 'Peel the Apple sticker off and keep it',
    lens: '3D objects',
    note: 'An apple sticker on the pill’s corner, one corner already curling and breathing slowly. Hover and the corner nearest the pointer lifts. Drag it off (hold first on touch) and drop it anywhere on the card, or click it, or press Enter, and it moves to the margin; arrows nudge it. It stays for the session. A dashed outline marks where it was: click it, click the sticker, or press Escape, and it goes back.',
    changed:
      'A corner now stands curled at rest and breathes, so it reads as a sticker before any hover. It also works by click and keyboard, the Put it back chip is gone (the outline is the way back), and rapid clicks can no longer send it astray.',
    credits: 'Red apple sticker from Fluent UI Emoji 3D (MIT); peel after ui-topia’s sticker-peel.',
    Demo: ApplePeelKeep,
  },
  {
    id: 'stickers-puffy-name',
    name: 'The logo becomes the name',
    lens: 'Stickers',
    note: 'The name starts as the logo, its three shapes in three colours, and each shape morphs into its letter, I, m, o, landing exactly on the text’s own outlines before the real text takes over. It turns back into the logo and out again every few seconds while in view. Hover holds it as the logo; a click or Enter switches it. The three colours (blue, red, amber) are a placeholder choice.',
    changed:
      'The puffy vinyl faces and the waving hand are gone. Imo’s idea replaces them: the logo’s three shapes each morph into their letter of “Imo” and land on the normal text.',
    credits: 'Letter outlines taken from Allo at weight 400, optical size 16.',
    Demo: LogoIntoName,
  },
  {
    id: 'stickers-label-tape',
    name: 'A role as an object',
    lens: 'Stickers',
    note: 'Four objects that could stand for a job title, one per chip. ID badge: a white staff card on a strap with the company’s mark in a colour band, swaying a little; click to flick it. Nameplate: brass, engraved, a sheen crossing now and then. Name tape: a woven uniform strip with a stitch line. Label tape: the clear tape in Departure Mono, printing itself; click to print again. My pick is the ID badge: it is the only one that ties the role to the company, and its colour comes from logos the site already has. The nameplate is second, the most literal “job title”. The label tape has the nicest texture but says “label”, not “role”. The name tape is the weakest: it reads as a name. The badge’s band colours are picked by eye from the logos.',
    changed:
      'The tape stays as one chip (clear, Departure Mono) beside three alternatives: a staff ID badge, a brass nameplate and a woven name tape. The colour and typeface chips are gone.',
    credits: 'Departure Mono (Helena Zhang, OFL). The objects are drawn in CSS for this page.',
    Demo: RoleAsObject,
  },
]
