import { useRouterState } from '@tanstack/react-router'
import {
  LazyMotion,
  animate,
  domAnimation,
  m,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from 'motion/react'
import type { MotionStyle, MotionValue } from 'motion/react'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, Ref, RefObject } from 'react'

import { cardOnWall, type HeroPlace } from '#/doohickeys/list'
import { runDemo } from '#/doohickeys/model-picker/demo'
import { demoPointer, macArrow } from '#/doohickeys/model-picker/demo-pointer'
import {
  followLineup,
  holdLineup,
  setLastPick,
  showPick,
  useHydrated,
  useLastPick,
} from '#/doohickeys/model-picker/last-pick'
import { ClaudeMark, GeminiMark, GrokMark, OpenAIMark } from '#/doohickeys/model-picker/marks'
import { describe, effortOf, itemsOf, tierOf, versionOf } from '#/doohickeys/model-picker/models'
import type { LabId } from '#/doohickeys/model-picker/models'
import { PickerWheels } from '#/doohickeys/model-picker/picker-wheels'
import type { WheelKey } from '#/doohickeys/model-picker/picker-wheels'
import {
  attach,
  fitted,
  frame,
  picker,
  pickerMiddle,
  popover,
  popoverContent,
  prompt,
  send,
  wheelRow,
} from '#/doohickeys/model-picker/scene'
import { countClick } from '#/doohickeys/model-picker/tally-client'
import { detentTuning } from '#/doohickeys/model-picker/wheel-motion'
import { glassSurface } from '#/lib/glass'
import { useMediaQuery } from '#/lib/media-query'
import { spring, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'

// One point of the drawing (src/doohickeys/model-picker/scene.ts): the composer's right side
// across the middle of its box, or smaller where a short box couldn't hold the composer's height.
const pointSize = `min(calc(100cqw / ${fitted.width}), calc(100cqh / ${fitted.height}))`
const pt = (value: number) => `calc(${value} * var(--pt))`
// The composer's frame, placed so the picker's middle is the box's middle across, and the frame's
// own middle the box's middle down.
const frameStyle: CSSProperties & { '--pt': string } = {
  '--pt': pointSize,
  left: `calc(50cqw - ${pt(pickerMiddle.x)})`,
  top: `calc(50cqh - ${pt(frame.height / 2)})`,
  width: pt(frame.width),
  height: pt(frame.height),
}

// The picker alone (`bare`, the dev tools' trace page): its middle the box's middle both ways, a
// point the box's width over the composer's fitted width, as wide a box as the open card's.
const bareFrameStyle: CSSProperties & { '--pt': string } = {
  ...frameStyle,
  '--pt': `calc(100cqw / ${fitted.width})`,
  top: `calc(50cqh - ${pt(pickerMiddle.y)})`,
}

/** The essay's tally counts a hand's ticks of the open page's picker (the model is the tier and
 *  version wheels together), never the card's demo. */
const tallyClick = (key: WheelKey) =>
  countClick(key === 'tier' || key === 'version' ? 'model' : key)

/**
 * The Model Picker doohickey's hero: the model picker, the one real control, beside the send
 * button of an AI chat composer drawn in faint outline, as the Pseudo Glass hero draws its phone.
 * The picker stands in the middle of the box and the composer runs off to the left, fading out. The
 * card and the open card both show it, and it flies between them as a shared element; in the card
 * it is only a picture, the card being the link, and in the open card it opens (`Picker`).
 */
export function ModelPickerScene({
  place: shownIn,
  bare = false,
  wheelsRef,
}: {
  place: HeroPlace
  bare?: boolean
  /**
   * The picker's wheels, for the dev tools' capture page to turn them as the card's demo does
   * (`/dev/model-picker-video`); its turns, a script's, aren't counted in the essay's tally.
   */
  wheelsRef?: Ref<PickerWheels>
}) {
  const inCard = shownIn !== 'view'
  // How far open the picker is (0 to 1), which the wall behind it follows too.
  const grown = useMotionValue(0)
  const frame = useRef<HTMLDivElement>(null)
  useScrollGuard(inCard ? null : frame, grown)
  // Whether the popover is out at all: only then does a touch on the frame stay off the page.
  const [expanded, setExpanded] = useState(false)
  useMotionValueEvent(grown, 'change', (value) => setExpanded(value > 0))
  // The card and the cover crop the composer; the view leaves that to the flight's clip-path,
  // which follows the card as it grows (see ComposerScene).
  return (
    <LazyMotion features={domAnimation}>
      <div
        ref={frame}
        className={`[container-type:size] absolute inset-0 rounded-[inherit] ${inCard ? 'overflow-hidden' : expanded ? 'touch-none' : ''}`}
      >
        {/* The open card's clip makes it the backdrop root of the popover's frost, which so sees only
          what's inside the card: the card's 4% fill is the flying frame behind it, so the frost
          had the outlines on next to nothing, blurred them to next to nothing, and left them
          sharp through the glass. This is the card's own colour made opaque, so the frost has the
          wall to blur them into, as the Photos figure's glass has the photo. It comes in as the
          picker opens, matching the landed card exactly, since mid-flight the card is still
          translucent over the page. */}
        {inCard || bare ? null : (
          <m.div
            aria-hidden
            className={`absolute inset-0 rounded-[inherit] ${cardOnWall}`}
            style={{ opacity: grown }}
          />
        )}
        <div
          data-doohickey-shared="model-picker"
          aria-hidden={inCard || undefined}
          className="absolute"
          style={bare ? bareFrameStyle : frameStyle}
        >
          {bare ? null : <Outlines described={!inCard} />}
          <Picker
            interactive={!inCard}
            demo={shownIn === 'card'}
            grown={grown}
            wheelsRef={wheelsRef}
          />
        </div>
        {shownIn === 'card' ? <DemoArrow /> : null}
      </div>
    </LazyMotion>
  )
}

/**
 * The card's demo pointer (`demo-pointer.ts` moves it): macOS 27's arrow at its own size in the
 * drawing's points, unseen until the demo first moves it.
 */
function DemoArrow() {
  return (
    <img
      data-demo-pointer
      src={macArrow.src}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      className="pointer-events-none absolute top-0 left-0 max-w-none opacity-0 transition-opacity duration-150 select-none"
      style={{
        width: `calc(${macArrow.width} * ${pointSize})`,
        height: `calc(${macArrow.height} * ${pointSize})`,
      }}
    />
  )
}

/**
 * Keeps a scroll over the open picker's frame from scrolling the page while the popover is out,
 * Imo's ask ("I don't want to accidentally scroll the page"): the picker is turned by scrolling, so
 * a scroll meant for a wheel that lands beside it shouldn't carry the page away. A wheel scroller
 * still takes its own (and, `overscroll-none`, never passes it on); anything else over the frame is
 * dropped, a pinch zoom aside. With the popover fully closed (`grown` at 0) the page scrolls over
 * the frame as anywhere else. A touch is held by `touch-none` on the frame, also only while the
 * popover is out: a wheel scroller is the nearest scroll container of a touch on it, so the frame's
 * `touch-action` doesn't reach it.
 */
function useScrollGuard(
  frame: RefObject<HTMLDivElement | null> | null,
  grown: MotionValue<number>,
) {
  useEffect(() => {
    const element = frame?.current
    if (!element) return
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || grown.get() === 0) return
      const target = event.target
      if (target instanceof Element && target.closest('[data-wheel-scroller]')) return
      event.preventDefault()
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [frame, grown])
}

// The box's left edge, along the frame: the composer fades in from there over the first third of
// the box, so it runs off the left without a hard cut. Only the outlines fade, never the picker.
const boxLeft = `calc(${pt(pickerMiddle.x)} - 50cqw)`
// The fade masks a wrapper 4px bigger than the frame on every side, not the outlines' own svg:
// Chrome clips a masked layer to its box in whole pixels, which shaved the bottom of the frame's
// stroke, half a pixel inside its edge, to a faint line at the card's size. The gradient moves 4px
// on with the wrapper's left edge.
const fadeBleed = 4
const fade: CSSProperties = {
  inset: -fadeBleed,
  maskImage: `linear-gradient(to right, transparent calc(${boxLeft} + 4cqw + ${fadeBleed}px), black calc(${boxLeft} + 34cqw + ${fadeBleed}px))`,
}

/** The composer, its controls and its message, in thin lines and faint grey text. */
function Outlines({ described }: { described: boolean }) {
  const plusMiddle = { x: attach.left + attach.width / 2, y: attach.top + attach.height / 2 }
  const sendMiddle = { x: send.left + send.width / 2, y: send.top + send.height / 2 }
  return (
    <div className="absolute" style={fade}>
      <svg
        {...(described
          ? { role: 'img', 'aria-label': 'An AI chat composer, drawn in outline.' }
          : { 'aria-hidden': true })}
        viewBox={`0 0 ${frame.width} ${frame.height}`}
        className="absolute overflow-visible text-neutral-300 dark:text-neutral-700"
        style={{ inset: fadeBleed }}
        fill="none"
        stroke="currentColor"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect
          x={0.5}
          y={0.5}
          width={frame.width - 1}
          height={frame.height - 1}
          rx={frame.radius}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M${plusMiddle.x - 7} ${plusMiddle.y}h14M${plusMiddle.x} ${plusMiddle.y - 7}v14`}
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={sendMiddle.x}
          cy={sendMiddle.y}
          r={send.width / 2 - 0.5}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={`M${sendMiddle.x} ${sendMiddle.y + 6}v-12m-5 5 5-5 5 5`}
          vectorEffect="non-scaling-stroke"
        />
        <text
          x={prompt.left}
          y={prompt.baseline}
          fontSize={prompt.size}
          stroke="none"
          className="fill-neutral-400 dark:fill-neutral-500"
        >
          {prompt.text}
        </text>
      </svg>
    </div>
  )
}

// How the picker opens, in two moves that overlap and land together. It grows on a spring with no
// bounce, as SwiftUI's `.smooth` but quicker (0.35 s rather than 0.5 s), from its own bottom edge,
// wider either side and taller upward; 30% of the way through it starts sliding down until its
// middle is the closed pill's middle, on a spring 70% as long, so the two end at once. Closing runs
// it back: the slide home over the first 70%, the shrink over all of it. The overlap and its timing
// are our own choice, not Apple's.
const response = 0.35
const slideDelay = response * 0.3
const grow = toMotion(spring(response))
const slide = toMotion(spring(response - slideDelay))

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
const pillBottom = picker.top + picker.height
// Where the slide takes it: from standing on the pill's bottom edge, fully grown, to centred on the
// pill.
const slideBy = pickerMiddle.y - popover.height / 2 - (pillBottom - popover.height)

/**
 * The picker's box at `grown` of the way open (0 to 1) and `slid` of the slide, for open content
 * `content` points wide, in points. The pill's right edge stays put, so a longer name grows it
 * leftward, and the popover is centred on the pill, `shift` points across from it, as the wheel
 * being turned keeps its place (`picker-wheels.ts`).
 */
function useBox(
  grown: MotionValue<number>,
  slid: MotionValue<number>,
  content: MotionValue<number>,
  shift: MotionValue<number>,
  leaned: MotionValue<number>,
) {
  const width = useTransform([grown, content], ([g, c]: number[]) =>
    mix(picker.width(c), popover.width(c), g),
  )
  const middle = useTransform(
    [content, shift],
    ([c, s]: number[]) => picker.right - picker.width(c) / 2 + s,
  )
  const height = useTransform(grown, (g) => mix(picker.height, popover.height, g))
  return {
    width: useTransform(width, pt),
    height: useTransform(height, pt),
    left: useTransform([width, middle], ([w, x]: number[]) => pt(x - w / 2)),
    top: useTransform([height, slid], ([h, s]: number[]) => pt(pillBottom - h + s * slideBy)),
    // The lean moves it, not its layout: a transform moves by fractions of a pixel, where the
    // top was rounded to whole ones, 1 pt steps in Imo's recording of a lean.
    y: useTransform(leaned, pt),
    borderRadius: useTransform(grown, (g) => pt(mix(picker.height / 2, popover.radius, g))),
  }
}

/**
 * The card's picker's open state, for the open card's to take over: a click on the card closes
 * its demo's picker, but the flight hides the card a tenth of a second later, so the open card's
 * picker starts where the card's has got to, at its speed, and finishes the close in flight.
 */
type PickerOpening = {
  grown: MotionValue<number>
  slid: MotionValue<number>
  shift: MotionValue<number>
}
let cardOpening: PickerOpening | null = null

type PickerProps = {
  interactive: boolean
  demo: boolean
  grown: MotionValue<number>
  wheelsRef?: Ref<PickerWheels>
}

/**
 * The model picker. Closed, a pill of the lab's logo, the model and its effort; open, a popover in
 * static glass over the composer with the same at twice the size, laid out at the open size and
 * scaled down by half closed, so they're sharp once open. In the open card a mouse over it opens it
 * and leaving closes it; a tap (no hover) or a key toggles it, and a tap outside or Escape closes
 * it; elsewhere it stays closed. Opening makes no sound.
 *
 * Open, each part (logo, tier, version, effort) is a wheel on one drum (`picker-wheels.ts`), drawn
 * into a canvas over the glass, clipped to the popover's pill and scaled as the content is, which
 * a scroll over it turns, through the browser's own scroll snap (`WheelScroller`): picking a lab,
 * tier or version turns the wheels after it to match
 * (`turn` in `models.ts`), and the pill fits what's picked. The DOM
 * keeps the picked model as text under the canvas, unseen, and draws it itself until the drum can
 * (and in the card, which is only a picture).
 */

function Picker({ interactive, demo, grown, wheelsRef }: PickerProps) {
  const [open, setOpen] = useState(false)
  // The last pick, shared with the card (`last-pick.ts`).
  const pick = useLastPick()
  const hydrated = useHydrated()
  // Followed live: Motion's hook reads the setting once, so turning Reduce Motion on with the page
  // open left the wheels leaning.
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const slid = useMotionValue(0)
  const contentWidth = useMotionValue<number>(popoverContent.width)
  const shift = useMotionValue(0)
  const leaned = useMotionValue(0)
  const box = useBox(grown, slid, contentWidth, shift, leaned)
  const contentScale = useTransform(grown, (g) => mix(1 / popover.scale, 1, g))
  const pillFill = useTransform(grown, (g) => 1 - g)
  // SAFETY: motion sets a CSS variable given a motion value; its types only list CSS properties.
  const glassStyle = { '--open': grown } as MotionStyle
  const ref = useRef<HTMLButtonElement>(null)
  // The card's picture of it, which its demo drives (`useCardDemo`).
  const picture = useRef<HTMLSpanElement>(null)
  const content = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const labRow = useRef<HTMLSpanElement>(null)
  const tierRow = useRef<HTMLSpanElement>(null)
  const versionRow = useRef<HTMLSpanElement>(null)
  const effortRow = useRef<HTMLSpanElement>(null)
  const scrollers = useRef<Record<WheelKey, HTMLElement | null>>({
    lab: null,
    tier: null,
    version: null,
    effort: null,
  })
  const hovered = useRef(false)
  // The card's demo shows its picks for this visit only, and makes no sound.
  const [wheels] = useState(
    () =>
      new PickerWheels({
        grown,
        contentWidth,
        shift,
        leaned,
        onPick: interactive ? setLastPick : showPick,
        silent: !interactive,
        onClick: interactive && !wheelsRef ? tallyClick : undefined,
      }),
  )
  const { woken, hidden } = useCardDemo(demo, picture, wheels, setOpen, reduceMotion)
  // Drawn as a drum in the open card, and in the card once its demo has first run.
  const live = interactive || woken
  useLayoutEffect(() => {
    if (!demo) return
    const opening = { grown, slid, shift }
    cardOpening = opening
    return () => {
      if (cardOpening === opening) cardOpening = null
    }
  }, [demo, grown, slid, shift])
  // Taken before the first paint and the close below, so the open card's picker never shows closed
  // first, and its close carries on at the card's speed.
  const carried = useRef<Record<keyof PickerOpening, number> | null>(null)
  useLayoutEffect(() => {
    const from = cardOpening
    if (!interactive || !from || from.grown.get() <= 0.001) return
    grown.jump(from.grown.get())
    slid.jump(from.slid.get())
    shift.jump(from.shift.get())
    carried.current = {
      grown: from.grown.getVelocity(),
      slid: from.slid.getVelocity(),
      shift: from.shift.getVelocity(),
    }
  }, [interactive, grown, slid, shift])

  useImperativeHandle(wheelsRef, () => wheels, [wheels])

  // The capture page (`wheelsRef`) films the built-in lineup.
  useLiveLineup(open, !wheelsRef)

  useEffect(() => {
    wheels.setState(open, reduceMotion)
  }, [open, reduceMotion, wheels])

  // Show the pick on the wheels, before the frame paints; the card, hidden under the open doohickey,
  // jumps to each pick made there rather than playing it unseen.
  const still = !interactive && hidden
  useLayoutEffect(() => {
    wheels.show(pick, still)
  }, [pick, still, wheels])

  useEffect(() => {
    const [button, inner, target] = [
      ref.current ?? picture.current,
      content.current,
      canvas.current,
    ]
    if (!live || !button || !inner || !target) return
    return wheels.attach({
      button,
      content: inner,
      canvas: target,
      wheels: {
        lab: labRow.current,
        tier: tierRow.current,
        version: versionRow.current,
        effort: effortRow.current,
      },
      scrollers: scrollers.current,
      inkMark: inner.querySelector('[data-mark="openai"] svg'),
    })
  }, [live, wheels])

  // In the card, which nothing picks in, the pill fits its content (the last pick) as the DOM lays
  // it out once the font has loaded.
  useEffect(() => {
    if (live) return
    let fitting = true
    void document.fonts.ready.then(() => {
      const inner = content.current
      const pt = inner && parseFloat(getComputedStyle(inner).fontSize) / popoverContent.fontSize
      if (fitting && inner && pt) contentWidth.jump(inner.offsetWidth / pt)
    })
    return () => {
      fitting = false
    }
  }, [live, contentWidth, pick])

  useEffect(() => {
    if (!live) return
    const to = open ? 1 : 0
    // With reduced motion it jumps (DESIGN.md: nothing slides or scales).
    // The popover slides back over the pill as it shrinks, from wherever turning a wheel left it,
    // and opens centred on it, though it opens again before it's home.
    if (reduceMotion) {
      grown.jump(to)
      slid.jump(to)
      shift.jump(0)
      return
    }
    const speed = carried.current
    carried.current = null
    const moves = [
      animate(grown, to, { ...grow, velocity: speed?.grown }),
      animate(
        slid,
        to,
        open ? { ...slide, delay: slideDelay } : { ...slide, velocity: speed?.slid },
      ),
      animate(shift, 0, { ...grow, velocity: speed?.shift }),
    ]
    return () => {
      for (const move of moves) move.stop()
    }
  }, [open, live, reduceMotion, grown, slid, shift])

  // Open, a tap outside closes it, and so does Escape, before the open doohickey sees the key
  // (its listener skips a key already handled).
  useEffect(() => {
    if (!open || !interactive) return
    const onPointer = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node) || !ref.current?.contains(target)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey, { capture: true })
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey, { capture: true })
    }
  }, [open, interactive])

  const lab = pick.labs[pick.lab]
  const effort = effortOf(pick)
  const items = itemsOf(pick)
  // Each wheel's scroller, in its DOM row, while the picker is interactive.
  const scrollerOf = (key: WheelKey) =>
    interactive ? (
      <WheelScroller
        rows={items[key].length}
        pitch={key === 'lab' ? wheelRow.logoGap : wheelRow.gap}
        open={open}
        ref={(element) => {
          scrollers.current[key] = element
        }}
      />
    ) : null
  const contentNode = (
    <>
      <m.span
        aria-hidden
        className="absolute inset-0 rounded-[inherit] bg-black/5 dark:bg-white/8"
        style={{ opacity: pillFill }}
      />
      <m.span aria-hidden className={popoverGlass} style={glassStyle} />
      <m.span
        ref={content}
        className="group/content relative flex shrink-0 items-center"
        style={{
          gap: pt(popoverContent.gap),
          fontSize: pt(popoverContent.fontSize),
          scale: contentScale,
        }}
      >
        <span
          ref={labRow}
          className="relative flex shrink-0 group-data-drawn/content:opacity-0"
          style={logoSize}
        >
          {pick.labs.map((each) => (
            <span
              key={each.id}
              data-mark={each.id}
              className={each.id === lab.id ? 'contents' : 'hidden'}
            >
              {logos[each.id]}
            </span>
          ))}
          {scrollerOf('lab')}
        </span>
        <span className="flex font-medium" style={{ gap: `${popoverContent.nameGap}em` }}>
          <span ref={tierRow} className={wheelText} style={{ order: lab.versionFirst ? 1 : 0 }}>
            {tierOf(pick).name}
            {scrollerOf('tier')}
          </span>
          <span ref={versionRow} className={items.version.length === 0 ? 'hidden' : wheelText}>
            {versionOf(pick).name}
            {scrollerOf('version')}
          </span>
        </span>
        <span
          ref={effortRow}
          className={`${effort === undefined ? 'hidden' : wheelText} text-neutral-500 dark:text-neutral-400`}
        >
          {effort}
          {scrollerOf('effort')}
        </span>
      </m.span>
      {live ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <m.canvas
            ref={canvas}
            className="absolute top-1/2 left-1/2 -translate-1/2"
            style={{
              width: pt(wheelRow.canvasWidth),
              height: pt(popover.height),
              scale: contentScale,
            }}
          />
        </span>
      ) : null}
    </>
  )
  // Until hydration, a visitor with a kept pick (`PICK_SCRIPT`) sees the prerendered pill hidden,
  // not `firstPick` flashing before theirs; it fades in once React has rendered the kept pick.
  const className = `absolute flex items-center justify-center text-neutral-900 transition-opacity duration-150 dark:text-neutral-100 ${hydrated ? '' : '[:root[data-model-pick=kept]_&]:opacity-0'}`
  if (!interactive)
    return (
      // `data-model` tells the social card's photographer (lineup/card.ts) what it shows.
      <m.span ref={picture} data-model={describe(pick)} className={className} style={box}>
        {contentNode}
      </m.span>
    )
  return (
    <m.button
      ref={ref}
      type="button"
      aria-expanded={open}
      aria-label={`Model: ${describe(pick)}`}
      // A mouse or pen opens it by hovering; a touch, which can't hover, or a key toggles it
      // through the click.
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setOpen(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setOpen(false)
      }}
      onPointerDown={(event) => {
        hovered.current = event.pointerType !== 'touch'
      }}
      onClick={(event) => {
        // A click from a hovering pointer leaves it as the hover set it.
        if (event.detail > 0 && hovered.current) return
        setOpen((value) => !value)
      }}
      className={`${className} cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring`}
      style={box}
    >
      {contentNode}
    </m.button>
  )
}

/** Asks for the live lineup, if this picker `follows` it, and never lets it change while `open`. */
function useLiveLineup(open: boolean, follows: boolean) {
  useEffect(() => {
    if (follows) followLineup()
  }, [follows])
  useEffect(() => (open ? holdLineup() : undefined), [open])
}

/**
 * The homepage card's demo (`demo.ts`): it runs while the card is mostly on screen and shown, no
 * doohickey is open, and motion isn't reduced. A click on the card stops it at once, so the picker
 * closes in full before the card flies; back home, it first rests on what was picked in the
 * doohickey. Returns whether it has run, so the card draws the drum only once it's needed, and
 * whether the card is hidden under the open doohickey.
 */
function useCardDemo(
  demo: boolean,
  picture: { current: HTMLElement | null },
  wheels: PickerWheels,
  setOpen: (open: boolean) => void,
  reduceMotion: boolean,
) {
  const [seen, setSeen] = useState(false)
  const [woken, setWoken] = useState(false)
  // Clicked, so the picker starts closing with the click, not a moment later once the doohickey's
  // address has changed; spent once it has.
  const [clicked, setClicked] = useState(false)
  // Lifted by the flight (data-lifted on the card's link), from takeoff until it lands back.
  const [lifted, setLifted] = useState(false)
  const landedAt = useRef(-Infinity)
  const opened = useRouterState({
    select: (state) => state.location.pathname.startsWith('/doohickeys/'),
  })
  if (clicked && opened) setClicked(false)
  useEffect(() => {
    const element = picture.current
    const link = element?.closest('a')
    if (!demo || !element || !link) return
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), {
      threshold: 0.6,
    })
    watch.observe(element)
    // A click that opens the doohickey here, not one into a new tab or window.
    const onClick = (event: MouseEvent) => {
      if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) setClicked(true)
    }
    link.addEventListener('click', onClick)
    let was = link.hasAttribute('data-lifted')
    const lift = new MutationObserver(() => {
      const now = link.hasAttribute('data-lifted')
      if (now === was) return
      if (was) landedAt.current = performance.now()
      was = now
      setLifted(now)
    })
    lift.observe(link, { attributes: true, attributeFilter: ['data-lifted'] })
    return () => {
      watch.disconnect()
      lift.disconnect()
      link.removeEventListener('click', onClick)
    }
  }, [demo, picture])
  const running = demo && seen && !opened && !clicked && !lifted && !reduceMotion
  // Adjusted while rendering, not in an effect, so the drum is drawn on the same render. The
  // demo's first move waits a moment, by which time the picker's effects have attached it.
  if (running && !woken) setWoken(true)
  useEffect(() => {
    if (!running) return
    const pill = picture.current
    const image = pill?.closest('a')?.querySelector<HTMLElement>('[data-demo-pointer]')
    const pointer = pill && image ? demoPointer({ image, pill, wheels }) : undefined
    // Just landed back from the doohickey ("it preserves whatever I was playing with").
    const stop = runDemo(wheels, setOpen, {
      returned: performance.now() - landedAt.current < 1000,
      pointer,
    })
    return () => {
      stop()
      pointer?.stop()
    }
  }, [running, wheels, setOpen, picture])
  return { woken, hidden: opened || lifted }
}

// The open popover's glass, the site's static glass (src/lib/glass.ts), as the Pseudo Glass hero's
// controls are. It comes in as the picker grows by fading its own layers (the dark knee at its
// share, and the frost with its fill and rims), not the element: an element below full opacity is
// a backdrop root, so the frost inside it would see nothing behind and come out clear until the
// fade ended, then pop.
const popoverGlass = tw(
  `absolute inset-0 rounded-[inherit] ${glassSurface.loading} before:opacity-[calc(var(--glass-knee-share,0)*var(--open))]! after:opacity-(--open)`,
)

// A wheel's picked row in the DOM, the row's height and on one line. Once the drum draws the
// wheels (`data-drawn`), its text is there only for the page's structure: its fill goes clear, its
// colour still giving the drum its ink.
const wheelText = tw(
  'relative flex items-center leading-none whitespace-nowrap group-data-drawn/content:[-webkit-text-fill-color:transparent]',
)

type WheelScrollerProps = {
  /** How many rows the wheel has. */
  rows: number
  /** The gap between its rows, in points. */
  pitch: number
  open: boolean
  ref: (element: HTMLElement | null) => void
}

/**
 * A wheel's own scroller, unseen, over its column: a snap point a row, each `scrollPerRow` rows'
 * pitch apart (three; at one, a light trackpad flick ran on a row too easily), so a row takes that
 * much scroll. It is one snap point tall, so its scroll in snap points is the wheel's position, which
 * `PickerWheels` follows. The browser does the rest: the trackpad's momentum, a mouse wheel's
 * notches, the snap once a scroll ends, and keeping a scroll on the wheel it started on. At its ends
 * it stops dead and scrolls nothing else (`overscroll-none`), and `PickerWheels` leans the
 * popover by the wheel events that push on; a touch, which sends none, gets the platform's own
 * overscroll there instead (`overscroll-contain` for a coarse pointer).
 * It takes no pointer while the picker is closed, so a scroll over the pill scrolls the page. Its
 * reach stays two rows' pitch tall whatever the spacing (clipped, which clips the pointer too), so
 * a taller scroller doesn't take scrolls from above or below the popover.
 */
function WheelScroller({ rows, pitch, open, ref }: WheelScrollerProps) {
  const reach = pt(2 * (wheelRow.height + pitch))
  // One snap point.
  const height = pt(detentTuning.scrollPerRow * (wheelRow.height + pitch))
  return (
    <span
      className="pointer-events-none absolute top-1/2 left-0 block w-full -translate-y-1/2 overflow-hidden"
      style={{ height: reach }}
    >
      <span
        ref={ref}
        data-wheel-scroller
        tabIndex={-1}
        className="absolute top-1/2 left-0 block w-full -translate-y-1/2 snap-y snap-mandatory [scrollbar-width:none] overflow-y-scroll overscroll-none pointer-coarse:overscroll-contain [&::-webkit-scrollbar]:hidden"
        style={{ height, pointerEvents: open ? 'auto' : 'none' }}
      >
        {Array.from({ length: rows }, (_, index) => (
          <span key={index} className="block snap-start" style={{ height }} />
        ))}
      </span>
    </span>
  )
}

const logoSize = { width: pt(wheelRow.height), height: pt(wheelRow.height) }
const logos = {
  openai: <OpenAIMark style={logoSize} />,
  claude: <ClaudeMark style={logoSize} />,
  gemini: <GeminiMark style={logoSize} />,
  grok: <GrokMark style={logoSize} />,
} satisfies Record<LabId, ReactNode>
