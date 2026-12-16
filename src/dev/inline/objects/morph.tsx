import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import type { Spring, SpringState } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, labAsset } from '../kit'
import { deviceSymbolViewBox, deviceSymbols, symbolPath } from '../scout/device-symbols'
import type { DeviceSymbolName, SymbolRect } from '../scout/device-symbols'
import { useBeat, useLive } from './ambient'
import { Chip, Chips, useCanHover } from './shared'

// One device after "web and mobile" that is an iPhone 18 Pro, then an iPhone Duo (closed), an
// iPad Pro and a MacBook Pro, and an iPhone again: the same seven rounded boxes (base, scoop,
// frame, hinge, bezel, screen, cutout) reshaped into each, to proportions measured off Apple's
// product images, with that device's default wallpaper on its screen. A second look draws the
// same four as line symbols in the manner of SF Symbols.

// ---------------------------------------------------------------------------------------------
// Values on springs

/**
 * Moves a row of numbers toward `target` on springs and hands them to `draw` each frame. A new
 * target turns the moving values round with their speed, so stepping on mid-morph never restarts
 * or piles up; `still` (reduced motion) jumps instead.
 */
function useSprung(
  target: readonly number[],
  springs: readonly Spring[],
  tolerances: readonly number[],
  draw: (values: readonly number[]) => void,
  still: boolean,
) {
  const state = useRef<SpringState | null>(null)
  const latest = useRef(draw)
  useLayoutEffect(() => {
    latest.current = draw
  })
  useLayoutEffect(() => {
    const current = (state.current ??= { values: [...target], velocities: target.map(() => 0) })
    if (still) {
      current.values = [...target]
      current.velocities = target.map(() => 0)
      latest.current(current.values)
      return
    }
    latest.current(current.values)
    let frame = 0
    let last: number | null = null
    const tick = (now: number) => {
      // A frame after a pause (a hidden tab) counts as one frame, not the whole pause.
      const dt = Math.min((now - (last ?? now)) / 1000, 1 / 30)
      last = now
      const settled = stepSprings(current, target, springs, tolerances, dt)
      latest.current(current.values)
      frame = settled ? 0 : requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, springs, tolerances, still])
}

/** Shapes move on SwiftUI's `.snappy`; colours and opacities on `.smooth`, which never overshoots. */
const shapeSpring = springOf(swiftui.snappy)
const fadeSpring = springOf(swiftui.smooth)

// ---------------------------------------------------------------------------------------------
// The devices, as boxes

/** A rounded box: left, top, width, height, then corner radii from the top left, clockwise. */
type Box = readonly [number, number, number, number, number, number, number, number]
type Rgb = readonly [number, number, number]

// The frame every device sits in, centred: 32 x 26, so 1.6em by 1.3em on the line.
const frame = { width: 32, height: 26 }

/** A box `w` x `h`, centred on the frame and moved by (`dx`, `dy`). */
const centred = (
  w: number,
  h: number,
  r: readonly [number, number, number, number],
  dx = 0,
  dy = 0,
): Box => [(frame.width - w) / 2 + dx, (frame.height - h) / 2 + dy, w, h, ...r]
const round = (r: number) => [r, r, r, r] as const

const boxPath = ([x, y, w, h, ...radii]: readonly number[]) => {
  const width = Math.max(w ?? 0, 0)
  const height = Math.max(h ?? 0, 0)
  const most = Math.min(width, height) / 2
  const [tl = 0, tr = 0, br = 0, bl = 0] = radii.map((each) => Math.min(Math.max(each, 0), most))
  const left = x ?? 0
  const top = y ?? 0
  const f = (n: number) => n.toFixed(3)
  return [
    `M${f(left + tl)} ${f(top)}`,
    `L${f(left + width - tr)} ${f(top)}A${f(tr)} ${f(tr)} 0 0 1 ${f(left + width)} ${f(top + tr)}`,
    `L${f(left + width)} ${f(top + height - br)}A${f(br)} ${f(br)} 0 0 1 ${f(left + width - br)} ${f(top + height)}`,
    `L${f(left + bl)} ${f(top + height)}A${f(bl)} ${f(bl)} 0 0 1 ${f(left)} ${f(top + height - bl)}`,
    `L${f(left)} ${f(top + tl)}A${f(tl)} ${f(tl)} 0 0 1 ${f(left + tl)} ${f(top)}Z`,
  ].join('')
}

const parts = ['base', 'scoop', 'frame', 'hinge', 'bezel', 'screen', 'cutout'] as const
type Part = (typeof parts)[number]

type Device = Record<Part, Box> & {
  name: string
  /** The frame's metal, lit from above: its top and its bottom. */
  metal: readonly [Rgb, Rgb]
  /** Whether the base and its scoop, the hinge and the cutout show (1) or hide (0). */
  based: 0 | 1
  hinged: 0 | 1
  cut: 0 | 1
  /** The wallpaper files under `wallpapers/`: one, or a light and a dark page's. */
  wallpaper: readonly [string] | readonly [light: string, dark: string]
}

// At text size a frame and bezel to scale are a fifth of a pixel each. They are drawn about twice
// life size, which is the least that still shows, and the cutouts a little larger than life.
const ring = 0.3
const black = 0.42

// iPhone 18 Pro, Burgundy. Body 0.475 wide for its height, corners 17% of its width, the
// narrower Dynamic Island 22.5% wide just under the screen's top.
function iphone(): Device {
  const h = 25.4
  const w = h * 0.475
  const r = w * 0.17
  const inset = ring + black
  return {
    name: 'iPhone 18 Pro',
    frame: centred(w, h, round(r)),
    bezel: centred(w - ring * 2, h - ring * 2, round(r - ring)),
    screen: centred(w - inset * 2, h - inset * 2, round(r - inset)),
    cutout: centred(w * 0.235, 1, round(0.5), 0, -h / 2 + inset + 0.42 + 0.5),
    // Nothing beside or under a phone: the hinge, base and scoop wait behind it.
    hinge: centred(0.5, h - r * 2, round(0.2), -w / 2 + 0.6),
    base: centred(w - r * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    metal: [
      [153, 96, 105],
      [90, 48, 56],
    ],
    based: 0,
    hinged: 0,
    cut: 1,
    wallpaper: ['iphone-18-pro-burgundy.webp'],
  }
}

// iPhone Duo, closed, Star White. Far squatter (0.71), a titanium hinge spine down the left with
// nearly square corners, large corners on the right, and one round camera hole at the top right.
function duo(): Device {
  const h = 24.4
  const w = h * 0.71
  const spine = 0.95
  const small = w * 0.03
  const large = w * 0.15
  const inset = ring + black
  // The screen's box: everything right of the spine and its seam.
  const left = -w / 2 + spine
  const screenWidth = w - spine - inset
  const screenX = left + screenWidth / 2
  const hole = 1.3
  return {
    name: 'iPhone Duo',
    frame: centred(w, h, [small, large, large, small]),
    hinge: centred(spine - 0.3, h - 0.5, round(0.2), -w / 2 + 0.15 + (spine - 0.3) / 2),
    bezel: centred(
      w - spine - ring + 0.12,
      h - ring * 2,
      [0.25, large - ring, large - ring, 0.25],
      (spine - 0.12 - ring) / 2,
    ),
    screen: centred(
      screenWidth - 0.1,
      h - inset * 2,
      [0.2, large - inset, large - inset, 0.2],
      screenX + 0.05,
    ),
    cutout: centred(hole, hole, round(hole / 2), w / 2 - w * 0.125, -h / 2 + w * 0.135),
    base: centred(w - large * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    metal: [
      [205, 201, 192],
      [158, 154, 145],
    ],
    based: 0,
    hinged: 1,
    cut: 1,
    wallpaper: ['iphone-duo-outer-light.webp', 'iphone-duo-outer-dark.webp'],
  }
}

// iPad Pro (M5), 13-inch, landscape, Space Black: 1.307 wide for its height, an even black
// bezel 3.1% of its width, corners 3.8%, and no cutout (its camera hides in the bezel).
function ipad(): Device {
  const w = 28
  const h = w / 1.307
  const r = w * 0.042
  const edge = 0.22
  const inset = edge + w * 0.031
  return {
    name: 'iPad Pro',
    frame: centred(w, h, round(r)),
    bezel: centred(w - edge * 2, h - edge * 2, round(r - edge)),
    screen: centred(w - inset * 2, h - inset * 2, round(w * 0.019)),
    // The camera is a point in the middle of the long edge's bezel, and doesn't show.
    cutout: centred(0.4, 0.4, round(0.2), 0, -h / 2 + inset / 2),
    hinge: centred(0.5, h - r * 2, round(0.2), -w / 2 + 0.6),
    base: centred(w - r * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    metal: [
      [92, 90, 94],
      [48, 46, 50],
    ],
    based: 0,
    hinged: 0,
    cut: 0,
    wallpaper: ['ipad-pro-landscape.webp'],
  }
}

// MacBook Pro with PROLED XDR Display, Space Black: a lid 1.49 wide for its height with a thin
// even bezel, the small Dynamic Island floating just under it, and a base slab wider than the
// lid with a thumb scoop a fifth of the lid's width.
function macbook(): Device {
  const lid = 27
  const lidHeight = lid / 1.49
  const baseWidth = lid * 1.17
  const baseHeight = 1.4
  const total = lidHeight + baseHeight
  const top = -total / 2
  const edge = 0.12
  const inset = 0.52
  const screenHeight = lidHeight - inset - 0.62
  return {
    name: 'MacBook Pro',
    frame: centred(lid, lidHeight, [0.6, 0.6, 0.1, 0.1], 0, top + lidHeight / 2),
    bezel: centred(
      lid - edge * 2,
      lidHeight - edge,
      [0.5, 0.5, 0, 0],
      0,
      top + edge + (lidHeight - edge) / 2,
    ),
    screen: centred(
      lid - inset * 2,
      screenHeight,
      [0.3, 0.3, 0.15, 0.15],
      0,
      top + inset + screenHeight / 2,
    ),
    cutout: centred(1.55, 0.62, round(0.31), 0, top + inset + 0.3 + 0.31),
    hinge: centred(0.5, lidHeight - 2, round(0.2), -lid / 2 + 0.6, top + lidHeight / 2),
    base: centred(
      baseWidth,
      baseHeight,
      [0.25, 0.25, 0.7, 0.7],
      0,
      top + lidHeight + baseHeight / 2,
    ),
    scoop: centred(lid * 0.2, 0.42, [0, 0, 0.3, 0.3], 0, top + lidHeight + 0.21),
    metal: [
      [70, 68, 72],
      [38, 36, 40],
    ],
    based: 1,
    hinged: 0,
    cut: 1,
    wallpaper: ['macbook-pro-proled.webp'],
  }
}

// Smallest to largest, so the loop reads phone, foldable, tablet, laptop: mobile to web.
const devices = [iphone(), duo(), ipad(), macbook()]
const PHONE = 0
const LAPTOP = 3

// A device as one row of numbers: its boxes, its metal, what shows, then each wallpaper's share.
const boxAt = (part: Part) => parts.indexOf(part) * 8
const METAL = parts.length * 8
const SHOWS = METAL + 6
const WALLS = SHOWS + 3
const realTargets = devices.map((device, index) => [
  ...parts.flatMap((part) => device[part]),
  ...device.metal[0],
  ...device.metal[1],
  device.based,
  device.hinged,
  device.cut,
  ...devices.map((_, other) => (other === index ? 1 : 0)),
])
const realSprings = realTargets[0]?.map((_, index) => (index < METAL ? shapeSpring : fadeSpring))
const realTolerances = realTargets[0]?.map((_, index) =>
  index < METAL ? 0.004 : index < SHOWS ? 0.4 : 0.004,
)

const unit = (value: number | undefined) => Math.min(Math.max(value ?? 0, 0), 1)

/** The four devices as small, accurate drawings, each with its own wallpaper. */
export function RealDevices({ index, still }: { index: number; still: boolean }) {
  const id = useId()
  const nodes = useRef(new Map<string, SVGElement>())
  const node = (name: string) => (element: SVGElement | null) => {
    if (element) nodes.current.set(name, element)
    else nodes.current.delete(name)
  }

  const draw = (values: readonly number[]) => {
    const put = (name: string, attribute: string, value: string) =>
      nodes.current.get(name)?.setAttribute(attribute, value)
    for (const part of parts) {
      const at = boxAt(part)
      const d = boxPath(values.slice(at, at + 8))
      put(part, 'd', d)
      if (part === 'frame') put('rim', 'd', d)
      if (part === 'screen') put('clip', 'd', d)
    }
    const rgb = (at: number) =>
      `rgb(${[0, 1, 2].map((channel) => Math.round(unit((values[at + channel] ?? 0) / 255) * 255)).join(' ')})`
    put('metal-top', 'stop-color', rgb(METAL))
    put('metal-bottom', 'stop-color', rgb(METAL + 3))
    put('base', 'opacity', String(unit(values[SHOWS])))
    put('scoop', 'opacity', String(unit(values[SHOWS])))
    put('hinge', 'opacity', String(unit(values[SHOWS + 1])))
    put('cutout', 'opacity', String(unit(values[SHOWS + 2])))

    // Each wallpaper fills the screen as it is now, and they blend by their shares: a layer's
    // opacity is its share of everything up to it, so the sum never dims mid-morph.
    const [x = 0, y = 0, w = 0, h = 0] = values.slice(boxAt('screen'))
    let below = 0
    for (const [wall] of devices.entries()) {
      const share = unit(values[WALLS + wall])
      below += share
      put(`wall-${wall}`, 'opacity', below > 0 ? String(share / below) : '0')
      for (const file of [0, 1]) {
        const name = `wall-${wall}-${file}`
        put(name, 'x', x.toFixed(3))
        put(name, 'y', y.toFixed(3))
        put(name, 'width', Math.max(w, 0).toFixed(3))
        put(name, 'height', Math.max(h, 0).toFixed(3))
      }
    }
  }

  const target = realTargets[index] ?? realTargets[0]
  useSprung(target ?? [], realSprings ?? [], realTolerances ?? [], draw, still)

  return (
    <svg
      viewBox={`0 0 ${frame.width} ${frame.height}`}
      aria-hidden="true"
      className="block size-full overflow-visible drop-shadow-[0_0.5px_0.5px_rgb(0_0_0/0.3)] drop-shadow-[0_1.5px_2px_rgb(0_0_0/0.16)] dark:drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]"
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop ref={node('metal-top')} offset="0" />
          <stop ref={node('metal-bottom')} offset="1" />
        </linearGradient>
        <linearGradient id={`${id}-base`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5a2a7" />
          <stop offset="0.28" stopColor="#5c595e" />
          <stop offset="1" stopColor="#3a383c" />
        </linearGradient>
        <linearGradient id={`${id}-hinge`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ece9e1" />
          <stop offset="1" stopColor="#a9a59c" />
        </linearGradient>
        <clipPath id={`${id}-screen`}>
          <path ref={node('clip')} />
        </clipPath>
      </defs>
      <path ref={node('base')} fill={`url(#${id}-base)`} />
      <path ref={node('scoop')} fill="#8d8a90" />
      <path ref={node('frame')} fill={`url(#${id}-metal)`} />
      <path ref={node('hinge')} fill={`url(#${id}-hinge)`} />
      <path ref={node('bezel')} fill="#050506" />
      <path ref={node('screen')} fill="#050506" />
      <g clipPath={`url(#${id}-screen)`}>
        {devices.map((device, wall) => (
          <g key={device.name} ref={node(`wall-${wall}`)}>
            {device.wallpaper.map((file, which) => (
              <image
                key={file}
                ref={node(`wall-${wall}-${which}`)}
                href={labAsset(`wallpapers/${file}`)}
                preserveAspectRatio="xMidYMid slice"
                className={cn(
                  device.wallpaper.length > 1 &&
                    (which === 0 ? 'dark:hidden' : 'hidden dark:inline'),
                )}
              />
            ))}
          </g>
        ))}
      </g>
      <path ref={node('cutout')} fill="#000" />
      {/* A hairline round the frame: a black device needs its edge on a dark page, a pale one on
          a light page. */}
      <path
        ref={node('rim')}
        fill="none"
        strokeWidth="0.3"
        className="stroke-black/15 dark:stroke-white/25"
      />
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------
// The same four as line symbols

const symbolOrder: DeviceSymbolName[] = ['iphone', 'iphoneDuoClosed', 'ipadLandscape', 'macbook']
const symbolRects = ['outer', 'inner', 'mark', 'bar'] as const
const symbolTargets = symbolOrder.map((name) =>
  symbolRects.flatMap((rect) => deviceSymbols[name][rect]),
)
const symbolSprings = symbolTargets[0]?.map(() => shapeSpring)
const symbolTolerances = symbolTargets[0]?.map(() => 0.004)

const rectAt = (values: readonly number[], at: number): SymbolRect => {
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0, tl = 0, tr = 0, br = 0, bl = 0] = values.slice(at, at + 8)
  // A spring's overshoot must not turn a collapsed mark inside out or a radius negative.
  const most = Math.max(Math.min(x1 - x0, y1 - y0) / 2, 0)
  const fit = (radius: number) => Math.min(Math.max(radius, 0), most)
  return [x0, y0, Math.max(x1, x0), Math.max(y1, y0), fit(tl), fit(tr), fit(br), fit(bl)]
}

/** The four devices as line symbols in the manner of SF Symbols, in the text's own colour. */
function SymbolDevices({ index, still }: { index: number; still: boolean }) {
  const path = useRef<SVGPathElement>(null)
  const draw = (values: readonly number[]) => {
    path.current?.setAttribute(
      'd',
      symbolPath({
        outer: rectAt(values, 0),
        inner: rectAt(values, 8),
        mark: rectAt(values, 16),
        bar: rectAt(values, 24),
      }),
    )
  }
  const target = symbolTargets[index] ?? symbolTargets[0]
  useSprung(target ?? [], symbolSprings ?? [], symbolTolerances ?? [], draw, still)
  return (
    <svg
      viewBox={deviceSymbolViewBox}
      aria-hidden="true"
      className="mx-auto block h-full w-auto overflow-visible text-neutral-900 dark:text-neutral-100"
    >
      <path ref={path} fill="currentColor" />
    </svg>
  )
}

// ---------------------------------------------------------------------------------------------

type Look = 'real' | 'symbols'

function WebMobileMorph() {
  const reduce = useReducedMotion() ?? false
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [look, setLook] = useState<Look>('real')
  const [index, setIndex] = useState(0)
  // What a pointer holds it on: a word's device, or whichever it shows under the pointer itself.
  const [held, setHeld] = useState<'web' | 'mobile' | 'glyph' | null>(null)

  // Left alone it becomes the next device every three and a half seconds.
  useBeat(live && !held, 3500, () => setIndex((current) => (current + 1) % devices.length), 1800)

  const word = (which: 'web' | 'mobile') => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse' || !canHover) return
      setHeld(which)
      setIndex(which === 'web' ? LAPTOP : PHONE)
    },
    onPointerLeave: () => setHeld(null),
    className: cn(
      'cursor-default transition-colors duration-200',
      held === which && 'text-neutral-900 dark:text-neutral-100',
    ),
  })

  const device = devices[index]
  return (
    <>
      <Para>
        I’m a software engineer at DocDraft, building experiences that help Americans through
        high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where
        I designed and built apps across <span {...word('web')}>web</span> and{' '}
        <span {...word('mobile')}>mobile</span>
        <button
          ref={button}
          type="button"
          aria-label={`${device?.name ?? 'Device'}; show the next device`}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse' && canHover) setHeld('glyph')
          }}
          onPointerLeave={() => setHeld(null)}
          onClick={() => {
            play('select', { emphasis: 'subtle' })
            setIndex((current) => (current + 1) % devices.length)
          }}
          className={cn(
            'relative -my-2 inline-block h-[1.3em] cursor-pointer touch-manipulation rounded-md p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
            look === 'real'
              ? 'mx-[0.18em] w-[1.6em] align-[-0.32em]'
              : 'mx-[0.12em] w-[1.3em] align-[-0.3em]',
          )}
        >
          <span
            className={cn(
              'block size-full transition-[scale] duration-300 ease-out',
              held === 'glyph' && 'scale-[1.14]',
            )}
          >
            {look === 'real' ? (
              <RealDevices index={index} still={reduce} />
            ) : (
              <SymbolDevices index={index} still={reduce} />
            )}
          </span>
        </button>
        that use AI before, during, and after meetings.
      </Para>
      <Chips>
        <Chip on={look === 'real'} onToggle={() => setLook('real')}>
          Devices
        </Chip>
        <Chip on={look === 'symbols'} onToggle={() => setLook('symbols')}>
          Symbols
        </Chip>
      </Chips>
    </>
  )
}

export const webMobileMorph = WebMobileMorph
