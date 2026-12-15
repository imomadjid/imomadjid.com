import { play } from 'cuelume'
import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Lead, Para, labAsset } from '../kit'
import { useLive } from './ambient'

// Coloured 3D objects through the About copy, the star-struck after "wow." twinkling. Press it and
// every one of them falls out of its line into a pile at the foot, leaving a dashed slot behind.
// Pick them up and throw them. Putting them back needs no button: drop one near its slot, or just
// click it, or press its empty slot; the star's own slot (or Escape) calls them all home.

type Item = { id: string; src: string; label: string }

const items: Item[] = [
  { id: 'hand', src: '3d/fluent/waving-hand.png', label: 'Waving hand' },
  { id: 'pin', src: '3d/fluent/round-pushpin.png', label: 'Map pin' },
  { id: 'scale', src: '3d/fluent/balance-scale.png', label: 'Balance scale' },
  { id: 'mic', src: '3d/fluent/studio-microphone.png', label: 'Microphone' },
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
  /** How far the pointer has carried it since it was picked up: a press that barely moves is a click. */
  carried: number
}

const gravity = 2000
const restitution = 0.35
const snapDistance = 24
/** A press that moves less than this is a click, which sends the object home. */
const clickSlop = 4
/** The star's slot doesn't call everything back until the fall has had this long, so a double click only drops them. */
const fallGuard = 700
/** The floor, this far above the demo's foot. */
const floorInset = 6
const shadow = tw(
  'drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.22)] dark:drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]',
)

/** Where an inline object sits: its slot, holding the object or, once it has fallen, a dashed outline to press. */
function Slot({
  item,
  away,
  slotRef,
  onReturn,
  returnLabel,
  children,
}: {
  item: Item
  away: boolean
  slotRef: (element: HTMLSpanElement | null) => void
  onReturn: () => void
  returnLabel: string
  children?: ReactNode
}) {
  return (
    <span
      ref={slotRef}
      className={cn(
        'relative inline-block size-[1.3em] align-[-0.28em]',
        // Set like a word: a space's width on the side away from its punctuation.
        item.id === 'pin' ? 'mr-[0.2em]' : 'ml-[0.22em]',
      )}
    >
      {away ? (
        <button
          type="button"
          aria-label={returnLabel}
          data-fall-slot={item.id}
          onClick={onReturn}
          className="absolute inset-0 block cursor-pointer touch-manipulation rounded-full border border-dashed border-neutral-400/80 transition-colors outline-none hover:border-neutral-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:border-neutral-600 dark:hover:border-neutral-400"
        />
      ) : (
        (children ?? (
          <img
            src={labAsset(item.src)}
            alt=""
            draggable={false}
            className={cn('absolute inset-0 size-full object-contain select-none', shadow)}
          />
        ))
      )}
    </span>
  )
}

function WowFall() {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const live = useLive(root)
  const slots = useRef<Record<string, HTMLSpanElement | null>>({})
  const sprites = useRef<Record<string, HTMLSpanElement | null>>({})
  const bodies = useRef<Record<string, Body>>({})
  const frame = useRef(0)
  const fellAt = useRef(0)
  // What is out of its slot now: the ref is the truth the handlers read, the state draws it.
  const awayNow = useRef<Record<string, boolean>>({})
  const [away, setAwayState] = useState<Record<string, boolean>>({})
  const setAway = (next: Record<string, boolean>) => {
    awayNow.current = next
    setAwayState(next)
  }
  const fallen = Object.values(away).some(Boolean)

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
    const floor = box.clientHeight - floorInset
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

  /** Lets them all go, at `now` on the page's clock (the click's own time stamp). */
  const fall = (now: number) => {
    if (Object.values(awayNow.current).some(Boolean)) return
    play('open')
    fellAt.current = now
    const next: Record<string, Body> = {}
    const rowGap = 6
    items.forEach((item, index) => {
      const home = homeOf(item.id)
      const body: Body = {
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
        carried: 0,
      }
      if (reduce) {
        // A neat row under the text instead of a fall.
        const floor = (root.current?.clientHeight ?? 0) - floorInset
        body.x = 24 + index * (home.radius * 2 + rowGap)
        body.y = floor - home.radius - 8
        body.vx = 0
        body.vy = 0
        body.spin = 0
      }
      next[item.id] = body
    })
    bodies.current = next
    setAway(Object.fromEntries(items.map((item) => [item.id, true])))
    requestAnimationFrame(() => {
      paint()
      if (!reduce) run()
    })
  }

  /** Flies one object home on `.smooth`, then puts it back in its slot. */
  const flyHome = (id: string, delay = 0) => {
    const body = bodies.current[id]
    if (!body || body.state === 'flying' || body.state === 'home') return
    if (reduce) return settle(id)
    const from = { x: body.x, y: body.y, angle: body.angle }
    // The shortest way round to upright.
    const turns = Math.round(from.angle / (2 * Math.PI)) * 2 * Math.PI
    body.state = 'flying'
    void animate(0, 1, {
      ...toMotion(swiftui.smooth),
      delay: delay / 1000,
      onUpdate: (t) => {
        // Its slot may have moved since (a resize): aim at where it is now.
        const home = homeOf(id)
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
    if (!body || body.state === 'home') return
    body.state = 'home'
    // Keep keyboard focus in the paragraph as the pressed slot goes: on the star's slot, which
    // calls the rest home, or on the star once they're all back.
    const focused = document.activeElement
    const keepFocus =
      focused instanceof HTMLElement && focused.dataset.fallSlot === id && root.current
    const next = { ...awayNow.current, [id]: false }
    const allHome = Object.values(next).every((value) => !value)
    if (allHome) {
      cancelAnimationFrame(frame.current)
      bodies.current = {}
      play('toggle')
    } else play('select', { emphasis: 'subtle' })
    setAway(allHome ? {} : next)
    if (keepFocus)
      requestAnimationFrame(() => {
        root.current
          ?.querySelector<HTMLElement>('[data-fall-star], [data-fall-slot="star"]')
          ?.focus({ preventScroll: true })
      })
  }

  const putBack = () => {
    items.forEach((item, index) => flyHome(item.id, index * 40))
  }

  const grab = (id: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
    const body = bodies.current[id]
    if (!body || body.state === 'flying' || body.state === 'home') return
    event.currentTarget.setPointerCapture(event.pointerId)
    body.state = 'held'
    body.carried = 0
    body.trail = [{ x: event.clientX, y: event.clientY, t: event.timeStamp }]
  }
  const drag = (id: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
    const body = bodies.current[id]
    if (!body || body.state !== 'held') return
    const last = body.trail[body.trail.length - 1]
    if (last) {
      const dx = event.clientX - last.x
      const dy = event.clientY - last.y
      body.carried += Math.hypot(dx, dy)
      // Under reduced motion nothing is carried about: a press sends it home.
      if (!reduce) {
        body.x += dx
        body.y += dy
      }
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
    body.state = 'free'
    // A click, or a drop near its slot, puts it back; not in the first moment of the fall, when
    // a second click on the star would catch the star itself.
    const settled = performance.now() - fellAt.current > fallGuard
    if (
      settled &&
      (reduce ||
        body.carried < clickSlop ||
        Math.hypot(body.x - home.x, body.y - home.y) < snapDistance)
    )
      return flyHome(id)
    if (body.carried < clickSlop) return
    // A throw carries the pointer's speed over its last few samples.
    const first = body.trail[0]
    const last = body.trail[body.trail.length - 1]
    const span = first && last ? (last.t - first.t) / 1000 : 0
    body.vx = first && last && span > 0 ? (last.x - first.x) / span : 0
    body.vy = first && last && span > 0 ? (last.y - first.y) / span : 0
    body.spin = body.vx / body.radius / 3
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && Object.values(awayNow.current).some(Boolean)) putBack()
  }

  const star = (
    <button
      type="button"
      aria-label="Let everything fall"
      data-fall-star=""
      onClick={(event) => fall(event.timeStamp)}
      className="group/star absolute inset-0 block cursor-pointer touch-manipulation rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      {/* It gives a small start now and then, by itself; a pointer over it gets its own lean. */}
      <span className={cn('absolute inset-0 block', live && 'objects-star-start')}>
        <img
          src={labAsset('3d/fluent/star-struck.png')}
          alt=""
          draggable={false}
          className={cn(
            'absolute inset-0 size-full object-contain transition-transform duration-200 select-none [@media(hover:hover)]:group-hover/star:scale-[1.18] [@media(hover:hover)]:group-hover/star:-rotate-8',
            shadow,
          )}
        />
      </span>
      <svg
        viewBox="-5 -5 10 10"
        aria-hidden="true"
        className={cn(
          'objects-twinkle absolute -top-[0.3em] -right-[0.3em] size-[0.56em] text-amber-400',
          live && 'objects-twinkling',
        )}
      >
        <path
          d="M0 -5 Q0.6 -0.6 5 0 Q0.6 0.6 0 5 Q-0.6 0.6 -5 0 Q-0.6 -0.6 0 -5Z"
          fill="currentColor"
        />
      </svg>
    </button>
  )

  const slot = (id: string, children?: ReactNode) => {
    const item = items.find((each) => each.id === id)
    if (!item) return null
    const isStar = id === 'star'
    return (
      <Slot
        item={item}
        away={Boolean(away[id])}
        slotRef={slotRef(id)}
        returnLabel={isStar ? 'Put everything back' : `Put the ${item.label.toLowerCase()} back`}
        onReturn={() => {
          if (!isStar) return flyHome(id)
          if (performance.now() - fellAt.current > fallGuard) putBack()
        }}
      >
        {children}
      </Slot>
    )
  }

  return (
    // The room under the text is the floor the pile lands on.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div ref={root} onKeyDown={onKeyDown} className="relative pb-14">
      <div className="space-y-8">
        <Lead>
          Hey{slot('hand')}, I’m Imo. I’m a software engineer based in {slot('pin')}Jakarta, but in
          the fast-paced, messy world of tech we’re in, my love for design, engineering, and product
          is why I’d call myself a design engineer.
        </Lead>
        <Para>
          I’m a software engineer at DocDraft, building experiences that help Americans through
          high-stress, anxious legal situations{slot('scale')}. Before that, I was a UX engineer at
          Meeting.ai, where I designed and built apps across web and mobile that use AI before,
          during{slot('mic')}, and after meetings.
        </Para>
        <Para>
          I was selected for the Apple Developer Academy{slot('apple')}, where I learned to build
          native experiences for the Apple ecosystem alongside world-class developers and mentors.
          It was what Steve Jobs would call “insanely great”: unlike anything else I’ve known in
          Indonesia, and a little like being at Apple Park.
        </Para>
        <Para>
          I want you to guess my taste in design and engineering from just playing around with this
          site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to
          make it leave a lasting impression, something that inspires people and genuinely makes
          them say “wow.”{slot('star', star)}
        </Para>
      </div>

      {fallen && (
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
                className="pointer-events-auto absolute top-0 left-0 block size-[1.3em] cursor-grab touch-none select-none active:cursor-grabbing"
              >
                <img
                  src={labAsset(item.src)}
                  alt=""
                  draggable={false}
                  className="size-full object-contain drop-shadow-[0_2px_2px_rgb(0_0_0/0.2)] dark:drop-shadow-[0_2px_3px_rgb(0_0_0/0.6)]"
                />
              </span>
            ) : null,
          )}
        </div>
      )}
    </div>
  )
}

export const wowFall = WowFall
