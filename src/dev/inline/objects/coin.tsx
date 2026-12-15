import { play } from 'cuelume'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { useSleepFocus } from '#/lib/sleep-focus-client'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset } from '../kit'
import { Chip, Chips, isJakartaDay, useAfter, useJakartaTime, floatingPill } from './shared'

// A two-faced clay coin after "Jakarta": the sun by day there, the moon by night, and the moon
// with a "z" while Imo's phone is in its Sleep Focus.

type Face = 'sun' | 'moon'

/** The small "z" a sleeping moon wears, ringed in the wall's colour. */
function SleepyZ({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'objects-ringed pointer-events-none absolute -top-[0.12em] -right-[0.1em] text-[0.38em] leading-none font-semibold text-neutral-500 dark:text-neutral-300',
        className,
      )}
    >
      z
    </span>
  )
}

/** The coin's caption under it after a click. */
function Caption({ text }: { text: string }) {
  return (
    <motion.span
      aria-hidden="true"
      className={cn(floatingPill, 'top-full mt-1.5')}
      style={{ x: '-50%' }}
      initial={{ opacity: 0, y: -4, scale: 0.92, filter: 'blur(3px)' }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -2, scale: 0.96, filter: 'blur(2px)' }}
      transition={toMotion(swiftui.snappy)}
    >
      {text}
    </motion.span>
  )
}

function useCoinState(previewAsleep: boolean) {
  const time = useJakartaTime()
  const asleep = useSleepFocus() || previewAsleep
  const day = isJakartaDay(time.hour)
  const face: Face = day && !asleep ? 'sun' : 'moon'
  const label = asleep ? 'Imo’s asleep' : day ? 'Daytime in Jakarta' : 'Night in Jakarta'
  const late = time.hour >= 22 || time.hour < 6
  const caption = asleep
    ? `It’s ${time.label} in Jakarta. Sleep Focus is on`
    : late
      ? `It’s ${time.label} in Jakarta, he’s probably asleep`
      : `It’s ${time.label} in Jakarta, he’s awake`
  return { face, asleep, label, caption }
}

function FlipCoin({ previewAsleep }: { previewAsleep: boolean }) {
  const reduce = useReducedMotion()
  const entered = useAfter(700)
  const { face, asleep, label, caption } = useCoinState(previewAsleep)
  // The coin's turn in degrees: 0 shows the sun, 180 the moon.
  const resting = face === 'sun' ? 0 : 180
  const turn = useMotionValue(reduce ? resting : resting + 180)
  const tiltX = useSpring(0, toMotion(swiftui.interactive))
  const tiltY = useSpring(0, toMotion(swiftui.interactive))
  const [captioned, setCaptioned] = useState(false)
  const back = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Flip from the wrong face to the right one once the paragraph lands, and follow the state
  // (a live change in the sleep state flips it silently).
  useEffect(() => {
    if (!entered) return
    const target = turn.get() + ((((resting - turn.get()) % 360) + 540) % 360) - 180
    if (reduce) turn.set(target)
    else void animate(turn, target, toMotion(swiftui.snappy))
  }, [entered, resting, reduce, turn])
  useEffect(() => () => clearTimeout(back.current), [])

  const flip = () => {
    play('toggle')
    const home = turn.get()
    const other = home + 180
    if (reduce) turn.set(other)
    else void animate(turn, other, toMotion(swiftui.bouncy))
    setCaptioned(true)
    clearTimeout(back.current)
    back.current = setTimeout(() => {
      setCaptioned(false)
      if (reduce) turn.set(home)
      else void animate(turn, home, toMotion(swiftui.bouncy))
    }, 3000)
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={flip}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || reduce) return
        const box = event.currentTarget.getBoundingClientRect()
        tiltY.set(((event.clientX - box.left) / box.width - 0.5) * 36)
        tiltX.set(-((event.clientY - box.top) / box.height - 0.5) * 36)
      }}
      onPointerLeave={() => {
        tiltX.set(0)
        tiltY.set(0)
      }}
      className="relative -my-2 ml-0.5 inline-block size-[1.15em] cursor-pointer touch-manipulation rounded-full p-0 align-[-0.2em] outline-none [perspective:120px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 block [transform-style:preserve-3d]"
        style={{ rotateX: tiltX, rotateY: tiltY }}
      >
        <motion.span
          className="absolute inset-0 block [transform-style:preserve-3d]"
          style={{ rotateY: turn }}
        >
          <span className="objects-clay absolute inset-0 block rounded-full [--clay:#f6efe1] [backface-visibility:hidden] dark:[--clay:#cfc6b4]">
            <img
              src={labAsset('3d/3dicons/sun-clay.png')}
              alt=""
              draggable={false}
              className="objects-clay-png absolute inset-[14%] size-[72%] object-contain"
            />
          </span>
          {/* The coin's edge, which shows its thickness mid-flip. */}
          <span className="absolute inset-y-[3%] left-1/2 -ml-[0.06em] block w-[0.12em] [transform:rotateY(90deg)] rounded-full bg-neutral-300 dark:bg-neutral-700" />
          <span className="objects-clay absolute inset-0 block [transform:rotateY(180deg)] rounded-full [--clay:#e8eaf0] [backface-visibility:hidden] dark:[--clay:#b9bcc6]">
            <img
              src={labAsset('3d/3dicons/moon-clay.png')}
              alt=""
              draggable={false}
              className="objects-clay-png absolute inset-[16%] size-[68%] object-contain"
            />
            {asleep && <SleepyZ />}
          </span>
        </motion.span>
      </motion.span>
      <AnimatePresence>{captioned && <Caption text={caption} />}</AnimatePresence>
    </button>
  )
}

/** The sticker variant: die-cut stickers that peel off and slap on instead of flipping. */
function PeelSticker({ previewAsleep }: { previewAsleep: boolean }) {
  const reduce = useReducedMotion()
  const entered = useAfter(700)
  const { face, asleep, label, caption } = useCoinState(previewAsleep)
  const [override, setOverride] = useState<Face | null>(null)
  const [captioned, setCaptioned] = useState(false)
  const back = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(back.current), [])

  const current = override ?? face
  // Slaps on once the paragraph lands.
  const shown = entered || reduce

  const flip = () => {
    play('toggle')
    setOverride(face === 'sun' ? 'moon' : 'sun')
    setCaptioned(true)
    clearTimeout(back.current)
    back.current = setTimeout(() => {
      setOverride(null)
      setCaptioned(false)
    }, 3000)
  }

  const sticker = (which: Face) =>
    labAsset(which === 'sun' ? 'stickers/sun-sticker.png' : 'stickers/crescent-moon-sticker.png')

  return (
    <button
      type="button"
      aria-label={label}
      onClick={flip}
      className="relative mx-1 -my-2 inline-block size-[1.3em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.32em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <AnimatePresence initial={false}>
        {shown && (
          <motion.span
            key={current}
            aria-hidden="true"
            className="absolute inset-0 block origin-bottom-left"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.35, rotate: -14 }}
            animate={{ opacity: 1, scale: 1, rotate: -8, y: 0 }}
            exit={
              reduce
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    y: -12,
                    rotate: 6,
                    rotateX: 35,
                    skewX: -8,
                    transition: { duration: 0.45, ease: [0.3, 0, 0.4, 1] },
                  }
            }
            transition={toMotion(swiftui.bouncy)}
          >
            <img src={sticker(current)} alt="" draggable={false} className="size-full" />
            {asleep && current === 'moon' && (
              <img
                src={labAsset('stickers/zzz-sticker.png')}
                alt=""
                draggable={false}
                className="absolute -top-[0.3em] -right-[0.35em] size-[0.7em] rotate-12"
              />
            )}
          </motion.span>
        )}
      </AnimatePresence>
      <AnimatePresence>{captioned && <Caption text={caption} />}</AnimatePresence>
    </button>
  )
}

function SunMoonCoin() {
  const [previewAsleep, setPreviewAsleep] = useState(false)
  const [sticker, setSticker] = useState(false)
  return (
    <div>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta{' '}
        {sticker ? (
          <PeelSticker previewAsleep={previewAsleep} />
        ) : (
          <FlipCoin previewAsleep={previewAsleep} />
        )}
        , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
        engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <Chips>
        <Chip on={previewAsleep} onToggle={() => setPreviewAsleep((on) => !on)}>
          preview asleep
        </Chip>
        <Chip on={sticker} onToggle={() => setSticker((on) => !on)}>
          sticker
        </Chip>
      </Chips>
    </div>
  )
}

export const sunMoonCoin = SunMoonCoin
