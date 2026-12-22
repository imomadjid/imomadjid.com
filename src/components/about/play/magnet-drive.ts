import { play } from 'cuelume'

import {
  kick,
  magnetAt,
  magnetPhrase,
  onlyWaving,
  poseOf,
  setPose,
  setSpeed,
  stepMagnet,
  stickingFrom,
  stillPose,
  wavePose,
} from '#/lib/about/play-magnets'
import type { Pose } from '#/lib/about/play-magnets'
import { springOf } from '#/lib/flight-springs'
import { onPageCover, pageCovered } from '#/lib/page-cover'
import { wakeSound } from '#/lib/sound'
import { spring } from '#/lib/transition'

// What moves the fridge magnets on “playing around” (./magnet-phrase.tsx), loaded once the phrase
// nears the screen, so the page's first load carries only their rest state. They are stuck on,
// one after another, once the phrase has come into focus; at rest a slow wave rocks them along
// the phrase. A passing mouse shoves the ones it brushes, a click flicks one round (flick them all
// and the phrase hops), and a magnet can be picked up and left anywhere about its paragraph, where
// it stays a few seconds before going back. From the keyboard the phrase is one button: Enter hops
// them, the arrow keys shove the lot, Escape sends them home. Every magnet is a body on springs,
// so a press only ever adds speed to what is already there, with nothing queued to pile up.

const magnetSpring = springOf(spring(0.5, 0.4))
const dropSpring = springOf(spring(0.32, 0.25))
const SHOVE_REACH = 34
const shoveCap: Pose = { x: 300, y: 300, turn: 700, lift: 9 }
/** Off the door a magnet is this much larger for each step of lift. */
const LIFT_GROWS = 0.13
/** At rest the loop steps them about 30 times a second (s; a hair under, for 60 Hz's rounding). */
const RESTING_FRAME = 1 / 31
/** Stuck on: each magnet starts this far off the door, this long after the one before (s)... */
const STICK_LIFT = 3
const STICK_EVERY = 0.075
/** ...and is pulled in over this long, faster and faster, before it clacks flat. */
const STICK_FOR = 0.24
/** An entrance the loop hasn't begun this long (ms) after it was due is simply put in place. */
const ENTERS_BY = 600
/** A magnet left somewhere stays this long after the last touch (s), then goes back. */
const LINGERS = 4
const HOME_EVERY = 0.07
/** A press that moves less than this (px) is a click. */
const DRAG_FROM = 4
/** Taps closer together than this (ms) are one: mashing a word is one patter, not a roar. */
const TAP_GAP = 90

const letters = magnetPhrase.split('').flatMap((char, index) => (char === ' ' ? [] : [index]))
const sticking = stickingFrom(magnetPhrase.length, STICK_LIFT)
const arrows = new Map([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
])

type Styled = 'transform' | 'opacity' | 'zIndex'

// The styles last written: the browser hands back its own form of a value ('0.000' reads as '0'),
// so comparing with the style itself would write every one again.
const written = new WeakMap<HTMLElement, Map<Styled, string>>()

/** Writes a style only when it changes: at rest the magnets' shadows and stacking hold. */
function put(element: HTMLElement, name: Styled, value: string) {
  let values = written.get(element)
  if (!values) written.set(element, (values = new Map()))
  if (values.get(name) === value) return
  values.set(name, value)
  element.style[name] = value
}

type Where = 'off' | 'sticking' | 'home' | 'held' | 'placed'

type Hold = {
  id: number
  index: number
  /** The pointer's offset from the magnet's pose, and how far it has moved. */
  dx: number
  dy: number
  moved: number
  /** How far the magnet may go from its place: it stays about the paragraph. */
  room: { left: number; right: number; top: number; bottom: number }
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export type MagnetDrive = {
  /** The phrase has come into focus and its face is here: stick the magnets on. */
  stickOn: () => void
  /** Reduced motion: nothing moves by itself, and the magnets rest in place. */
  setCalm: (calm: boolean) => void
  stop: () => void
}

/** Drives the magnets in `phrase`, the button that holds them. */
export function driveMagnets(phrase: HTMLButtonElement): MagnetDrive {
  const em = Number.parseFloat(getComputedStyle(phrase).fontSize) || 16
  const movers: (HTMLElement | null)[] = []
  const airs: (HTMLElement | null)[] = []
  for (const room of phrase.querySelectorAll<HTMLElement>('[data-letter]')) {
    const index = Number(room.dataset.letter)
    const mover = room.firstElementChild
    movers[index] = mover instanceof HTMLElement ? mover : null
    const air = mover?.firstElementChild
    airs[index] = air instanceof HTMLElement ? air : null
  }
  const magnets = magnetPhrase.split('').map((_, index) => magnetAt(stillPose(index, em)))
  const where = magnetPhrase.split('').map((): Where => 'off')
  const stickAt: number[] = []
  const left: Pose[] = []
  const homeAt: number[] = []
  // Hops still to come, by letter: when each is due on the loop's clock. Never more than one a
  // letter, so a hop asked for twice is still one hop.
  const hops = new Map<number, number>()
  const flicked = new Set<number>()
  let calm = false
  let ready = false
  let started = false
  let clock = 0
  let lastTap = 0
  let last: { x: number; y: number; t: number } | null = null
  let hold: Hold | null = null
  let entering = 0
  let homing = 0

  const tap = (emphasis?: 'subtle') => {
    const now = performance.now()
    if (now - lastTap < TAP_GAP) return
    lastTap = now
    play('tap', emphasis ? { emphasis } : undefined)
  }

  const paint = (index: number) => {
    const pose = poseOf(magnets[index])
    const lift = Math.max(0, pose.lift)
    const mover = movers[index]
    if (mover) {
      put(
        mover,
        'transform',
        `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.turn.toFixed(2)}deg) scale(${(1 + LIFT_GROWS * lift).toFixed(3)})`,
      )
      put(mover, 'opacity', where[index] === 'off' ? '' : '1')
      put(mover, 'zIndex', where[index] === 'held' ? '2' : lift > 0.05 ? '1' : '')
    }
    // Its shadow falls further and fainter the further it is off the door.
    const air = airs[index]
    if (air) {
      put(air, 'opacity', (Math.min(1, lift) * 0.3).toFixed(3))
      put(
        air,
        'transform',
        `translate(${(2 + lift * 2).toFixed(2)}px, ${(3 + lift * 4).toFixed(2)}px)`,
      )
    }
  }

  /** Puts `index` in its place at once, at rest. */
  const settle = (index: number) => {
    where[index] = 'home'
    setPose(magnets[index], stillPose(index, em))
    setSpeed(magnets[index], { x: 0, y: 0, turn: 0, lift: 0 })
    paint(index)
  }

  /** Every magnet left somewhere goes home `after` seconds from now, one after another. */
  const sendHome = (after: number) => {
    let order = 0
    for (const index of letters)
      if (where[index] === 'placed') homeAt[index] = clock + after + order++ * HOME_EVERY
    if (!calm) return
    // Nothing moves by itself with reduced motion: one timer puts them back, without the hop.
    clearTimeout(homing)
    homing = window.setTimeout(() => {
      for (const index of letters) if (where[index] === 'placed') settle(index)
    }, after * 1000)
  }

  const frame = (dt: number) => {
    clock += dt
    // The entrance: once it is due, they are stuck on in turn.
    if (!started && ready) {
      started = true
      for (const [order, index] of letters.entries())
        if (where[index] === 'off') stickAt[index] = clock + order * STICK_EVERY
    }
    for (const [index, due] of hops) {
      if (clock < due) continue
      hops.delete(index)
      kick(magnets[index], { y: -200, turn: index % 2 === 0 ? 140 : -140, lift: 7 }, shoveCap)
    }
    for (const index of letters) {
      const magnet = magnets[index]
      const home = wavePose(index, clock, em)
      if (where[index] === 'off') {
        if (!started || clock < stickAt[index]) continue
        where[index] = 'sticking'
      }
      if (where[index] === 'sticking') {
        // Held off the door, a touch large and askew, it is pulled in faster and faster.
        const from = sticking[index]
        const t = Math.min(1, (clock - stickAt[index]) / STICK_FOR)
        const away = 1 - t * t * t
        setPose(magnet, {
          x: home.x + from.x * away,
          y: home.y + from.y * away,
          turn: home.turn + from.turn * away,
          lift: from.lift * away,
        })
        if (t >= 1) {
          // It clacks flat and rocks once.
          where[index] = 'home'
          setSpeed(magnet, { x: 0, y: 0, turn: -from.turn * 9, lift: -5 })
        }
      } else if (where[index] === 'held')
        // It follows the pointer by itself; only its turn and its lift are on springs.
        stepMagnet(magnet, { ...poseOf(magnet), turn: 0, lift: 1 }, dropSpring, dt)
      else if (where[index] === 'placed') {
        if (clock >= homeAt[index]) {
          // Back to its place with a little hop off the door.
          where[index] = 'home'
          kick(magnet, { lift: 7 }, shoveCap)
        } else stepMagnet(magnet, left[index], dropSpring, dt)
      } else stepMagnet(magnet, home, magnetSpring, dt)
      // A magnet is never behind the door.
      if (poseOf(magnet).lift < -0.35) setPose(magnet, { lift: -0.35 })
      paint(index)
    }
  }

  // The loop runs only near the screen, in a showing tab, with no doohickey open over the page and
  // motion allowed; the magnets are
  // layers of their own only while it does.
  const layered = (on: boolean) => {
    for (const mover of movers) if (mover) mover.style.willChange = on ? 'transform' : ''
  }
  let raf = 0
  let near = false
  let then = 0
  // While every magnet only rides the wave, a frame in two at 60 Hz moves it as well: the wave
  // moves a few hundredths of a pixel a frame.
  const resting = () =>
    started &&
    hops.size === 0 &&
    letters.every((index) => where[index] === 'home' && onlyWaving(magnets[index]))
  let owed = 0
  const tick = (now: number) => {
    owed += Math.max(0, (now - then) / 1000)
    then = now
    if (owed >= RESTING_FRAME || !resting()) {
      frame(Math.min(1 / 30, owed))
      owed = 0
    }
    raf = requestAnimationFrame(tick)
  }
  const sync = () => {
    const run = near && !calm && document.visibilityState === 'visible' && !pageCovered()
    if (run && !raf) {
      layered(true)
      then = performance.now()
      raf = requestAnimationFrame(tick)
    } else if (!run && raf) {
      cancelAnimationFrame(raf)
      raf = 0
      layered(false)
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      near = !!entries.at(-1)?.isIntersecting
      sync()
    },
    { rootMargin: '64px' },
  )
  observer.observe(phrase)

  const hopAll = () => {
    for (const [order, index] of letters.entries())
      if (!hops.has(index) && where[index] === 'home') hops.set(index, clock + order * 0.045)
  }

  const letterAt = (target: EventTarget | null) => {
    const room = target instanceof Element ? target.closest('[data-letter]') : null
    const index = room instanceof HTMLElement ? Number(room.dataset.letter) : Number.NaN
    return Number.isInteger(index) ? index : null
  }

  /** The pointer hands a share of its speed to the magnets it brushes, nearest most. */
  const shove = (event: PointerEvent) => {
    if (calm || event.pointerType !== 'mouse') return
    const now = performance.now()
    const previous = last
    last = { x: event.clientX, y: event.clientY, t: now }
    if (!previous || now - previous.t > 120) return
    const dt = Math.max(8, now - previous.t) / 1000
    const vx = (event.clientX - previous.x) / dt
    const vy = (event.clientY - previous.y) / dt
    for (const index of letters) {
      if (hold?.index === index || where[index] === 'off') continue
      const rect = movers[index]?.getBoundingClientRect()
      if (!rect) continue
      const distance = Math.hypot(
        rect.left + rect.width / 2 - event.clientX,
        rect.top + rect.height / 2 - event.clientY,
      )
      if (distance > SHOVE_REACH) continue
      const share = 0.3 * (1 - distance / SHOVE_REACH)
      kick(magnets[index], { x: vx * share, y: vy * share, turn: vx * share * 0.7 }, shoveCap)
    }
  }

  const flick = (index: number) => {
    tap()
    if (where[index] === 'placed') {
      // A click on a magnet left somewhere sends it home.
      homeAt[index] = clock
      if (calm) sendHome(0)
      return
    }
    if (calm) return
    // A full turn: the magnet is set a turn back, which looks the same, and springs round.
    const way = index % 2 === 0 ? 1 : -1
    const turn = poseOf(magnets[index]).turn
    if (Math.abs(turn) < 200) setPose(magnets[index], { turn: turn - 360 * way })
    kick(magnets[index], { y: -220, lift: 7 }, shoveCap)
    flicked.add(index)
    if (flicked.size < letters.length) return
    // Every magnet flicked: the whole phrase hops, one after another.
    flicked.clear()
    play('success')
    hopAll()
  }

  const onPointerDown = (event: PointerEvent) => {
    const index = letterAt(event.target)
    if (index === null || event.button !== 0 || hold || where[index] === 'off') return
    wakeSound()
    const room = movers[index]?.parentElement?.getBoundingClientRect()
    // The room a magnet has is the paragraph it is in.
    const page = phrase.closest('p')?.getBoundingClientRect()
    if (!room || !page) return
    phrase.setPointerCapture(event.pointerId)
    const pose = poseOf(magnets[index])
    hold = {
      id: event.pointerId,
      index,
      dx: event.clientX - pose.x,
      dy: event.clientY - pose.y,
      moved: 0,
      room: {
        left: page.left - em - room.left,
        right: page.right + em - room.right,
        top: page.top - em - room.top,
        bottom: page.bottom + em * 1.5 - room.bottom,
      },
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    const held = hold
    if (!held || held.id !== event.pointerId) {
      shove(event)
      return
    }
    const magnet = magnets[held.index]
    const pose = poseOf(magnet)
    const x = clamp(event.clientX - held.dx, held.room.left, held.room.right)
    const y = clamp(event.clientY - held.dy, held.room.top, held.room.bottom)
    held.moved += Math.hypot(x - pose.x, y - pose.y)
    if (held.moved < DRAG_FROM) return
    // Picked up: it comes off the door and goes where the pointer does.
    where[held.index] = 'held'
    setPose(magnet, { x, y })
    setSpeed(magnet, { x: 0, y: 0 })
    if (calm) {
      setPose(magnet, { turn: 0, lift: 1 })
      paint(held.index)
    }
    shove(event)
  }

  const letGo = (event: PointerEvent) => {
    const held = hold
    if (!held || held.id !== event.pointerId) return
    hold = null
    if (where[held.index] !== 'held') {
      // It never left the door: a click.
      if (event.type === 'pointerup') flick(held.index)
      return
    }
    tap()
    const magnet = magnets[held.index]
    const pose = poseOf(magnet)
    const home = stillPose(held.index, em)
    if (Math.hypot(pose.x - home.x, pose.y - home.y) < em * 0.4) where[held.index] = 'home'
    else {
      // Left where it was let go, a little askew, as a magnet put down is.
      where[held.index] = 'placed'
      left[held.index] = { x: pose.x, y: pose.y, turn: home.turn * 2.4, lift: 0 }
    }
    if (calm) {
      setPose(magnet, where[held.index] === 'home' ? home : left[held.index])
      paint(held.index)
    }
    sendHome(LINGERS)
  }

  const onClick = (event: MouseEvent) => {
    // A pointer's click was a magnet's own, on its pointer events. Enter or Space, which has no
    // magnet, hops them all.
    if (event.detail > 0) return
    wakeSound()
    tap()
    if (!calm) hopAll()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      sendHome(0)
      return
    }
    // The arrow keys shove the lot, as a hand swept through them would.
    const way = arrows.get(event.key)
    if (!way || calm) return
    // Handled here, so an open doohickey's arrow keys leave it be.
    event.preventDefault()
    if (!event.repeat) tap('subtle')
    for (const index of letters)
      if (where[index] === 'home' || where[index] === 'placed')
        kick(
          magnets[index],
          { x: way[0] * 170, y: way[1] * 170, turn: (way[0] || way[1]) * (index % 2 ? 150 : -90) },
          shoveCap,
        )
    sendHome(LINGERS)
  }

  const onLeave = () => {
    last = null
  }

  const listeners = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', letGo],
    ['pointercancel', letGo],
    ['pointerleave', onLeave],
  ] as const
  for (const [type, listener] of listeners) phrase.addEventListener(type, listener)
  phrase.addEventListener('click', onClick)
  phrase.addEventListener('keydown', onKeyDown)
  document.addEventListener('visibilitychange', sync)
  const uncover = onPageCover(sync)

  return {
    stickOn() {
      if (ready) return
      ready = true
      if (calm) {
        for (const index of letters) if (where[index] === 'off') settle(index)
        return
      }
      // Off screen the loop doesn't run, so nothing is stuck on: the magnets are simply put in
      // place, where the loop finds them when they come into view.
      entering = window.setTimeout(() => {
        if (started) return
        started = true
        for (const index of letters) if (where[index] === 'off') settle(index)
      }, ENTERS_BY)
    },
    setCalm(next) {
      calm = next
      if (calm && ready) for (const index of letters) if (where[index] === 'off') settle(index)
      sync()
    },
    stop() {
      observer.disconnect()
      cancelAnimationFrame(raf)
      raf = 0
      layered(false)
      clearTimeout(entering)
      clearTimeout(homing)
      for (const [type, listener] of listeners) phrase.removeEventListener(type, listener)
      phrase.removeEventListener('click', onClick)
      phrase.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', sync)
      uncover()
    },
  }
}
