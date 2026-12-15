import { play } from 'cuelume'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'

import { Lead, labAsset } from '../kit'
import {
  GlassLayer,
  LAND_AT,
  mono,
  useAfter,
  useCalm,
  useCanHover,
  useDepartureMono,
} from './shared'

// A clay pin before "Jakarta" that grows into a little map card: one box set each frame, so the
// glass rim stays a hairline, cropping a map laid out once at its full size.

const CARD = { width: 224, height: 140 }
// The map's window inside the glass, and the tile at 1.5x with Jakarta at the window's middle.
const MAP = { inset: 4, height: 108 }
const TILE = 256 * 1.5
const CENTRE = { x: 0.331 * TILE, y: 0.562 * TILE }
const PAN = 12

type Box = { left: number; top: number; width: number; height: number }

export function MapCard() {
  useDepartureMono()
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const [open, setOpen] = useState(false)
  const [settled, setSettled] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null)
  const pin = useRef<HTMLSpanElement>(null)
  const intent = useRef(0)

  const left = useMotionValue(0)
  const top = useMotionValue(0)
  const width = useMotionValue(0)
  const height = useMotionValue(0)
  const panX = useMotionValue(0)
  const panY = useMotionValue(0)
  const opened = useRef<Box>({ left: 0, top: 0, width: CARD.width, height: CARD.height })
  // The content stays where the open card puts it while the box grows around it.
  const contentX = useTransform(left, (value) => opened.current.left - value)
  const contentY = useTransform(top, (value) => opened.current.top - value)

  const pinBox = (): Box => {
    const outer = anchor.current?.getBoundingClientRect()
    const inner = pin.current?.getBoundingClientRect()
    if (!outer || !inner) return { left: 0, top: 0, width: 0, height: 0 }
    return {
      left: inner.left - outer.left,
      top: inner.top - outer.top,
      width: inner.width,
      height: inner.height,
    }
  }

  useEffect(() => {
    const from = pinBox()
    const to = {
      left: from.left - 4,
      top: from.top - CARD.height - 8,
      width: CARD.width,
      height: CARD.height,
    }
    opened.current = to
    const target = open ? to : from
    if (calm) {
      left.jump(to.left)
      top.jump(to.top)
      width.jump(to.width)
      height.jump(to.height)
      setSettled(open)
      return
    }
    if (!open) setSettled(false)
    const motion = toMotion(swiftui.smooth)
    const runs = [
      animate(left, target.left, motion),
      animate(top, target.top, motion),
      animate(width, target.width, motion),
      animate(height, target.height, motion),
    ]
    // The dot drops in once the card has landed.
    const landing = open ? setTimeout(() => setSettled(true), 420) : 0
    return () => {
      for (const run of runs) run.stop()
      clearTimeout(landing)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- motion values are stable
  }, [open, calm])

  const setOpenWithIntent = (next: boolean, delay: number) => {
    window.clearTimeout(intent.current)
    intent.current = window.setTimeout(() => setOpen(next), delay)
  }

  const toggle = () => {
    window.clearTimeout(intent.current)
    setOpen((was) => {
      play(was ? 'close' : 'open')
      return !was
    })
  }

  const onPan = (event: ReactPointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width - 0.5) * 2
    const y = ((event.clientY - box.top) / box.height - 0.5) * 2
    const motion = toMotion(swiftui.interactive)
    animate(panX, -x * PAN, motion)
    animate(panY, -y * PAN, motion)
  }
  const endPan = () => {
    const motion = toMotion(swiftui.smooth)
    animate(panX, 0, motion)
    animate(panY, 0, motion)
  }

  // A tap outside closes it on a touch screen.
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && anchor.current?.contains(event.target)) return
      setOpen(false)
    }
    const escape = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <span
      ref={anchor}
      className="relative inline-block whitespace-nowrap"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && canHover) setOpenWithIntent(true, 300)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && canHover) setOpenWithIntent(false, 100)
      }}
    >
      <button
        type="button"
        aria-label="Show Jakarta on a map"
        aria-expanded={open}
        className="cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          // A mouse has opened it by hovering; a click keeps it open.
          if (event.detail > 0 && canHover && open) return
          toggle()
        }}
      >
        <span ref={pin} className="relative inline-block h-[1.15em] w-[1.15em] align-[-0.2em]">
          <motion.span
            aria-hidden="true"
            className="live-contact absolute bottom-[0.04em] left-1/2 h-[0.16em] w-[0.5em] -translate-x-1/2 rounded-[50%]"
            initial={false}
            animate={landed || calm ? { opacity: 0.55, scale: 1 } : { opacity: 0.2, scale: 0.6 }}
            transition={toMotion(swiftui.bouncy)}
          />
          <motion.img
            src={labAsset('3d/3dicons/map-pin-clay.png')}
            alt=""
            draggable={false}
            className="live-pin relative block size-full origin-bottom scale-[1.2] select-none"
            initial={false}
            animate={{ y: landed || calm ? 0 : -4 }}
            transition={toMotion(swiftui.bouncy)}
          />
        </span>
        <span className="ml-[2px] font-medium text-neutral-900 dark:text-neutral-100">Jakarta</span>
      </button>

      <motion.span
        aria-hidden={!open}
        className="absolute z-30 block overflow-hidden rounded-2xl"
        style={{ left, top, width, height, pointerEvents: open ? 'auto' : 'none' }}
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={
          calm
            ? { duration: 0.15 }
            : open
              ? { duration: 0.08 }
              : { duration: 0.15, delay: 0.22, ease: 'easeIn' }
        }
        onPointerMove={onPan}
        onPointerLeave={endPan}
      >
        <span className="absolute inset-0 isolate block rounded-[inherit] bg-surface-1/75 backdrop-blur-xl">
          <GlassLayer className="glass-card" />
        </span>
        <motion.span
          className="absolute block"
          style={{
            x: contentX,
            y: contentY,
            width: CARD.width,
            height: CARD.height,
            left: 0,
            top: 0,
          }}
        >
          <span
            className="absolute block overflow-hidden rounded-[12px] bg-neutral-200 dark:bg-neutral-800"
            style={{ left: MAP.inset, top: MAP.inset, right: MAP.inset, height: MAP.height }}
          >
            <motion.img
              src={labAsset('map/osm-standard-z13-6527-4237.png')}
              alt=""
              draggable={false}
              className="live-map-tile absolute max-w-none select-none"
              style={{
                width: TILE,
                height: TILE,
                left: (CARD.width - MAP.inset * 2) / 2 - CENTRE.x,
                top: MAP.height / 2 - CENTRE.y,
                x: panX,
                y: panY,
              }}
            />
            <motion.span
              className="absolute block"
              style={{
                left: (CARD.width - MAP.inset * 2) / 2,
                top: MAP.height / 2,
                x: panX,
                y: panY,
              }}
            >
              <motion.span
                className="live-map-dot absolute block size-2.5 -translate-1/2 rounded-full bg-red-500"
                initial={false}
                animate={settled || calm ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
                transition={
                  settled ? { ...toMotion(swiftui.bouncy), delay: 0.08 } : { duration: 0.1 }
                }
              />
            </motion.span>
          </span>
          <span
            className={`absolute right-3 left-3 flex items-center justify-between text-[11px] leading-none tracking-[0.02em] ${mono}`}
            style={{ top: MAP.inset + MAP.height, height: CARD.height - MAP.height - MAP.inset }}
          >
            <span className="text-neutral-700 dark:text-neutral-200">JAKARTA, ID</span>
            <span className="text-neutral-400 dark:text-neutral-500">© OpenStreetMap</span>
          </span>
        </motion.span>
      </motion.span>
    </span>
  )
}

export function MapCardDemo() {
  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in <MapCard />, but in the fast-paced, messy world
      of tech we’re in, I like to think my love for design, engineering, and product makes me worthy
      of being called a design engineer.
    </Lead>
  )
}
