import { play } from 'cuelume'
import { motion, useReducedMotion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { deviceFronts } from '../scout/style-refs'
import { useBeat, useLive } from './ambient'
import { useCanHover } from './shared'

// One device after "web and mobile" that is an iPhone, then a MacBook, then an iPad, then an
// iPhone again: the same five rounded boxes (base, shell, screen, camera, scoop) morphing between
// the three, each drawn to the device's measured proportions.

type Box = {
  x: number
  y: number
  w: number
  h: number
  /** Corner radii: top left, top right, bottom right, bottom left. */
  r: [number, number, number, number]
}
const round = (r: number): Box['r'] => [r, r, r, r]

/** A rounded box as M + 4 x (L, A) + Z: the same commands whatever the numbers, so `d` morphs. */
function boxPath({ x, y, w, h, r }: Box) {
  const most = Math.min(w, h) / 2
  const [tl, tr, br, bl] = r.map((each) => Math.min(each, most))
  const f = (n: number) => n.toFixed(3)
  return [
    `M${f(x + tl)} ${f(y)}`,
    `L${f(x + w - tr)} ${f(y)} A${f(tr)} ${f(tr)} 0 0 1 ${f(x + w)} ${f(y + tr)}`,
    `L${f(x + w)} ${f(y + h - br)} A${f(br)} ${f(br)} 0 0 1 ${f(x + w - br)} ${f(y + h)}`,
    `L${f(x + bl)} ${f(y + h)} A${f(bl)} ${f(bl)} 0 0 1 ${f(x)} ${f(y + h - bl)}`,
    `L${f(x)} ${f(y + tl)} A${f(tl)} ${f(tl)} 0 0 1 ${f(x + tl)} ${f(y)} Z`,
  ].join(' ')
}

// The frame every device sits in, centred: 32 x 26, so 1.6em by 1.3em on the line.
const frame = { width: 32, height: 26 }
/** A box `w` x `h`, centred on the frame and moved by (`dx`, `dy`). */
const centred = (w: number, h: number, r: Box['r'], dx = 0, dy = 0): Box => ({
  x: (frame.width - w) / 2 + dx,
  y: (frame.height - h) / 2 + dy,
  w,
  h,
  r,
})

type Device = {
  name: string
  base: Box
  shell: Box
  screen: Box
  camera: Box
  scoop: Box
  /** The camera's colour: black in a screen, a lens's grey in a bezel. */
  lens: string
  /** Whether the base and its scoop show, or hide behind the shell. */
  based: boolean
}

// At text size a bezel to scale is a third of a pixel: each is drawn at least this wide, in the
// frame's units, and the smallest details (island, notch, camera) a little larger than life.
const bezel = 0.9

function iphone(): Device {
  const { body, island } = deviceFronts.iphone
  const scale = 25.4 / body.height
  const w = body.width * scale
  const h = body.height * scale
  const radius = body.radius * scale
  const shell = centred(w, h, round(radius))
  return {
    name: 'iPhone',
    shell,
    screen: centred(w - bezel * 2, h - bezel * 2, round(radius - bezel * 0.8)),
    camera: centred(island.width * scale * 1.2, 1.15, round(0.6), 0, -h / 2 + bezel + 1.45),
    // Nothing under a phone: the base and scoop wait behind its foot.
    base: centred(w - radius * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    lens: '#000000',
    based: false,
  }
}

function macbook(): Device {
  const { lid, screen, notch, base } = deviceFronts.macbook
  const scale = 30 / lid.width
  const w = lid.width * scale
  const lidHeight = lid.height * scale
  const baseHeight = base.height * scale * 1.15
  const total = lidHeight + baseHeight - 0.15
  const top = -total / 2
  const shell = centred(w, lidHeight, round(1.2), 0, top + lidHeight / 2)
  const screenHeight = screen.height * scale
  return {
    name: 'MacBook',
    shell,
    // The screen's top corners are rounded, its bottom ones square.
    screen: centred(
      w - bezel * 2,
      screenHeight,
      [0.7, 0.7, 0, 0],
      0,
      top + bezel + screenHeight / 2,
    ),
    camera: centred(notch.width * scale, 0.9, [0, 0, 0.35, 0.35], 0, top + bezel + 0.45),
    // As wide as the lid, never wider, with the thumb scoop cut into its top edge.
    base: centred(w, baseHeight, [0, 0, 0.75, 0.75], 0, top + lidHeight - 0.15 + baseHeight / 2),
    scoop: centred(base.scoop.width * scale, 0.5, [0, 0, 0.3, 0.3], 0, top + lidHeight + 0.1),
    lens: '#000000',
    based: true,
  }
}

function ipad(): Device {
  const { body } = deviceFronts.ipad
  const scale = 26.4 / body.width
  const w = body.width * scale
  const h = body.height * scale
  const radius = body.radius * scale
  const edge = bezel * 1.1
  return {
    name: 'iPad',
    shell: centred(w, h, round(radius)),
    screen: centred(w - edge * 2, h - edge * 2, round(radius - edge * 0.85)),
    // The camera sits in the middle of the long edge's bezel.
    camera: centred(0.56, 0.56, round(0.28), 0, -h / 2 + edge / 2),
    base: centred(w - radius * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    lens: '#5b5b63',
    based: false,
  }
}

export const devices = [iphone(), macbook(), ipad()]

export function DeviceGlyph({ index }: { index: number }) {
  const reduce = useReducedMotion()
  const id = useId()
  const device = devices[index] ?? devices[0]
  if (!device) return null
  const transition = reduce ? { duration: 0 } : toMotion(swiftui.snappy)
  const morph = (part: 'base' | 'shell' | 'screen' | 'camera' | 'scoop') => ({
    initial: false,
    animate: { d: boxPath(device[part]) },
    transition,
  })
  return (
    <svg
      viewBox={`0 0 ${frame.width} ${frame.height}`}
      aria-hidden="true"
      className="block size-full overflow-visible drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.22)]"
    >
      <defs>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#64d2ff" />
          <stop offset="0.5" stopColor="#0a84ff" />
          <stop offset="1" stopColor="#bf5af2" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6e8ec" />
          <stop offset="1" stopColor="#b4b8bf" />
        </linearGradient>
      </defs>
      <motion.path {...morph('base')} fill={`url(#${id}-metal)`} />
      <motion.path
        initial={false}
        animate={{ d: boxPath(device.scoop), opacity: device.based ? 1 : 0 }}
        transition={transition}
        fill="#8f939b"
      />
      {/* The shell: a black bezel inside an aluminium edge. */}
      <motion.path
        {...morph('shell')}
        fill="#0b0b0d"
        strokeWidth="0.7"
        className="stroke-[#c4c7cd] dark:stroke-[#a4a8af]"
      />
      <motion.path {...morph('screen')} fill={`url(#${id}-wall)`} />
      <motion.path
        initial={false}
        animate={{ d: boxPath(device.camera), fill: device.lens }}
        transition={transition}
      />
    </svg>
  )
}

function WebMobileMorph() {
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [index, setIndex] = useState(0)
  // What a pointer holds it on: a word's device, or whichever it shows under the pointer itself.
  const [held, setHeld] = useState<'web' | 'mobile' | 'glyph' | null>(null)

  // Left alone it becomes the next device every three and a half seconds.
  useBeat(live && !held, 3500, () => setIndex((current) => (current + 1) % devices.length), 1600)

  const word = (which: 'web' | 'mobile') => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse' || !canHover) return
      setHeld(which)
      setIndex(which === 'web' ? 1 : 0)
    },
    onPointerLeave: () => setHeld(null),
    className: cn(
      'cursor-default transition-colors duration-200',
      held === which && 'text-neutral-900 dark:text-neutral-100',
    ),
  })

  const device = devices[index]
  return (
    <Para>
      I’m a software engineer at DocDraft, building experiences that help Americans through
      high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where I
      designed and built apps across <span {...word('web')}>web</span> and{' '}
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
        className="relative mx-[0.18em] -my-2 inline-block h-[1.3em] w-[1.6em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.32em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span
          className={cn(
            'block size-full transition-[scale] duration-300 ease-out',
            held === 'glyph' && 'scale-[1.14]',
          )}
        >
          <DeviceGlyph index={index} />
        </span>
      </button>
      that use AI before, during, and after meetings.
    </Para>
  )
}

export const webMobileMorph = WebMobileMorph
