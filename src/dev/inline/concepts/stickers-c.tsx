import { play } from 'cuelume'
import {
  AnimatePresence,
  animate,
  motion,
  type MotionStyle,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactNode } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { currentPile, subscribePile } from '#/lib/postmark-client'
import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, companyLogos, labAsset, useFontFace, useGoogleFonts } from '../kit'
import type { InlineConcept } from '../kit'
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
  useSvgId,
  writePoint,
} from '../stickers/shared'
import { DieCutDefs, shade } from '../stickers/sticker'

const leadAfterJakarta =
  ', but in the fast-paced, messy world of tech we’re in, I like to think my love for design, engineering, and product makes me worthy of being called a design engineer.'

// ---------------------------------------------------------------------------------------------
// Holo-foil word: ink with a faint oil-slick sheen that catches the light as you pass.

// Safari adds requestPermission to DeviceOrientationEvent; other browsers don't.
type Orientable = { prototype: unknown; requestPermission?: () => Promise<'granted' | 'denied'> }

function FoilWord({ children, rim }: { children: ReactNode; rim: boolean }) {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const angle = useMotionValue(0)
  const band = useMotionValue(-20)
  const cut = useSvgId('stickers-foil-cut')
  const word = useRef<HTMLButtonElement>(null)
  const tilting = useRef(false)
  // SAFETY: motion sets CSS variables from motion values in style; MotionStyle doesn't list them.
  const vars = {
    '--stickers-foil-angle': useMotionTemplate`${angle}deg`,
    '--stickers-foil-x': useMotionTemplate`${band}%`,
  } as MotionStyle

  const sweep = useCallback(() => {
    if (reduced) return
    const from = angle.get()
    band.set(-20)
    void animate(angle, from + 120, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    void animate(band, 120, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
  }, [angle, band, reduced])

  const landed = useAfter(LAND_AT)
  useEffect(() => {
    if (landed) sweep()
  }, [landed, sweep])

  // The pointer's place across the word, within 80 px of it, turns the foil.
  useEffect(() => {
    if (reduced || !fine) return
    const follow = (event: PointerEvent) => {
      const box = word.current?.getBoundingClientRect()
      if (!box) return
      const near =
        event.clientX > box.left - 80 &&
        event.clientX < box.right + 80 &&
        event.clientY > box.top - 80 &&
        event.clientY < box.bottom + 80
      if (!near) return
      const across = (event.clientX - box.left) / box.width
      const motion = toMotion(swiftui.interactive)
      void animate(angle, across * 200 - 40, motion)
      void animate(band, across * 100, motion)
    }
    window.addEventListener('pointermove', follow)
    return () => window.removeEventListener('pointermove', follow)
  }, [angle, band, fine, reduced])

  // On a phone, tilting it turns the foil, once asked.
  const tilt = async () => {
    if (tilting.current || reduced) return
    const orientation: Orientable = DeviceOrientationEvent
    if (orientation.requestPermission && (await orientation.requestPermission()) !== 'granted')
      return
    tilting.current = true
    window.addEventListener('deviceorientation', (event) => {
      const across = Math.max(0, Math.min(1, ((event.gamma ?? 0) + 40) / 80))
      angle.set(across * 200 - 40)
      band.set(across * 100)
    })
  }

  return (
    <>
      {rim && <DieCutDefs id={cut} rim={1.8} />}
      <motion.button
        ref={word}
        type="button"
        className="stickers-foil cursor-pointer rounded-sm font-semibold outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring"
        data-rim={rim ? '' : undefined}
        style={{ ...vars, filter: rim ? `url(#${cut})` : undefined }}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') void tilt()
        }}
        onClick={() => {
          play('open', { emphasis: 'subtle' })
          sweep()
        }}
      >
        {children}
      </motion.button>
    </>
  )
}

function HoloFoil() {
  const [where, setWhere] = useState<'design engineer' | '“wow.”'>('design engineer')
  const [rim, setRim] = useState<'off' | 'rim'>('off')
  return (
    <div>
      {where === 'design engineer' ? (
        <Lead>
          Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
          of tech we’re in, I like to think my love for design, engineering, and product makes me
          worthy of being called a{' '}
          <FoilWord key={rim} rim={rim === 'rim'}>
            design engineer
          </FoilWord>
          .
        </Lead>
      ) : (
        <Para>
          I want you to guess my taste in design and engineering from just playing around with this
          site. I’m the type of guy who cares less about what I’m building and more how to make it
          leave a lasting impression, something that inspires people and genuinely makes them say{' '}
          <FoilWord key={rim} rim={rim === 'rim'}>
            “wow.”
          </FoilWord>
        </Para>
      )}
      <ChoiceChips
        label="Phrase"
        options={['design engineer', '“wow.”'] as const}
        value={where}
        onChange={setWhere}
      />
      <ChoiceChips label="Rim" options={['off', 'rim'] as const} value={rim} onChange={setRim} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Sticker-bomb on "messy": hover and the word gets sticker-bombed like a laptop lid.

const bombStickers = [
  'laptop',
  'rocket',
  'sparkles',
  'film-frames',
  'camera-with-flash',
  'balance-scale',
] as const
// Places around the word's ends and above and below it, clear of its x-height: x as a share of
// the word's width, y in em from the top of its 1.8em line.
const bombSlots = [
  { x: -0.2, y: 0.85 },
  { x: 1.2, y: 0.8 },
  { x: 0.14, y: 0.02 },
  { x: 0.74, y: -0.04 },
  { x: 0.3, y: 1.72 },
  { x: 0.9, y: 1.66 },
]

/** A small seeded random, so a pile can be dealt again. */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function dealBomb(seed: number) {
  const random = seeded(seed)
  const slots = [...bombSlots].sort(() => random() - 0.5)
  return bombStickers.map((name, index) => ({
    name,
    x: slots[index].x,
    y: slots[index].y + (random() - 0.5) * 0.3,
    nudge: (random() - 0.5) * 0.3,
    rotate: (random() - 0.5) * 50,
    size: 1.15 + random() * 0.35,
  }))
}

function MessyBomb() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const drawn = useAfter(LAND_AT)
  const [seed, setSeed] = useState(7)
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useSessionState(
    'messy-pinned',
    false,
    (value) => (value ? '1' : '0'),
    (raw) => raw === '1',
  )
  const shown = open || pinned
  const pile = useMemo(() => dealBomb(seed), [seed])
  const bouncy = toMotion(swiftui.bouncy)

  const show = () => {
    if (shown) return
    setSeed((n) => n + 1)
    setOpen(true)
  }

  return (
    <div>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced,{' '}
        <span
          className="relative inline-block"
          onPointerEnter={(event) => event.pointerType === 'mouse' && fine && show()}
          onPointerLeave={(event) => event.pointerType === 'mouse' && setOpen(false)}
        >
          <button
            type="button"
            aria-pressed={pinned}
            className="relative cursor-pointer rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
            onFocus={show}
            onBlur={() => setOpen(false)}
            onClick={(event) => {
              // A tap on a touch screen opens the pile first.
              if (!fine && !shown) {
                show()
                return
              }
              play('select')
              setPinned(!pinned)
              if (pinned) setOpen(false)
              void event
            }}
          >
            messy
            <span
              aria-hidden="true"
              className={cn(
                'stickers-dotted absolute inset-x-0 -bottom-[3px] h-[2px] text-neutral-300 transition-[clip-path] duration-500 ease-out motion-reduce:transition-none dark:text-neutral-700',
                drawn || reduced ? '[clip-path:inset(0)]' : '[clip-path:inset(0_100%_0_0)]',
              )}
            />
          </button>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0">
            <AnimatePresence>
              {shown &&
                pile.map((sticker, index) =>
                  reduced ? (
                    <motion.img
                      key={`${seed}-${sticker.name}`}
                      src={stickerSrc(sticker.name)}
                      alt=""
                      className="absolute -top-[0.75em] size-[1.1em] dark:brightness-[.92]"
                      style={{ left: `${index * 1.05 - 0.6}em` }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    />
                  ) : (
                    <motion.img
                      key={`${seed}-${sticker.name}`}
                      src={stickerSrc(sticker.name)}
                      alt=""
                      className="absolute dark:brightness-[.92]"
                      style={{
                        width: `${sticker.size}em`,
                        height: `${sticker.size}em`,
                        left: `calc(${sticker.x * 100}% + ${sticker.nudge - sticker.size / 2}em)`,
                        top: `${sticker.y - sticker.size / 2}em`,
                        zIndex: index + 1,
                      }}
                      initial={{
                        opacity: 0,
                        scale: 1.3,
                        rotate: sticker.rotate * 1.5,
                        filter: `blur(3px) ${shade(6, 8, 0.2)}`,
                      }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        rotate: sticker.rotate,
                        y: 0,
                        filter: `blur(0px) ${shade(1.5, 2, 0.16)}`,
                        transition: {
                          ...bouncy,
                          delay: index * 0.045,
                          opacity: { duration: 0.08, delay: index * 0.045 },
                        },
                      }}
                      exit={{
                        opacity: 0,
                        scale: 1.06,
                        y: -6,
                        filter: `blur(1px) ${shade(6, 8, 0.12)}`,
                        transition: {
                          duration: 0.18,
                          ease: 'easeIn',
                          delay: (pile.length - 1 - index) * 0.03,
                        },
                      }}
                    />
                  ),
                )}
            </AnimatePresence>
          </span>
        </span>{' '}
        world of tech we’re in, I like to think my love for design, engineering, and product makes
        me worthy of being called a design engineer.
      </Lead>
      <ChipRow>
        <Chip
          onClick={() => {
            setPinned(undefined)
            setOpen(false)
          }}
        >
          Reset
        </Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// A sticker sheet in the margin: stick each one where it goes.

const sheetStickers = [
  { id: 'laptop', art: 'laptop', label: 'laptop, for software engineer', at: { x: 16, y: 14 } },
  { id: 'pin', art: 'round-pushpin', label: 'pushpin, for Jakarta', at: { x: 64, y: 14 } },
  {
    id: 'scale',
    art: 'balance-scale',
    label: 'scales, for legal situations',
    at: { x: 16, y: 62 },
  },
  {
    id: 'apple',
    art: 'red-apple',
    label: 'apple, for the Apple Developer Academy',
    at: { x: 64, y: 62 },
  },
  { id: 'star', art: 'star-struck', label: 'star-struck face, for wow', at: { x: 40, y: 110 } },
] as const
type SheetId = (typeof sheetStickers)[number]['id']
const sheetIds = sheetStickers.map((sticker) => sticker.id)
const isSheetId = (value: string): value is SheetId => sheetIds.some((id) => id === value)
const writePlaced = (placed: SheetId[]) => placed.join(',')
const readPlaced = (raw: string) => raw.split(',').filter(isSheetId)
const nonePlaced: SheetId[] = []

function Slot({ id, placed }: { id: SheetId; placed: boolean }) {
  const art = sheetStickers.find((sticker) => sticker.id === id)?.art ?? 'laptop'
  return (
    <motion.span
      aria-hidden="true"
      className="relative -my-[0.3em] inline-block h-[1.3em] align-[-0.3em]"
      initial={false}
      animate={{ width: placed ? '1.2em' : '0em' }}
      transition={toMotion(swiftui.snappy)}
    >
      <AnimatePresence>
        {placed && (
          <motion.img
            src={stickerSrc(art)}
            alt=""
            className="absolute top-0 -left-[0.02em] size-[1.3em] dark:brightness-[.92]"
            initial={{ opacity: 0, scale: 1.3, rotate: -14, filter: `blur(4px) ${shade(6, 8)}` }}
            animate={{
              opacity: 1,
              scale: 1,
              rotate: -6,
              filter: `blur(0px) ${shade(1.5, 2, 0.16)}`,
            }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={toMotion(spring(0.42, 0.25))}
          />
        )}
      </AnimatePresence>
    </motion.span>
  )
}

function SheetSticker({
  sticker,
  onDrop,
}: {
  sticker: (typeof sheetStickers)[number]
  onDrop: (id: SheetId, box: DOMRect) => boolean
}) {
  const reduced = useReducedMotion() ?? false
  const x = useMotionValue(0)
  const tilt = useSpring(
    useTransform(useVelocity(x), (v) => (reduced ? 0 : Math.max(-12, Math.min(12, v * 0.02)))),
    toMotion(swiftui.interactive),
  )
  const [lifted, setLifted] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <motion.button
      ref={button}
      type="button"
      aria-label={`Place the ${sticker.label}`}
      className={cn(
        'absolute size-10 cursor-grab touch-none rounded-full select-none focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing',
        lifted && 'z-20',
      )}
      style={{ left: sticker.at.x, top: sticker.at.y, x, rotate: tilt }}
      drag
      dragSnapToOrigin
      dragElastic={0.6}
      dragTransition={{ bounceStiffness: 260, bounceDamping: 24 }}
      whileDrag={{ scale: 1.08, filter: shade(10, 12, 0.24) }}
      onDragStart={() => setLifted(true)}
      onDragEnd={() => {
        setLifted(false)
        const box = button.current?.getBoundingClientRect()
        if (box) onDrop(sticker.id, box)
      }}
      onClick={(event) => {
        if (event.detail === 0) onDrop(sticker.id, new DOMRect())
      }}
    >
      <img
        src={stickerSrc(sticker.art)}
        alt=""
        draggable={false}
        className="size-full dark:brightness-[.92]"
      />
    </motion.button>
  )
}

function StickerSheet() {
  useGoogleFonts('Caveat:wght@400..700')
  const reduced = useReducedMotion() ?? false
  const [placed, setPlaced] = useSessionState('sheet-placed', nonePlaced, writePlaced, readPlaced)
  const words = useRef<Partial<Record<SheetId, HTMLElement | null>>>({})
  const root = useRef<HTMLDivElement>(null)
  const [beside, setBeside] = useState(true)
  const done = placed.length === sheetStickers.length
  const appear = useAfter(1200)

  useLayoutEffect(() => {
    const measure = () => {
      const column = root.current?.getBoundingClientRect()
      const card = root.current?.closest('article')?.getBoundingClientRect()
      if (column && card) setBeside(card.right - column.right > 150)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const place = (id: SheetId) => {
    if (placed.includes(id)) return
    const next = [...placed, id]
    setPlaced(next)
    if (next.length === sheetStickers.length) window.setTimeout(() => play('success'), 260)
    else play('select')
  }
  // A drop within 40 px of its word places it; a keyboard press (no box) always does.
  const drop = (id: SheetId, box: DOMRect) => {
    const word = words.current[id]?.getBoundingClientRect()
    if (!word) return false
    if (box.width === 0) {
      place(id)
      return true
    }
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    const dx = Math.max(word.left - cx, 0, cx - word.right)
    const dy = Math.max(word.top - cy, 0, cy - word.bottom)
    if (Math.hypot(dx, dy) > 40) return false
    place(id)
    return true
  }
  const target = (id: SheetId, children: ReactNode) => (
    <span
      ref={(element) => {
        words.current[id] = element
      }}
    >
      {children}
    </span>
  )

  const sheet = (
    <motion.div
      className={cn(
        'z-10 w-[120px]',
        beside ? 'absolute top-6 left-[calc(100%+10px)]' : 'relative mt-8 ml-2',
      )}
      initial={reduced ? false : { opacity: 0, filter: 'blur(8px)' }}
      animate={
        appear || reduced
          ? { opacity: 1, filter: 'blur(0px)' }
          : { opacity: 0, filter: 'blur(8px)' }
      }
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <div
        className="relative h-[180px] w-[120px] rounded-[10px] bg-[var(--stickers-liner)] shadow-[0_6px_14px_rgb(0_0_0/0.14),inset_0_0_0_0.5px_rgb(0_0_0/0.06)]"
        style={{ rotate: '3deg' }}
      >
        {sheetStickers.map((sticker) => (
          <span
            key={`${sticker.id}-cut`}
            aria-hidden="true"
            className={cn(
              'absolute size-11 rounded-full border border-dashed border-black/15 transition-opacity duration-500 dark:border-white/15',
              done && 'opacity-30',
            )}
            style={{ left: sticker.at.x - 2, top: sticker.at.y - 2 }}
          />
        ))}
        {sheetStickers.map((sticker) =>
          placed.includes(sticker.id) ? null : (
            <SheetSticker key={sticker.id} sticker={sticker} onDrop={drop} />
          ),
        )}
        <AnimatePresence>
          {done && (
            <motion.p
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-6 text-center text-[1.5rem] leading-none text-neutral-700 dark:text-neutral-200"
              style={{ fontFamily: 'Caveat, cursive', fontWeight: 600 }}
              initial={{ opacity: 0, filter: 'blur(4px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, delay: 0.3 }}
            >
              you get it :)
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <p
        className="mt-3 ml-1 -rotate-2 text-[1.2rem] leading-tight whitespace-nowrap text-neutral-500"
        style={{ fontFamily: 'Caveat, cursive', fontWeight: 500 }}
      >
        stick them where they go
      </p>
    </motion.div>
  )

  return (
    <div ref={root} className="relative">
      <div className="space-y-8">
        <Lead>
          Hey, I’m Imo. I’m a {target('laptop', 'software engineer')}
          <Slot id="laptop" placed={placed.includes('laptop')} /> based in{' '}
          {target('pin', 'Jakarta')}
          <Slot id="pin" placed={placed.includes('pin')} />
          {leadAfterJakarta}
        </Lead>
        <Para>
          I’m a software engineer at{' '}
          <LinkButton href="https://docdraft.ai" logoSrc={companyLogos.docdraft}>
            DocDraft
          </LinkButton>
          , building experiences that help Americans through high-stress, anxious{' '}
          {target('scale', 'legal situations')}
          <Slot id="scale" placed={placed.includes('scale')} />. Before that, I was a UX engineer at{' '}
          <LinkButton href="https://meeting.ai" logoSrc={companyLogos.meetingAi}>
            Meeting.ai
          </LinkButton>
          , where I designed and built apps across web and mobile that use AI before, during, and
          after meetings.
        </Para>
        <Para>
          I was lucky enough to get selected for the{' '}
          {target(
            'apple',
            <LinkButton href="https://developer.apple.com/academies/" logoSrc={companyLogos.apple}>
              Apple Developer Academy
            </LinkButton>,
          )}
          <Slot id="apple" placed={placed.includes('apple')} />, where I learned to build native
          experiences for the Apple ecosystem alongside world-class developers and mentors, in an
          environment even Steve Jobs would love.
        </Para>
        <Para>
          I want you to guess my taste in design and engineering from just playing around with this
          site. I’m the type of guy who cares less about what I’m building and more how to make it
          leave a lasting impression, something that inspires people and genuinely makes them say “
          {target('star', 'wow')}
          <Slot id="star" placed={placed.includes('star')} />
          .”
        </Para>
      </div>
      {sheet}
      <ChipRow>
        <Chip onClick={() => setPlaced(undefined)}>Reset</Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// HELLO from your city: a name-tag badge with the visitor's own place, as their postmark has it.

const departure = { display: 'swap' } satisfies FontFaceDescriptors

function HelloTag() {
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), departure)
  useGoogleFonts('Caveat:wght@400..700')
  const reduced = useReducedMotion() ?? false
  const pile = useSyncExternalStore(subscribePile, currentPile, () => undefined)
  const [preview, setPreview] = useState(false)
  const [told, setTold] = useState(false)
  const tell = useRef(0)
  const landed = useAfter(LAND_AT)
  const writing = useAfter(LAND_AT + 320)
  const place = preview ? 'Bandung' : pile?.you?.place.name
  const name = place ?? 'there'

  useEffect(() => () => window.clearTimeout(tell.current), [])

  return (
    <div>
      <Para>
        {/* Negative block margins keep the badge from opening up its line. */}
        <span className="relative -my-[0.56em] inline-block align-[-0.12em] leading-none">
          <motion.button
            type="button"
            aria-label={place ? `Hello from ${place}` : 'Hello there'}
            aria-describedby={told ? 'stickers-hello-told' : undefined}
            className="relative -top-[0.36em] -my-[0.6em] mr-[0.4em] inline-flex cursor-pointer flex-col overflow-hidden rounded-[4px] bg-white text-left shadow-[0_0_0_2px_#fff,0_1px_2px_2px_rgb(0_0_0/0.14)] outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring"
            initial={
              reduced
                ? { rotate: -3 }
                : { opacity: 0, scale: 1.25, rotate: -6, filter: 'blur(4px)' }
            }
            animate={
              landed || reduced
                ? { opacity: 1, scale: 1, rotate: -3, filter: 'blur(0px)' }
                : { opacity: 0, scale: 1.25, rotate: -6, filter: 'blur(4px)' }
            }
            transition={toMotion(spring(0.42, 0.25))}
            whileHover={
              reduced ? undefined : { rotate: 0, scale: 1.06, transition: toMotion(swiftui.snappy) }
            }
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              play('select')
              setTold(true)
              window.clearTimeout(tell.current)
              tell.current = window.setTimeout(() => setTold(false), 2800)
            }}
          >
            <span
              aria-hidden="true"
              className="block bg-neutral-900 px-[6px] pt-[2px] pb-px text-[9px] leading-[10px] tracking-[0.1em] text-white uppercase"
              style={{ fontFamily: '"Departure Mono", monospace' }}
            >
              {place ? 'Hello from' : 'Hello'}
            </span>
            <span
              key={name}
              aria-hidden="true"
              className="block px-[6px] pb-[1px] text-[1.15em] leading-[1.15] whitespace-nowrap text-neutral-800"
              style={{
                fontFamily: 'Caveat, cursive',
                fontWeight: 600,
                animation:
                  writing && !reduced
                    ? `stickers-write ${name.length * 60}ms linear both`
                    : undefined,
                clipPath: writing || reduced ? undefined : 'inset(0 100% 0 0)',
              }}
            >
              {name}
            </span>
          </motion.button>
          <AnimatePresence>
            {told && (
              <motion.output
                id="stickers-hello-told"
                className="absolute bottom-[calc(100%+0.9em)] left-0 z-10 w-max max-w-[16rem] rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs leading-snug text-neutral-100 shadow-lg dark:bg-neutral-100 dark:text-neutral-900"
                initial={{ opacity: 0, y: 4, filter: 'blur(3px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(3px)' }}
                transition={{ duration: 0.2 }}
              >
                Your stamp is in the pile at the foot of the homepage.
              </motion.output>
            )}
          </AnimatePresence>
        </span>
        I want you to guess my taste in design and engineering from just playing around with this
        site. I’m the type of guy who cares less about what I’m building and more how to make it
        leave a lasting impression, something that inspires people and genuinely makes them say
        “wow.”
      </Para>
      <ChipRow
        label={place && !preview ? `Your postmark says ${place}` : 'No stamp yet: move the mouse'}
      >
        <Chip pressed={preview} onClick={() => setPreview(!preview)}>
          preview: Bandung
        </Chip>
      </ChipRow>
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// The Indonesian flag, slapped in the margin level with "Jakarta".

const noPoint = { x: 0, y: 0 }
const FLAG_ROTATE = 8

function FlagMargin() {
  const reduced = useReducedMotion() ?? false
  const [art, setArt] = useState<'vinyl' | 'waved'>('vinyl')
  const [kept, setKept] = useSessionState('flag-id', noPoint, writePoint, readPoint)
  const away = kept.x !== 0 || kept.y !== 0
  const landed = useAfter(LAND_AT)
  const cut = useSvgId('stickers-flag-cut')
  const root = useRef<HTMLDivElement>(null)
  const jakarta = useRef<HTMLSpanElement>(null)
  const [top, setTop] = useState(0)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useSpring(
    useTransform(useVelocity(x), (v) =>
      reduced ? FLAG_ROTATE : FLAG_ROTATE + Math.max(-15, Math.min(15, v * 0.02)),
    ),
    toMotion(swiftui.interactive),
  )
  const [lifted, setLifted] = useState(false)

  useLayoutEffect(() => {
    const measure = () => {
      const paragraph = root.current?.getBoundingClientRect()
      const word = jakarta.current?.getBoundingClientRect()
      if (paragraph && word) setTop(word.top - paragraph.top + word.height / 2 - 17)
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (root.current) observer.observe(root.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    x.set(kept.x)
    y.set(kept.y)
  }, [kept, x, y])
  useEffect(() => {
    if (landed && !reduced) {
      const timer = window.setTimeout(() => play('select', { emphasis: 'subtle' }), 160)
      return () => window.clearTimeout(timer)
    }
  }, [landed, reduced])

  const home = () => {
    const motion = toMotion(swiftui.smooth)
    void animate(x, 0, motion)
    void animate(y, 0, motion)
    setKept(undefined)
  }
  const shown = landed || reduced

  return (
    <div ref={root} className="relative">
      {art === 'waved' && <DieCutDefs id={cut} rim={2.5} />}
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in <span ref={jakarta}>Jakarta</span>
        {leadAfterJakarta}
      </Lead>
      {/* Where it was stuck. */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute left-[calc(100%-6px)] h-[26px] w-[34px] rotate-[8deg] rounded-[5px] border border-dashed border-neutral-300 transition-opacity duration-300 dark:border-neutral-700',
          away ? 'opacity-100' : 'opacity-0',
        )}
        style={{ top: top + 4 }}
      />
      <motion.button
        type="button"
        aria-label="Indonesian flag sticker. Drag it anywhere; double-click sends it home"
        className="absolute left-[calc(100%-6px)] size-[34px] cursor-grab touch-none rounded-md select-none focus-visible:outline-2 focus-visible:outline-focus-ring active:cursor-grabbing"
        style={{ top, x, y, rotate }}
        drag
        dragElastic={0.2}
        dragMomentum={!reduced}
        onDragStart={() => setLifted(true)}
        onDragEnd={() => setLifted(false)}
        onDragTransitionEnd={() => setKept({ x: x.get(), y: y.get() })}
        onDoubleClick={home}
        onClick={(event) => event.detail === 0 && away && home()}
        whileHover="hover"
        initial={false}
      >
        <motion.span
          className="block size-full"
          variants={{ hover: reduced ? {} : { y: -1, rotate: -4 } }}
          initial={
            reduced ? false : { opacity: 0, scale: 1.25, filter: `blur(4px) ${shade(6, 8)}` }
          }
          animate={{
            opacity: shown ? 1 : 0,
            scale: !shown ? 1.25 : lifted ? 1.06 : 1,
            filter: !shown
              ? `blur(4px) ${shade(6, 8)}`
              : lifted
                ? `blur(0px) ${shade(9, 12, 0.22)}`
                : `blur(0px) ${shade(1.5, 2, 0.2)}`,
          }}
          transition={toMotion(swiftui.bouncy)}
        >
          <img
            src={art === 'vinyl' ? stickerSrc('flag-id') : labAsset('emoji/noto-flag-id-waved.svg')}
            alt=""
            draggable={false}
            className={cn('size-full object-contain', art === 'vinyl' && 'dark:brightness-[.92]')}
            style={art === 'waved' ? { filter: `url(#${cut})`, padding: 4 } : undefined}
          />
        </motion.span>
      </motion.button>
      <ChoiceChips
        label="Art"
        options={['vinyl', 'waved'] as const}
        value={art}
        onChange={setArt}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Fridge-magnet "Imo": three plastic letters you can rearrange.

const magnets = [
  { letter: 'I', tone: 'stickers-magnet-terracotta', rest: -4, lift: 0.04 },
  { letter: 'm', tone: 'stickers-magnet-sage', rest: 2, lift: -0.03 },
  { letter: 'o', tone: 'stickers-magnet-blue', rest: -1, lift: 0.02 },
] as const
const inOrder = [0, 1, 2]

function FridgeMagnets() {
  useGoogleFonts('Corben:wght@400;700')
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const [order, setOrder] = useState(inOrder)
  const [dragging, setDragging] = useState<number | undefined>(undefined)
  const shown = useAfter(300)
  const letters = useRef<(HTMLElement | null)[]>([])
  const [wiggle, setWiggle] = useState<{ index: number; side: number } | undefined>(undefined)

  const drop = (from: number, clientX: number, clientY: number) => {
    play('tap')
    const over = order.findIndex((which) => {
      if (which === from) return false
      const box = letters.current[which]?.getBoundingClientRect()
      return (
        !!box &&
        clientX > box.left &&
        clientX < box.right &&
        clientY > box.top - 8 &&
        clientY < box.bottom + 8
      )
    })
    if (over < 0) return
    const next = [...order]
    const at = next.indexOf(from)
    next[at] = next[over]
    next[over] = from
    setOrder(next)
  }

  return (
    <div>
      <Lead>
        Hey, I’m <span className="sr-only">Imo</span>
        <span
          aria-hidden="true"
          className="relative -my-[0.2em] inline-flex align-baseline"
          style={{ fontSizeAdjust: 'ex-height from-font' }}
          onDoubleClick={() => setOrder(inOrder)}
        >
          {order.map((which, slot) => {
            const magnet = magnets[which]
            const tilt = wiggle?.index === which ? wiggle.side * 1.5 : 0
            return (
              <motion.span
                key={magnet.letter}
                ref={(element) => {
                  letters.current[which] = element
                }}
                layout={!reduced}
                className={cn(
                  'relative inline-block cursor-grab touch-none px-[0.03em] select-none active:cursor-grabbing',
                  dragging === which && 'z-10',
                )}
                style={{ top: `${magnet.lift}em` }}
                drag
                dragSnapToOrigin
                dragElastic={0.2}
                dragTransition={
                  reduced
                    ? { bounceStiffness: 2000, bounceDamping: 100 }
                    : { bounceStiffness: 320, bounceDamping: 18 }
                }
                initial={reduced ? false : { opacity: 0, scale: 1.15 }}
                animate={{
                  opacity: shown || reduced ? 1 : 0,
                  scale: dragging === which ? 1.08 : 1,
                  rotate: magnet.rest + tilt,
                }}
                transition={{
                  ...toMotion(reduced ? swiftui.smooth : swiftui.bouncy),
                  opacity: { duration: 0.12, delay: shown ? slot * 0.06 : 0 },
                  scale: {
                    ...toMotion(swiftui.bouncy),
                    delay: shown && dragging === undefined ? slot * 0.06 : 0,
                  },
                }}
                onPointerMove={(event) => {
                  if (!fine || reduced || dragging !== undefined) return
                  const box = event.currentTarget.getBoundingClientRect()
                  const side = event.clientX < box.left + box.width / 2 ? -1 : 1
                  if (wiggle?.index !== which || wiggle.side !== side)
                    setWiggle({ index: which, side })
                }}
                onPointerLeave={() => setWiggle(undefined)}
                onDragStart={() => {
                  setDragging(which)
                  setWiggle(undefined)
                }}
                onDragEnd={(event, info) => {
                  setDragging(undefined)
                  drop(which, info.point.x - window.scrollX, info.point.y - window.scrollY)
                  void event
                }}
              >
                <span
                  className={cn('stickers-magnet-body block', magnet.tone)}
                  data-lifted={dragging === which ? '' : undefined}
                >
                  <span
                    className="stickers-magnet block text-[1.15em] leading-[1.1]"
                    style={{ fontFamily: 'Corben, serif', fontWeight: 700 }}
                  >
                    {magnet.letter}
                  </span>
                </span>
              </motion.span>
            )
          })}
        </span>
        . I’m a software engineer based in Jakarta{leadAfterJakarta}
      </Lead>
      <ChipRow>
        <Chip onClick={() => setOrder(inOrder)}>Reset</Chip>
        <span className="ml-1 text-neutral-400 dark:text-neutral-500">
          drag a letter onto another to swap them
        </span>
      </ChipRow>
    </div>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-holo-foil',
    name: 'Holo-foil word',
    lens: 'Colour & material',
    note: 'The phrase is printed in holographic foil: ink at rest, an oil-slick sheen as your pointer passes (or as you tilt a phone after a tap). Click to catch the light again. Try the die-cut rim.',
    Demo: HoloFoil,
  },
  {
    id: 'stickers-messy-bomb',
    name: 'Sticker-bomb on “messy”',
    lens: 'Stickers',
    note: 'Hover “messy” and it gets sticker-bombed, like a laptop lid, with things from Imo’s own work. Leave and they peel off; click to keep the pile.',
    credits: 'Stickers from Fluent UI Emoji 3D (MIT).',
    Demo: MessyBomb,
  },
  {
    id: 'stickers-sheet',
    name: 'Sticker sheet in the margin',
    lens: 'Stickers',
    note: 'A kiss-cut sheet left beside the text. Drag each sticker onto the word it belongs to (or press it with the keyboard): it opens a slot there and slaps on.',
    credits: 'Stickers from Fluent UI Emoji 3D (MIT); Caveat by Impallari Type (OFL).',
    Demo: StickerSheet,
  },
  {
    id: 'stickers-hello-tag',
    name: 'HELLO from your city name-tag',
    lens: 'Stickers',
    note: 'A name-tag badge before the last paragraph says hello from the visitor’s own city, as their postmark names it. Click it for where their stamp is.',
    needs: 'Imo’s OK on adding the badge before the last paragraph.',
    credits: 'Departure Mono (Helena Zhang, OFL); Caveat (Impallari Type, OFL).',
    Demo: HelloTag,
  },
  {
    id: 'stickers-flag-id-margin',
    name: 'Indonesian flag slapped in the margin',
    lens: 'Places & live',
    note: 'A flag sticker slapped on the column’s edge, level with “Jakarta”. Drag it anywhere; it stays put for the session. Double-click to send it home.',
    credits: 'Flag from Google’s Noto region flags (public domain), stickered here.',
    Demo: FlagMargin,
  },
  {
    id: 'stickers-fridge-magnets',
    name: 'Fridge-magnet “Imo”',
    lens: 'Wildcards',
    note: 'The name as three plastic fridge magnets. Drag one and let go to clack it back; drop it on another to swap them (spell “Mio”). Double-click to tidy up.',
    credits: 'Corben by Vernon Adams (OFL, Google Fonts).',
    Demo: FridgeMagnets,
  },
]
