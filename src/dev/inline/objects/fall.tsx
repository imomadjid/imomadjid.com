import { play } from 'cuelume'
import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, labAsset } from '../kit'
import { useAfter } from './shared'

// Inline objects through the About copy; clicking the star-struck after "wow." lets every one of
// them fall out of its line into a pile at the foot, leaving a dashed slot behind. Pick them up,
// throw them, and drop each near its slot to put it back.

type Item = { id: string; src: string; label: string }

const items: Item[] = [
  { id: 'hand', src: '3d/fluent/waving-hand.png', label: 'Waving hand' },
  { id: 'pin', src: '3d/3dicons/map-pin-clay.png', label: 'Map pin' },
  { id: 'scale', src: '3d/fluent/balance-scale.png', label: 'Balance scale' },
  { id: 'mic', src: '3d/3dicons/mic-clay.png', label: 'Microphone' },
  { id: 'apple', src: '3d/fluent/red-apple.png', label: 'Apple' },
  { id: 'star', src: '3d/fluent/star-struck.png', label: 'Star-struck' },
]

type Body = {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  radius: number
  home: { x: number; y: number }
  state: 'free' | 'held' | 'flying' | 'home'
  /** Recent pointer samples while held, for the throw. */
  trail: { x: number; y: number; t: number }[]
}

const gravity = 2000
const restitution = 0.35
const snapDistance = 24

/** Where an inline object sits: its slot, holding the object or, once it has fallen, a dashed outline. */
function Slot({
  item,
  away,
  slotRef,
  children,
}: {
  item: Item
  away: boolean
  slotRef: (element: HTMLSpanElement | null) => void
  children?: ReactNode
}) {
  return (
    <span
      ref={slotRef}
      className={cn(
        'relative inline-block size-[1.15em] rounded-full align-[-0.2em] transition-[border-color] duration-300',
        // Set like a word: a space's width on the side away from its punctuation.
        item.id === 'pin' ? 'mr-[0.2em]' : 'ml-[0.22em]',
        away
          ? 'border border-dashed border-neutral-300 dark:border-neutral-700'
          : 'border border-transparent',
      )}
    >
      {!away &&
        (children ?? (
          <img
            src={labAsset(item.src)}
            alt=""
            draggable={false}
            className={cn(
              'absolute inset-0 size-full object-contain select-none',
              item.src.includes('clay') && 'objects-clay-png',
            )}
          />
        ))}
    </span>
  )
}

function WowFall() {
  const reduce = useReducedMotion()
  const sparkle = useAfter(700)
  const root = useRef<HTMLDivElement>(null)
  const slots = useRef<Record<string, HTMLSpanElement | null>>({})
  const sprites = useRef<Record<string, HTMLSpanElement | null>>({})
  const bodies = useRef<Record<string, Body>>({})
  const frame = useRef(0)
  const [fallen, setFallen] = useState(false)
  const [away, setAway] = useState<Record<string, boolean>>({})

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const slotRef = (id: string) => (element: HTMLSpanElement | null) => {
    slots.current[id] = element
  }

  /** The middle of a slot, in the demo's frame. */
  const homeOf = (id: string) => {
    const slot = slots.current[id]?.getBoundingClientRect()
    const box = root.current?.getBoundingClientRect()
    if (!slot || !box) return { x: 0, y: 0, radius: 9 }
    return {
      x: slot.left - box.left + slot.width / 2,
      y: slot.top - box.top + slot.height / 2,
      radius: slot.width / 2,
    }
  }

  const paint = () => {
    for (const [id, body] of Object.entries(bodies.current)) {
      const sprite = sprites.current[id]
      if (sprite)
        sprite.style.transform = `translate(${body.x - body.radius}px, ${body.y - body.radius}px) rotate(${body.angle}rad)`
    }
  }

  const step = (dt: number) => {
    const box = root.current
    if (!box) return
    const width = box.clientWidth
    // The floor sits a little above the demo's foot, leaving room for the note under the pile.
    const floor = box.clientHeight - 30
    const list = Object.values(bodies.current).filter((body) => body.state === 'free')
    for (const body of list) {
      body.vy += gravity * dt
      body.x += body.vx * dt
      body.y += body.vy * dt
      body.angle += body.spin * dt
      if (body.y + body.radius > floor) {
        body.y = floor - body.radius
        if (body.vy > 0) body.vy = -body.vy * restitution
        if (Math.abs(body.vy) < 30) body.vy = 0
        // Rolling on the floor: friction, and a spin that matches the roll.
        body.vx *= 0.985
        body.spin = body.vx / body.radius
      }
      if (body.x - body.radius < 0) {
        body.x = body.radius
        body.vx = Math.abs(body.vx) * restitution
      } else if (body.x + body.radius > width) {
        body.x = width - body.radius
        body.vx = -Math.abs(body.vx) * restitution
      }
    }
    // Collisions between every pair of loose or held objects.
    const all = Object.values(bodies.current).filter(
      (body) => body.state === 'free' || body.state === 'held',
    )
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i]
        const b = all[j]
        if (!a || !b) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const distance = Math.hypot(dx, dy) || 0.001
        const overlap = a.radius + b.radius - distance
        if (overlap <= 0) continue
        const nx = dx / distance
        const ny = dy / distance
        // A held object pushes the other away and isn't pushed back.
        const shareA = a.state === 'held' ? 0 : b.state === 'held' ? 1 : 0.5
        a.x -= nx * overlap * shareA
        a.y -= ny * overlap * shareA
        b.x += nx * overlap * (1 - shareA)
        b.y += ny * overlap * (1 - shareA)
        const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (closing >= 0) continue
        const impulse = (-(1 + restitution) * closing) / 2
        if (a.state === 'free') {
          a.vx -= impulse * nx
          a.vy -= impulse * ny
          a.spin -= (impulse * ny) / a.radius / 4
        }
        if (b.state === 'free') {
          b.vx += impulse * nx
          b.vy += impulse * ny
          b.spin += (impulse * ny) / b.radius / 4
        }
      }
    }
  }

  const run = () => {
    cancelAnimationFrame(frame.current)
    let last: number | null = null
    const tick = (now: number) => {
      const dt = last === null ? 0 : Math.min(1 / 30, (now - last) / 1000)
      last = now
      for (let substep = 0; substep < 4; substep++) step(dt / 4)
      paint()
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  const fall = () => {
    if (fallen) return
    play('open')
    const next: Record<string, Body> = {}
    const rowGap = 6
    items.forEach((item, index) => {
      const home = homeOf(item.id)
      next[item.id] = {
        x: home.x,
        y: home.y,
        vx: (Math.random() - 0.5) * 160,
        vy: -120 - Math.random() * 120,
        angle: 0,
        spin: (Math.random() - 0.5) * 6,
        radius: home.radius,
        home: { x: home.x, y: home.y },
        state: 'free',
        trail: [],
      }
      if (reduce) {
        // A neat row under the text instead of a fall.
        const body = next[item.id]
        const floor = (root.current?.clientHeight ?? 0) - 30
        body.x = 24 + index * (home.radius * 2 + rowGap)
        body.y = floor - home.radius - 8
        body.state = 'home'
      }
    })
    bodies.current = next
    setAway(Object.fromEntries(items.map((item) => [item.id, true])))
    setFallen(true)
    requestAnimationFrame(() => {
      paint()
      if (!reduce) run()
    })
  }

  /** Flies one object home on `.smooth`, then puts it back in its slot. */
  const flyHome = (id: string, delay = 0) => {
    const body = bodies.current[id]
    if (!body) return
    const home = homeOf(id)
    const from = { x: body.x, y: body.y, angle: body.angle }
    // The shortest way round to upright.
    const turns = Math.round(from.angle / (2 * Math.PI)) * 2 * Math.PI
    body.state = 'flying'
    void animate(0, 1, {
      ...toMotion(swiftui.smooth),
      delay: delay / 1000,
      onUpdate: (t) => {
        body.x = from.x + (home.x - from.x) * t
        body.y = from.y + (home.y - from.y) * t
        body.angle = from.angle + (turns - from.angle) * t
        paint()
      },
      onComplete: () => settle(id),
    })
  }

  const settle = (id: string) => {
    const body = bodies.current[id]
    if (!body) return
    body.state = 'home'
    setAway((current) => {
      const next = { ...current, [id]: false }
      if (Object.values(next).every((value) => !value)) {
        play('toggle')
        cancelAnimationFrame(frame.current)
        setFallen(false)
        bodies.current = {}
      } else play('select')
      return next
    })
  }

  const putBack = () => {
    if (reduce) {
      setAway({})
      setFallen(false)
      bodies.current = {}
      play('toggle')
      return
    }
    items.forEach((item, index) => {
      const body = bodies.current[item.id]
      if (body && body.state !== 'home' && body.state !== 'flying') flyHome(item.id, index * 40)
    })
  }

  const grab = (id: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
    const body = bodies.current[id]
    if (!body || body.state === 'flying' || body.state === 'home' || reduce) return
    event.currentTarget.setPointerCapture(event.pointerId)
    body.state = 'held'
    body.trail = [{ x: event.clientX, y: event.clientY, t: event.timeStamp }]
  }
  const drag = (id: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
    const body = bodies.current[id]
    if (!body || body.state !== 'held') return
    const last = body.trail[body.trail.length - 1]
    if (last) {
      body.x += event.clientX - last.x
      body.y += event.clientY - last.y
    }
    body.trail = [
      ...body.trail.slice(-4),
      { x: event.clientX, y: event.clientY, t: event.timeStamp },
    ]
    body.angle *= 0.9
    paint()
  }
  const drop = (id: string) => () => {
    const body = bodies.current[id]
    if (!body || body.state !== 'held') return
    const home = homeOf(id)
    if (Math.hypot(body.x - home.x, body.y - home.y) < snapDistance) return flyHome(id)
    // A throw carries the pointer's speed over its last few samples.
    const first = body.trail[0]
    const last = body.trail[body.trail.length - 1]
    const span = first && last ? (last.t - first.t) / 1000 : 0
    body.vx = first && last && span > 0 ? (last.x - first.x) / span : 0
    body.vy = first && last && span > 0 ? (last.y - first.y) / span : 0
    body.spin = body.vx / body.radius / 3
    body.state = 'free'
  }

  const star = (
    <button
      type="button"
      aria-label="Let everything fall"
      onClick={fall}
      className="absolute inset-0 block cursor-pointer touch-manipulation rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <img
        src={labAsset('3d/fluent/star-struck.png')}
        alt=""
        draggable={false}
        className="absolute inset-0 size-full object-contain transition-transform duration-200 select-none hover:scale-110 hover:-rotate-6"
      />
      {sparkle && !reduce && (
        <svg
          viewBox="-5 -5 10 10"
          aria-hidden="true"
          className="objects-sparkle absolute -top-[0.25em] -right-[0.25em] size-[0.5em] text-amber-400"
        >
          <path
            d="M0 -5 Q0.6 -0.6 5 0 Q0.6 0.6 0 5 Q-0.6 0.6 -5 0 Q-0.6 -0.6 0 -5Z"
            fill="currentColor"
          />
        </svg>
      )}
    </button>
  )

  const slot = (id: string, children?: ReactNode) => {
    const item = items.find((each) => each.id === id)
    if (!item) return null
    return (
      <Slot item={item} away={Boolean(away[id])} slotRef={slotRef(id)}>
        {children}
      </Slot>
    )
  }

  return (
    <div ref={root} className="relative pb-24">
      <div className="space-y-8">
        <Lead>
          Hey{slot('hand')}, I’m Imo. I’m a software engineer based in {slot('pin')}Jakarta, but in
          the fast-paced, messy world of tech we’re in, I like to think my love for design,
          engineering, and product makes me worthy of being called a design engineer.
        </Lead>
        <Para>
          I’m a software engineer at DocDraft, building experiences that help Americans through
          high-stress, anxious legal situations{slot('scale')}. Before that, I was a UX engineer at
          Meeting.ai, where I designed and built apps across web and mobile that use AI before,
          during{slot('mic')}, and after meetings.
        </Para>
        <Para>
          I was lucky enough to get selected for the Apple Developer Academy{slot('apple')}, where I
          learned to build native experiences for the Apple ecosystem alongside world-class
          developers and mentors, in an environment even Steve Jobs would love.
        </Para>
        <Para>
          I want you to guess my taste in design and engineering from just playing around with this
          site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to
          make it leave a lasting impression, something that inspires people and genuinely makes
          them say “wow.”{slot('star', star)}
        </Para>
      </div>

      {fallen && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {items.map((item) =>
              away[item.id] ? (
                <span
                  key={item.id}
                  ref={(element) => {
                    sprites.current[item.id] = element
                  }}
                  onPointerDown={grab(item.id)}
                  onPointerMove={drag(item.id)}
                  onPointerUp={drop(item.id)}
                  onPointerCancel={drop(item.id)}
                  className="pointer-events-auto absolute top-0 left-0 block size-[1.15em] cursor-grab touch-none select-none active:cursor-grabbing"
                >
                  <img
                    src={labAsset(item.src)}
                    alt=""
                    draggable={false}
                    className={cn(
                      'size-full object-contain drop-shadow-[0_2px_2px_rgb(0_0_0/0.15)]',
                      item.src.includes('clay') && 'objects-clay-png',
                    )}
                  />
                </span>
              ) : null,
            )}
          </div>
          <button
            type="button"
            onClick={putBack}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full px-2 font-hand text-[1.05rem] text-neutral-400 transition-colors outline-none hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-500 dark:hover:text-neutral-300"
          >
            put them back?
          </button>
        </>
      )}
    </div>
  )
}

export const wowFall = WowFall
