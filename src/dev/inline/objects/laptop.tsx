import { play } from 'cuelume'
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset } from '../kit'
import { Chip, Chips, InlineObject, useAfter } from './shared'

// A CSS 3D laptop after "design engineer": it opens as the paragraph lands, onto a miniature of
// this homepage, and while hovered its screen swaps between design (a selection box) and
// engineering (code).

const openAngle = 15
const closedAngle = -88

type Screen = 'home' | 'design' | 'engineer'

function MiniHome({ screen }: { screen: Screen }) {
  return (
    <span className="absolute inset-0 block overflow-hidden rounded-[2px] bg-white dark:bg-neutral-900">
      {/* The slats' shadow across the page. */}
      <span className="absolute inset-0 block bg-[repeating-linear-gradient(-55deg,transparent_0_2px,rgb(0_0_0/0.05)_2px_3px)] dark:bg-[repeating-linear-gradient(-55deg,transparent_0_2px,rgb(255_255_255/0.04)_2px_3px)]" />
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={screen === 'engineer' ? 'code' : 'page'}
          className="absolute inset-0 block"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {screen === 'engineer' ? (
            <span className="absolute inset-x-[14%] top-[22%] flex flex-col gap-[1.5px]">
              {[
                ['w-[30%] bg-violet-400', 'w-[40%] bg-sky-400'],
                ['ml-[12%] w-[25%] bg-amber-400', 'w-[35%] bg-emerald-400'],
                ['w-[45%] bg-rose-400'],
              ].map((row, index) => (
                <span key={index} className="flex gap-[1px]">
                  {row.map((bar) => (
                    <span key={bar} className={cn('block h-[1px] rounded-full', bar)} />
                  ))}
                </span>
              ))}
            </span>
          ) : (
            <>
              <span className="absolute top-[18%] left-[14%] block size-[3px] rounded-full bg-neutral-400 dark:bg-neutral-500" />
              <span className="absolute inset-x-[14%] top-[44%] flex flex-col gap-[1.5px]">
                {['w-[72%]', 'w-[64%]', 'w-[70%]', 'w-[40%]'].map((width) => (
                  <span
                    key={width}
                    className={cn(
                      'block h-[1px] rounded-full bg-neutral-300 dark:bg-neutral-600',
                      width,
                    )}
                  />
                ))}
              </span>
              {screen === 'design' && (
                <span className="absolute top-[12%] left-[9%] block size-[6px] border-[0.5px] border-[oklch(0.62_0.19_255)]">
                  {[
                    '-top-px -left-px',
                    '-top-px -right-px',
                    '-bottom-px -left-px',
                    '-bottom-px -right-px',
                  ].map((corner) => (
                    <span
                      key={corner}
                      className={cn(
                        'absolute block size-[1.5px] bg-white ring-[0.5px] ring-[oklch(0.62_0.19_255)]',
                        corner,
                      )}
                    />
                  ))}
                </span>
              )}
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Laptop() {
  const reduce = useReducedMotion()
  const entered = useAfter(700)
  const box = useRef<HTMLButtonElement>(null)
  const lid = useMotionValue(reduce ? openAngle : closedAngle)
  // The screen lights over the last 30% of the opening.
  const dark = useTransform(
    lid,
    [closedAngle, closedAngle * 0.3 + openAngle * 0.7, openAngle],
    [1, 1, 0],
  )
  const tiltX = useSpring(-10, toMotion(swiftui.smooth))
  const tiltY = useSpring(0, toMotion(swiftui.smooth))
  const [hovered, setHovered] = useState(false)
  const [screen, setScreen] = useState<Screen>('home')

  useEffect(() => {
    if (!entered || reduce) return
    void animate(lid, openAngle, toMotion(swiftui.smooth))
  }, [entered, reduce, lid])

  // Hovered, the screen alternates between design and engineering every 900 ms.
  useEffect(() => {
    if (!hovered) return
    let next: Screen = 'design'
    const show = () => {
      setScreen(next)
      next = next === 'design' ? 'engineer' : 'design'
    }
    const first = setTimeout(show, 0)
    const timer = setInterval(show, 900)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [hovered])

  // The laptop turns toward a pointer that comes near it.
  useEffect(() => {
    if (reduce) return
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const rect = box.current?.getBoundingClientRect()
      if (!rect) return
      const dx = event.clientX - (rect.left + rect.width / 2)
      const dy = event.clientY - (rect.top + rect.height / 2)
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / 180)
      tiltY.set(Math.max(-1, Math.min(1, dx / 90)) * 12 * near)
      tiltX.set(-10 - Math.max(-1, Math.min(1, dy / 90)) * 12 * near)
    }
    addEventListener('pointermove', onMove)
    return () => removeEventListener('pointermove', onMove)
  }, [reduce, tiltX, tiltY])

  const closeAndOpen = async () => {
    play('close')
    if (reduce) return
    await animate(lid, closedAngle, toMotion(swiftui.snappy))
    play('open')
    await animate(lid, openAngle, toMotion(swiftui.bouncy))
  }

  return (
    <button
      ref={box}
      type="button"
      aria-label="Laptop"
      onClick={() => void closeAndOpen()}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => {
        setHovered(false)
        setScreen('home')
      }}
      className="relative -my-2 mr-px ml-1 inline-block h-[1.1em] w-[1.7em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.25em] outline-none [perspective:90px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 block [transform-style:preserve-3d]"
        style={{ rotateX: tiltX, rotateY: tiltY }}
      >
        <motion.span
          className="absolute inset-x-[0.15em] bottom-[0.14em] block h-[0.8em] origin-bottom [transform-style:preserve-3d]"
          style={{ rotateX: lid }}
        >
          {/* The screen side: a black bezel round the mini homepage. */}
          <span className="absolute inset-0 block rounded-t-[3px] rounded-b-[1px] bg-neutral-900 p-[1.5px] [backface-visibility:hidden] dark:bg-neutral-950 dark:ring-[0.5px] dark:ring-neutral-600">
            <span className="relative block size-full dark:brightness-90">
              <MiniHome screen={screen} />
              <motion.span
                className="absolute inset-0 block rounded-[2px] bg-black"
                style={{ opacity: dark }}
              />
            </span>
          </span>
          {/* The lid's back, seen as it closes. */}
          <span className="absolute inset-0 block [transform:rotateY(180deg)] rounded-t-[3px] bg-linear-to-b from-neutral-200 to-neutral-300 [backface-visibility:hidden] dark:from-neutral-600 dark:to-neutral-700" />
        </motion.span>
        {/* The base, seen from the front: a slab wider at the bottom, its hinge a darker line. */}
        <span className="absolute inset-x-0 bottom-0 block h-[0.15em] bg-linear-to-b from-neutral-200 to-neutral-300 shadow-[0_1px_2px_rgb(0_0_0/0.15)] [clip-path:polygon(7%_0,93%_0,100%_100%,0_100%)] dark:from-neutral-600 dark:to-neutral-700">
          <span className="absolute inset-x-[7%] top-0 block h-[0.5px] bg-neutral-400 dark:bg-neutral-800" />
          <span className="absolute top-0 left-1/2 block h-[35%] w-[18%] -translate-x-1/2 rounded-b-[1px] bg-neutral-300 dark:bg-neutral-800" />
        </span>
      </motion.span>
    </button>
  )
}

function LaptopDemo() {
  const [compare, setCompare] = useState<'css' | 'fluent' | 'clay'>('css')
  return (
    <div>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
        of tech we’re in, I like to think my love for design, engineering, and product makes me
        worthy of being called a design engineer{' '}
        {compare === 'css' ? (
          <Laptop />
        ) : (
          <InlineObject
            src={labAsset(
              compare === 'fluent' ? '3d/fluent/laptop.png' : '3d/3dicons/computer-clay.png',
            )}
            size="1.3em"
            align="-0.28em"
            clay={compare === 'clay'}
            className="-my-2"
          />
        )}
        .
      </Lead>
      <Chips>
        <Chip on={compare === 'css'} onToggle={() => setCompare('css')}>
          CSS 3D
        </Chip>
        <Chip on={compare === 'fluent'} onToggle={() => setCompare('fluent')}>
          Fluent PNG
        </Chip>
        <Chip on={compare === 'clay'} onToggle={() => setCompare('clay')}>
          clay PNG
        </Chip>
      </Chips>
    </div>
  )
}

export const laptopDemo = LaptopDemo
