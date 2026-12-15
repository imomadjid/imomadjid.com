import { useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react'

import { playOpenRun, wakeSound } from '#/lib/sound'
import { cn } from '#/lib/utils'

import {
  MESS_RETURNS,
  MESSY,
  TIDY_HOLDS,
  blockInks,
  blockMess,
  driftPose,
  fontSizeOf,
  homeSpring,
  hopCap,
  messOf,
  newBlock,
  restSpring,
  slotSpring,
  unwind,
  useTap,
} from '../concepts/ink-c'
import type { Block, Room } from '../concepts/ink-c'
import {
  atRest,
  createField,
  cssVars,
  kick,
  paintPose,
  poseOf,
  poseStyle,
  setPose,
  setSpeed,
  stepLetter,
  useFrames,
} from '../ink/field'
import { handFont, jitter, mulberry32, useHand } from '../ink/pen'

// ink-tidy-game's word by itself, to set in a paragraph beside other elements: TidyGame
// (../concepts/ink-c.tsx) with its paragraph taken off. It is that component line for line, but
// the paragraph it measures its floor and sides from is passed in, and it keeps no room under
// it: the blocks land in the gap before the next paragraph (a floor 6px higher than the card's,
// to clear that paragraph's first line). Keep the two in step.

export function TidyBlocks({ paragraph }: { paragraph: RefObject<HTMLElement | null> }) {
  useHand()
  const slots = useRef<(HTMLSpanElement | null)[]>([])
  const tiles = useRef<(HTMLSpanElement | null)[]>([])
  const reduce = useReducedMotion()
  const tap = useTap(70)
  const [mess] = useState(() => messOf(11, MESSY.length, blockMess))
  const [field] = useState(() => createField(mess.map((drift) => driftPose(drift, 0, 16))))
  const blocks = useRef<Block[]>(MESSY.split('').map(newBlock))
  // Each spill scatters its own way.
  const spills = useRef(0)
  // How many blocks are out of the word: it shows the empty frame and what a press does.
  const [out, setOut] = useState(0)
  const room = useRef<Room>([])
  const clock = useRef(0)
  const em = useRef(16)
  // When the word was last tidied, on the loop's clock; null while it has never been.
  const tidiedAt = useRef<number | null>(null)
  const drag = useRef<{
    id: number
    index: number
    dx: number
    dy: number
    moved: number
    vx: number
    vy: number
    t: number
  } | null>(null)

  useLayoutEffect(() => {
    em.current = fontSizeOf(paragraph.current)
  }, [paragraph])

  const countOut = () => setOut(blocks.current.filter((block) => block.where !== 'slot').length)

  /** How messy the word in its slot is now: a mess, tidy after tidying, then slowly a mess again. */
  const messNow = (seconds: number) => {
    if (tidiedAt.current === null) return 1
    const t = Math.max(0, Math.min(1, (seconds - tidiedAt.current - TIDY_HOLDS) / MESS_RETURNS))
    return t * t * (3 - 2 * t)
  }

  const measure = () => {
    const text = paragraph.current?.getBoundingClientRect()
    if (!text) return
    room.current = slots.current.map((slot) => {
      const rect = slot?.getBoundingClientRect() ?? text
      // Offsets from the block's own slot: the floor under the paragraph, and its sides.
      return {
        // Here that floor is the gap before the next paragraph, so it stops short of its first line.
        floor: text.bottom + 28 - rect.bottom,
        left: text.left - rect.left,
        right: text.right - rect.right,
      }
    })
  }

  const land = (index: number) => {
    blocks.current[index].where = 'slot'
    tap('subtle')
    countOut()
    if (blocks.current.some((block) => block.where !== 'slot')) return
    // The last one home: the row is tidy, and hops to say so.
    tidiedAt.current = clock.current
    playOpenRun()
    if (!reduce)
      for (const [at] of blocks.current.entries()) kick(field, at, { y: -150 - at * 14 }, hopCap)
  }

  useFrames(
    paragraph,
    (dt, seconds) => {
      clock.current = seconds
      const amount = messNow(seconds)
      for (const [index, block] of blocks.current.entries()) {
        const space = room.current[index]
        if (block.where === 'slot')
          stepLetter(
            field,
            index,
            driftPose(mess[index], seconds, em.current, amount),
            slotSpring,
            dt,
          )
        else if (block.where === 'falling' && space) {
          // Gravity, the floor under the paragraph and its sides, a little bounce, and a tumble.
          const pose = poseOf(field, index)
          block.vy += 1800 * dt
          pose.x += block.vx * dt
          pose.y += block.vy * dt
          pose.turn += block.vr * dt
          if (pose.x < space.left || pose.x > space.right) {
            pose.x = Math.max(space.left, Math.min(space.right, pose.x))
            block.vx *= -0.4
          }
          if (pose.y >= space.floor) {
            pose.y = space.floor
            block.vy *= -0.32
            block.vx *= 0.6
            block.vr *= 0.5
            if (Math.abs(block.vy) < 70) {
              // It comes to rest flat on whichever face is nearest.
              block.where = 'floor'
              block.floorX = Math.max(space.left, Math.min(space.right, pose.x + block.vx * 0.06))
              block.floorTurn = Math.round(pose.turn / 90) * 90
              setSpeed(field, index, { x: block.vx, y: 0, turn: block.vr })
            }
          }
          setPose(field, index, pose)
        } else if (block.where === 'floor' && space)
          stepLetter(
            field,
            index,
            { x: block.floorX, y: space.floor, turn: block.floorTurn, weight: 0 },
            restSpring,
            dt,
          )
        else if (block.where === 'flying' && seconds >= block.flyAt) {
          stepLetter(field, index, atRest(0), homeSpring, dt)
          const pose = poseOf(field, index)
          if (Math.hypot(pose.x, pose.y) < 0.6 && Math.abs(pose.turn) < 2) land(index)
        }
        const tile = tiles.current[index]
        if (tile) paintPose(tile, poseOf(field, index), false)
      }
    },
    !reduce,
  )

  const paintAll = () => {
    for (const [index, tile] of tiles.current.entries())
      if (tile) paintPose(tile, poseOf(field, index), false)
  }

  const spill = () => {
    measure()
    spills.current += 1
    const random = mulberry32(spills.current * 7919)
    // Each block heads for its own stretch of the floor, so they scatter across the paragraph.
    const lanes = [0, 1, 2, 3, 4].sort(() => random() - 0.5)
    for (const [index, block] of blocks.current.entries()) {
      const space = room.current[index]
      if (!space || block.where !== 'slot') continue
      const target =
        space.left + (space.right - space.left) * ((lanes[index] + 0.2 + random() * 0.6) / 5)
      if (reduce) {
        // No tumble: the blocks are simply on the floor.
        block.where = 'floor'
        setPose(field, index, { x: target, y: space.floor, turn: 0 })
        setSpeed(field, index, { x: 0, y: 0, turn: 0 })
        continue
      }
      block.where = 'falling'
      block.vx = (target - poseOf(field, index).x) / 0.75
      block.vy = -180 - random() * 140
      block.vr = jitter(random) * 520
    }
    tap()
    if (reduce) paintAll()
    countOut()
  }

  const sendHome = (index: number, delay = 0) => {
    const block = blocks.current[index]
    if (block.where === 'slot') return
    if (reduce) {
      setPose(field, index, atRest(0))
      setSpeed(field, index, atRest(0))
      paintAll()
      land(index)
      return
    }
    // It turns home the short way round, whichever face it landed on.
    setPose(field, index, { turn: unwind(poseOf(field, index).turn) })
    block.where = 'flying'
    block.flyAt = clock.current + delay
  }

  const onWord = (event: ReactMouseEvent) => {
    wakeSound()
    const tile = event.target instanceof Element ? event.target.closest('[data-block]') : null
    const index = tile instanceof HTMLElement ? Number(tile.dataset.block) : -1
    // A block out of the word answers for itself, on its own pointer events.
    if (index >= 0 && blocks.current[index].where !== 'slot' && event.detail > 0) return
    if (blocks.current.every((block) => block.where === 'slot')) spill()
    // Pressed again, the blocks still out go home in turn.
    else {
      let order = 0
      for (const [at, block] of blocks.current.entries())
        if (block.where === 'falling' || block.where === 'floor') sendHome(at, order++ * 0.09)
    }
  }

  return (
    <button
      type="button"
      aria-label={out > 0 ? 'messy, spilled: tidy it up' : MESSY}
      onClick={onWord}
      className="relative inline-block cursor-pointer rounded-md align-baseline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
    >
      {/* The empty slot: a dashed frame the word's size, with a note in it until a block is back. */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -inset-x-1 top-[0.1em] bottom-[0.02em] grid place-items-center rounded-md border border-dashed border-neutral-400 transition-opacity duration-300 dark:border-neutral-500',
          out > 0 ? 'opacity-100' : 'opacity-0',
        )}
      >
        <span
          className={cn(
            '-rotate-3 text-[1.05em] leading-none whitespace-nowrap text-neutral-500 transition-opacity duration-300 dark:text-neutral-400',
            handFont,
            out === MESSY.length ? 'opacity-100' : 'opacity-0',
          )}
        >
          tidy up?
        </span>
      </span>
      {MESSY.split('').map((char, index) => (
        <span
          key={index}
          ref={(element) => {
            slots.current[index] = element
          }}
          aria-hidden="true"
          className="relative mx-[0.04em] inline-block size-[1.28em] align-[-0.3em]"
        >
          <span
            ref={(element) => {
              tiles.current[index] = element
            }}
            data-block={index}
            className="ink-block absolute inset-0 grid touch-none place-items-center rounded-[0.3em] text-[0.82em] leading-none font-bold text-white select-none"
            style={{
              ...cssVars({ '--ink-block': blockInks[index] }),
              ...poseStyle(driftPose(mess[index], 0, 16), false),
            }}
            onPointerDown={(event) => {
              if (blocks.current[index].where === 'slot' || event.button !== 0) return
              wakeSound()
              measure()
              event.currentTarget.setPointerCapture(event.pointerId)
              const pose = poseOf(field, index)
              blocks.current[index].where = 'held'
              setSpeed(field, index, atRest(0))
              drag.current = {
                id: event.pointerId,
                index,
                dx: event.clientX - pose.x,
                dy: event.clientY - pose.y,
                moved: 0,
                vx: 0,
                vy: 0,
                t: performance.now(),
              }
            }}
            onPointerMove={(event) => {
              const held = drag.current
              if (!held || held.id !== event.pointerId || held.index !== index) return
              const pose = poseOf(field, index)
              const x = event.clientX - held.dx
              const y = event.clientY - held.dy
              const now = performance.now()
              const dt = Math.max(8, now - held.t) / 1000
              held.vx = (x - pose.x) / dt
              held.vy = (y - pose.y) / dt
              held.t = now
              held.moved += Math.hypot(x - pose.x, y - pose.y)
              setPose(field, index, { x, y })
              if (reduce) paintAll()
            }}
            onPointerUp={(event) => {
              const held = drag.current
              if (!held || held.id !== event.pointerId || held.index !== index) return
              drag.current = null
              const pose = poseOf(field, index)
              const near = Math.hypot(pose.x, pose.y) < em.current * 2.4
              // A click, or a block let go by the word, goes home. Let go anywhere else,
              // it drops to the floor again.
              if (held.moved < 4 || near || reduce) {
                blocks.current[index].where = 'floor'
                sendHome(index)
                return
              }
              blocks.current[index].where = 'falling'
              blocks.current[index].vx = Math.max(-600, Math.min(600, held.vx))
              blocks.current[index].vy = Math.max(-600, Math.min(600, held.vy))
              blocks.current[index].vr = blocks.current[index].vx * 0.8
            }}
            onPointerCancel={() => {
              if (drag.current?.index !== index) return
              drag.current = null
              blocks.current[index].where = 'falling'
              blocks.current[index].vx = 0
              blocks.current[index].vy = 0
              blocks.current[index].vr = 0
            }}
          >
            {char}
          </span>
        </span>
      ))}
    </button>
  )
}
