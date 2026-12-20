import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

import { cardOnWall } from '#/doohickeys/list'
import { ModelPickerScene } from '#/doohickeys/model-picker/hero'
import { setLastPick } from '#/doohickeys/model-picker/last-pick'
import { firstPick } from '#/doohickeys/model-picker/models'
import type { PickerWheels, WheelKey } from '#/doohickeys/model-picker/picker-wheels'
import { fitted, frame, pickerMiddle } from '#/doohickeys/model-picker/scene'

import { movePoint, steps, timeline, turnPath } from './model-picker-video'
import type { Step, Target } from './model-picker-video'
import { tunedNumber, useTuningQuery } from './scene-tuning'

declare global {
  interface Window {
    /** The loop's length in ms, whether it's ready to play, and a restart from its first frame. */
    modelPickerVideo?: { length: number; ready: boolean; restart: () => void }
  }
}

/** The stage: a square the recorder captures at 2x, 1080 px a side. */
const side = 540
/** Where the pointer rests between loops, on the stage. */
const home = { x: side * 0.79, y: side * 0.84 }
// The wheels' DOM rows, in the order their scrollers come in the content.
const wheelOrder: readonly WheelKey[] = ['lab', 'tier', 'version', 'effort']

/**
 * The model picker alone on its open card's colour, its pill in the middle of a square, with a
 * macOS pointer playing the demo loop (`model-picker-video.ts`). ?pt= sets the drawing's point
 * size, in CSS px (1.3 by default). It loops in the browser; `tools/model-picker-video/record.ts`
 * steps its clock frame by frame and records one loop.
 */
export function ModelPickerVideoFixture() {
  const [wheels, setWheels] = useState<PickerWheels | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const pointer = useRef<SVGSVGElement>(null)
  const pt = tunedNumber(useTuningQuery(), 'pt', 1.3)
  // Every loop starts on the picker's first pick.
  useLayoutEffect(() => setLastPick(firstPick), [])
  useEffect(() => {
    if (!wheels || !stage.current || !pointer.current) return
    return play(wheels, stage.current, pointer)
  }, [wheels])
  // The scene's box, sized so its point is `pt`, with the pill in the stage's middle.
  const box: CSSProperties = {
    width: fitted.width * pt,
    height: fitted.height * pt,
    left: side / 2 - (fitted.width * pt) / 2,
    top: side / 2 - (fitted.height * pt) / 2 - (pickerMiddle.y - frame.height / 2) * pt,
  }
  return (
    <main
      data-model-picker-video
      className={`fixed inset-0 isolate z-50 flex items-center justify-center overflow-hidden ${cardOnWall}`}
    >
      <div ref={stage} className="relative shrink-0" style={{ width: side, height: side }}>
        <div className="absolute" style={box}>
          <ModelPickerScene place="view" wheelsRef={setWheels} />
        </div>
        <MacPointer ref={pointer} />
      </div>
    </main>
  )
}

/** The macOS arrow, its tip at the stage's origin until moved, its size the system's at 1.2. */
function MacPointer({ ref }: { ref: RefObject<SVGSVGElement | null> }) {
  return (
    <svg
      ref={ref}
      aria-hidden
      viewBox="0 0 17 25"
      width={20}
      height={29.4}
      className="pointer-events-none absolute top-0 left-0 z-10 overflow-visible drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.35)]"
      style={{ transform: `translate(${home.x}px, ${home.y}px)` }}
    >
      {/* The tip at (1, 1): a white outline round a black arrow with its tail. */}
      <path
        d="M1 1v19.4l4.7-4.5 3 7 3.4-1.45-2.95-6.9h6.6z"
        fill="#fff"
        stroke="#fff"
        strokeWidth={2}
        strokeLinejoin="round"
        transform="translate(-1 -1)"
      />
      <path
        d="M2.3 4.1v13.3l3.7-3.55 3.15 7.35 1.35-.58-3.1-7.27h5.2z"
        fill="#000"
        transform="translate(-1 -1)"
      />
    </svg>
  )
}

type Live =
  | { kind: 'rest' }
  | { kind: 'move'; from: Point; to: Point }
  | {
      kind: 'turn'
      drive: ReturnType<PickerWheels['drive']>
      path: ReturnType<typeof turnPath>
      ended: boolean
    }
type Point = { x: number; y: number }

/**
 * Plays the loop on `wheels` a frame at a time, from the stage's clock, until stopped: the pointer
 * moves, hovers what's under it and turns the wheels. Starts once the drum has drawn the wheels.
 */
function play(wheels: PickerWheels, stage: HTMLElement, pointer: RefObject<SVGSVGElement | null>) {
  const { starts, length } = timeline()
  let startAt: number | null = null
  let index = -1
  let live: Live = { kind: 'rest' }
  let at: Point = home
  const hover = pointerEvents()
  let running = true
  const control = { length, ready: false, restart: () => (startAt = null) }
  window.modelPickerVideo = control

  // The stage's point for a target, as it's laid out now.
  const resolve = (target: Target): Point => {
    if (target.at === 'home') return home
    const element =
      target.at === 'pill'
        ? stage.querySelector('button[aria-expanded]')
        : stage.querySelectorAll('[data-wheel-scroller]')[wheelOrder.indexOf(target.at)]
            ?.parentElement?.parentElement
    const rect = element?.getBoundingClientRect()
    const origin = stage.getBoundingClientRect()
    if (!rect) return at
    return {
      x: rect.left - origin.left + rect.width * target.x,
      y: rect.top - origin.top + rect.height * target.y,
    }
  }
  const begin = (step: Step) => {
    if (step.kind === 'move') live = { kind: 'move', from: at, to: resolve(step.to) }
    else if (step.kind === 'turn') {
      const { key } = step.gesture
      live = {
        kind: 'turn',
        drive: wheels.drive(key),
        path: turnPath(step.gesture, Math.round(wheels.rowOf(key))),
        ended: false,
      }
    } else live = { kind: 'rest' }
  }
  const finish = (step: Step) => {
    if (live.kind === 'move') at = live.to
    if (live.kind === 'turn' && !live.ended && step.kind === 'turn') {
      const { top } = live.path(Infinity)
      live.drive?.scroll(top)
      live.drive?.end(top)
    }
  }
  const advance = (step: Step, local: number) => {
    if (live.kind === 'move' && step.kind === 'move')
      at = movePoint(live.from, live.to, local / step.ms, step)
    else if (live.kind === 'turn' && !live.ended) {
      const now = live.path(local)
      live.drive?.scroll(now.top)
      if (now.done) {
        live.drive?.end(now.top)
        live.ended = true
      }
    }
  }

  const tick = (now: number) => {
    if (!running) return
    requestAnimationFrame(tick)
    if (!control.ready) {
      control.ready = stage.querySelector('[data-drawn]') !== null
      if (!control.ready) return
    }
    if (startAt === null) {
      startAt = now
      index = -1
      live = { kind: 'rest' }
      at = home
    }
    let t = now - startAt
    // In the browser it plays round and round; the recorder takes one loop.
    if (t >= length) {
      if (index >= 0) finish(steps[index])
      startAt += length * Math.floor(t / length)
      t -= length * Math.floor(t / length)
      index = -1
      at = home
    }
    while (index + 1 < steps.length && t >= starts[index + 1]) {
      if (index >= 0) finish(steps[index])
      index += 1
      begin(steps[index])
    }
    if (index >= 0) advance(steps[index], t - starts[index])
    const origin = stage.getBoundingClientRect()
    if (pointer.current) pointer.current.style.transform = `translate(${at.x}px, ${at.y}px)`
    hover(origin.left + at.x, origin.top + at.y)
  }
  requestAnimationFrame(tick)
  return () => {
    running = false
    if (window.modelPickerVideo === control) delete window.modelPickerVideo
  }
}

/**
 * A mouse's pointer events at a drawn pointer: over, enter, out and leave as what's under it
 * changes, and a move as it moves, so the picker sees a pointer as it would a mouse's.
 */
function pointerEvents() {
  let last: Element | null = null
  let lastAt = { x: NaN, y: NaN }
  const init = (x: number, y: number, related: Element | null, bubbles: boolean) =>
    ({
      clientX: x,
      clientY: y,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      bubbles,
      composed: bubbles,
      relatedTarget: related,
    }) satisfies PointerEventInit
  const chain = (element: Element | null) => {
    const all: Element[] = []
    for (let each = element; each; each = each.parentElement) all.push(each)
    return all
  }
  return (x: number, y: number) => {
    const target = document.elementFromPoint(x, y)
    if (target !== last) {
      const was = last
      const leaving = chain(was).filter((each) => !each.contains(target))
      const entering = chain(target).filter((each) => !each.contains(was))
      was?.dispatchEvent(new PointerEvent('pointerout', init(x, y, target, true)))
      for (const each of leaving)
        each.dispatchEvent(new PointerEvent('pointerleave', init(x, y, target, false)))
      target?.dispatchEvent(new PointerEvent('pointerover', init(x, y, was, true)))
      for (const each of entering.reverse())
        each.dispatchEvent(new PointerEvent('pointerenter', init(x, y, was, false)))
      last = target
    }
    if (x !== lastAt.x || y !== lastAt.y)
      target?.dispatchEvent(new PointerEvent('pointermove', init(x, y, null, true)))
    lastAt = { x, y }
  }
}
