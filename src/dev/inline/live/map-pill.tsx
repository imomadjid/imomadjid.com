import { play } from 'cuelume'
import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { aboutCopy, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import { JakartaMap } from './jakarta-map'
import { jakartaBay, jakartaMapPoint, jakartaPill } from './jakarta-map-data'
import type { JakartaMap as MapData } from './jakarta-map-data'
import { clampedLeft, LAND_AT, useAfter, useCalm, useCanHover } from './shared'

import './live-a.css'

// A small map of Jakarta's coast as a pill leading "Jakarta": the bay's water above, the city
// below, no marker and no labels. Hovering, focusing or pressing it (or the word) lifts a copy out
// of the pill that grows into the whole bay, the map zooming out inside it as it grows.

const CARD = { width: 264, height: 176 }
const GAP = 10
const RADIUS = 18

type Box = { left: number; top: number; width: number; height: number }
const mix = (from: number, to: number, t: number) => from + (to - from) * t

// The pill's bounds inside the bay map, in the bay's units: where the zoom starts from.
const [pillWest, pillNorth] = jakartaMapPoint(
  jakartaBay,
  jakartaPill.bounds.west,
  jakartaPill.bounds.north,
)
const [pillEast, pillSouth] = jakartaMapPoint(
  jakartaBay,
  jakartaPill.bounds.east,
  jakartaPill.bounds.south,
)
const NEAR = {
  x: pillWest,
  y: pillNorth,
  width: pillEast - pillWest,
  height: pillSouth - pillNorth,
}
const FAR = { x: 0, y: 0, width: jakartaBay.width, height: jakartaBay.height }
// The bay map is laid out once at the card's size, this many px to a unit.
const LAID = CARD.width / jakartaBay.width

// A ferry's run from Sunda Kelapa out towards the Thousand Islands.
const HARBOUR = { lon: 106.812, lat: -6.098 }
const OUT_TO_SEA = { lon: 106.728, lat: -6.022 }

/** A boat crossing the bay and back, slowly: a white speck on the water, sized in screen px. */
function Ferry({ map, px }: { map: MapData; px: number }) {
  const [ax, ay] = jakartaMapPoint(map, HARBOUR.lon, HARBOUR.lat)
  const [bx, by] = jakartaMapPoint(map, OUT_TO_SEA.lon, OUT_TO_SEA.lat)
  // SAFETY: CSSProperties has no index for custom properties; these are numbers.
  const route = { '--ax': ax, '--ay': ay, '--bx': bx, '--by': by } as CSSProperties
  return (
    <svg
      viewBox={`0 0 ${map.width} ${map.height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <g className="livea-ferry" style={route}>
        <circle r={px * 2.2} fill="white" opacity={0.35} />
        <circle r={px} fill="white" />
      </g>
    </svg>
  )
}

export function MapPill() {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const [open, setOpen] = useState(false)
  // The bay map is heavy, so it mounts the first time the pill is reached for.
  const [armed, setArmed] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const intent = useRef(0)
  const running = useAmbient(anchor)

  // How far the copy has grown out of the pill: 0 on it, 1 the whole bay.
  const grown = useMotionValue(0)
  const from = useRef<Box>({ left: 0, top: 0, width: 35.2, height: 20.8 })
  const to = useRef<Box>({ left: 0, top: -CARD.height - GAP, ...CARD })
  // With reduced motion nothing grows: the card is at its full size, and `grown` only fades it.
  const still = useRef(calm)
  useEffect(() => {
    still.current = calm
  }, [calm])
  const shape = (t: number) => (still.current ? 1 : t)
  const left = useTransform(grown, (t) => mix(from.current.left, to.current.left, shape(t)))
  const top = useTransform(grown, (t) => mix(from.current.top, to.current.top, shape(t)))
  const width = useTransform(grown, (t) => mix(from.current.width, to.current.width, shape(t)))
  const height = useTransform(grown, (t) => mix(from.current.height, to.current.height, shape(t)))
  const opacity = useTransform(grown, (t) => (still.current ? t : Math.min(1, t / 0.05)))
  // A die-cut rim and a shadow that lifts with it.
  const shadow = useTransform(grown, (value) => {
    const t = shape(value)
    return `0 0 0 ${mix(1.5, 3, t).toFixed(2)}px var(--livea-rim), 0 ${mix(1, 10, t).toFixed(1)}px ${mix(2, 28, t).toFixed(1)}px rgb(0 0 0 / ${mix(0.25, 0.22, t).toFixed(3)})`
  })
  // The laid-out bay map, placed so the region shown covers the box and stays centred in it.
  const view = (value: number) => {
    const t = shape(value)
    const region = {
      x: mix(NEAR.x, FAR.x, t),
      y: mix(NEAR.y, FAR.y, t),
      width: mix(NEAR.width, FAR.width, t),
      height: mix(NEAR.height, FAR.height, t),
    }
    const box = {
      width: mix(from.current.width, to.current.width, t),
      height: mix(from.current.height, to.current.height, t),
    }
    const perUnit = Math.max(box.width / region.width, box.height / region.height)
    return {
      scale: perUnit / LAID,
      x: box.width / 2 - (region.x + region.width / 2) * perUnit,
      y: box.height / 2 - (region.y + region.height / 2) * perUnit,
    }
  }
  const mapScale = useTransform(grown, (t) => view(t).scale)
  const mapX = useTransform(grown, (t) => view(t).x)
  const mapY = useTransform(grown, (t) => view(t).y)

  const measure = () => {
    const outer = anchor.current?.getBoundingClientRect()
    const inner = pill.current?.getBoundingClientRect()
    if (!outer || !inner) return
    from.current = {
      left: inner.left - outer.left,
      top: inner.top - outer.top,
      width: inner.width,
      height: inner.height,
    }
    to.current = {
      left: clampedLeft(anchor.current, CARD.width),
      top: inner.top - outer.top - CARD.height - GAP,
      ...CARD,
    }
  }

  useEffect(() => {
    if (open) measure()
    // One spring, retargeted: a second press turns it round from where it is.
    const run = animate(
      grown,
      open ? 1 : 0,
      calm ? { duration: 0.15 } : toMotion(open ? swiftui.smooth : spring(0.38)),
    )
    return () => run.stop()
  }, [open, calm, grown])

  const openSoon = (next: boolean, delay: number) => {
    window.clearTimeout(intent.current)
    intent.current = window.setTimeout(() => setOpen(next), delay)
  }
  useEffect(() => () => window.clearTimeout(intent.current), [])

  // A tap outside or Escape puts it back.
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
      data-ambient={ambientAttr(running)}
      className="livea-map relative inline-block whitespace-nowrap"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse' || !canHover) return
        setArmed(true)
        openSoon(true, 140)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && canHover) openSoon(false, 120)
      }}
    >
      <button
        type="button"
        aria-label="Jakarta: show the bay on a map"
        aria-expanded={open}
        className="cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onFocus={(event) => {
          setArmed(true)
          if (event.currentTarget.matches(':focus-visible')) setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          setArmed(true)
          window.clearTimeout(intent.current)
          // A mouse has opened it by hovering; a click keeps it open.
          if (event.detail > 0 && canHover && open) return
          play(open ? 'close' : 'open')
          setOpen(!open)
        }}
      >
        <motion.span
          ref={pill}
          aria-hidden="true"
          className="livea-pill relative inline-block h-[1.3em] w-[2.2em] rounded-full align-[-0.3em]"
          initial={false}
          animate={landed || calm ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
          transition={toMotion(swiftui.bouncy)}
        >
          <span className="absolute inset-0 block overflow-hidden rounded-full">
            <JakartaMap map="pill" className="block size-full" />
            <Ferry map={jakartaPill} px={2.6} />
          </span>
        </motion.span>
        <span className="ml-[0.32em]">Jakarta</span>
      </button>

      {armed && (
        <motion.span
          aria-hidden="true"
          data-ambient={ambientAttr(running && open)}
          className="pointer-events-none absolute z-30 block overflow-hidden"
          style={{
            left,
            top,
            width,
            height,
            opacity,
            boxShadow: shadow,
            borderRadius: RADIUS,
          }}
        >
          <motion.span
            className="absolute top-0 left-0 block origin-top-left will-change-transform"
            style={{ ...CARD, x: mapX, y: mapY, scale: mapScale }}
          >
            <JakartaMap map="bay" className="block size-full" />
            <Ferry map={jakartaBay} px={2.2} />
          </motion.span>
        </motion.span>
      )}
    </span>
  )
}

const [before, after] = aboutCopy.intro.split('Jakarta')

export function MapPillDemo() {
  return (
    <Lead>
      {before}
      <MapPill />
      {after}
    </Lead>
  )
}
