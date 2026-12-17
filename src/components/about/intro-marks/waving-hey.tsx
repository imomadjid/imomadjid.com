import { useAnimate } from 'motion/react'
import { useEffect, useRef } from 'react'

import wavingHand from '#/assets/about/intro-marks/waving-hand.webp?no-inline'
import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { swiftui, toMotion } from '#/lib/transition'

// “Hey,” with a waving hand (Fluent's) between the word and its comma, turned at the wrist. It
// waves once as its word comes into focus and again every so often by itself while it is on
// screen; a hovering pointer gets a lean in, as for a high five, and a press a wave.

const rest = -8
// From wherever the hand is (`null`), so a wave on top of a wave or a lean never jumps.
const fullWave = [null, 14, -8, 14, -4, 10, rest]
const shortWave = [null, 12, -6, 9, rest]
const waveEase = [0.37, 0, 0.3, 1] as const
/** A short wave by itself this often, unless a pointer holds the hand. */
const BEAT = 9000
const LEAN = 1.14

/** “Hey,” for the anchor `'Hey,'`: the word and the hand are one button, which waves. */
export function WavingHey() {
  const calm = useCalm()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const [hand, animate] = useAnimate<HTMLSpanElement>()
  const inFocus = useInFocus(button)
  const onScreen = useOnScreen(button)
  const leaning = useRef(false)
  const waving = useRef(0)

  const wave = (keys: (number | null)[], duration: number) => {
    if (calm || !hand.current) return
    waving.current = performance.now() + duration * 1000
    void animate(
      hand.current,
      { rotate: keys, scale: leaning.current ? LEAN : 1 },
      { rotate: { duration, ease: waveEase }, scale: toMotion(swiftui.snappy) },
    )
  }
  const lean = (on: boolean) => {
    leaning.current = on
    if (calm || !hand.current) return
    // A wave in flight keeps its turn; the lean only lifts it.
    const busy = performance.now() < waving.current
    void animate(
      hand.current,
      busy ? { scale: on ? LEAN : 1 } : { rotate: on ? 16 : rest, scale: on ? LEAN : 1 },
      toMotion(on ? swiftui.snappy : swiftui.bouncy),
    )
  }
  // The handlers above read the latest render's `calm` and hand; the timers below call them.
  const latest = useRef({ wave })
  useEffect(() => {
    latest.current = { wave }
  })

  // The entrance: one wave as the word comes into focus.
  useEffect(() => {
    if (inFocus && !calm) latest.current.wave(fullWave, 0.9)
  }, [inFocus, calm])

  // By itself, now and then, while it can be seen.
  const live = inFocus && onScreen && !calm
  useEffect(() => {
    if (!live) return
    const timer = window.setInterval(() => {
      if (!leaning.current) latest.current.wave(shortWave, 0.7)
    }, BEAT)
    return () => window.clearInterval(timer)
  }, [live])

  return (
    <span className="whitespace-nowrap">
      <button
        ref={button}
        type="button"
        data-cuelume-tap
        onClick={() => wave(fullWave, 0.9)}
        className="cursor-pointer touch-manipulation rounded-md outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring"
      >
        Hey
        <span
          aria-hidden="true"
          // No height on the line: the hand hangs from the baseline, its foot 0.2em under it.
          className="relative ml-[0.22em] inline-block h-0 w-[1.2em]"
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse' && canHover) lean(true)
          }}
          onPointerLeave={() => {
            if (leaning.current) lean(false)
          }}
        >
          <span
            ref={hand}
            className="absolute bottom-[-0.2em] left-0 block size-[1.2em] origin-[70%_90%]"
            style={{ rotate: `${rest}deg` }}
          >
            <img
              src={wavingHand}
              alt=""
              width={72}
              height={72}
              draggable={false}
              decoding="async"
              className="size-full object-contain drop-shadow-[0_1px_1px_rgb(0_0_0/0.18)]"
            />
          </span>
        </span>
      </button>
      ,
    </span>
  )
}
