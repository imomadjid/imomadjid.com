import {
  LazyMotion,
  animate,
  domAnimation,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import type { MotionStyle, MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { ClaudeMark, GeminiMark, OpenAIMark } from '#/doohickeys/better-model-picker/marks'
import {
  attach,
  fitted,
  frame,
  picker,
  pickerMiddle,
  popover,
  prompt,
  send,
  wheelRow,
  wheels,
} from '#/doohickeys/better-model-picker/scene'
import { cardOnWall, type HeroPlace } from '#/doohickeys/list'
import { glassSurface } from '#/lib/glass'
import { spring, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'

// One point of the drawing (src/doohickeys/better-model-picker/scene.ts): the composer's right side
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

/**
 * The Better Model Picker doohickey's hero: the model picker, the one real control, beside the send
 * button of an AI chat composer drawn in faint outline, as the Pseudo Glass hero draws its phone.
 * The picker stands in the middle of the box and the composer runs off to the left, fading out. The
 * card and the open card both show it, and it flies between them as a shared element; in the card
 * it is only a picture, the card being the link, and in the open card it opens (`Picker`).
 */
export function ModelPickerScene({ place: shownIn }: { place: HeroPlace }) {
  const inCard = shownIn !== 'view'
  // How far open the picker is (0 to 1), which the wall behind it follows too.
  const grown = useMotionValue(0)
  // The card and the cover crop the composer; the view leaves that to the flight's clip-path,
  // which follows the card as it grows (see ComposerScene).
  return (
    <LazyMotion features={domAnimation}>
      <div
        className={`[container-type:size] absolute inset-0 rounded-[inherit] ${inCard ? 'overflow-hidden' : ''}`}
      >
        {/* The open card's clip makes it the backdrop root of the popover's frost, which so sees only
          what's inside the card: the card's 4% fill is the flying frame behind it, so the frost
          had the outlines on next to nothing, blurred them to next to nothing, and left them
          sharp through the glass. This is the card's own colour made opaque, so the frost has the
          wall to blur them into, as the Photos figure's glass has the photo. It comes in as the
          picker opens, matching the landed card exactly, since mid-flight the card is still
          translucent over the page. */}
        {inCard ? null : (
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
          style={frameStyle}
        >
          <Outlines described={!inCard} />
          <Picker interactive={!inCard} grown={grown} />
        </div>
      </div>
    </LazyMotion>
  )
}

// The box's left edge, along the frame: the composer fades in from there over the first third of
// the box, so it runs off the left without a hard cut. Only the outlines fade, never the picker.
const boxLeft = `calc(${pt(pickerMiddle.x)} - 50cqw)`
const fade: CSSProperties = {
  maskImage: `linear-gradient(to right, transparent calc(${boxLeft} + 4cqw), black calc(${boxLeft} + 34cqw))`,
}

/** The composer, its controls and its message, in thin lines and faint grey text. */
function Outlines({ described }: { described: boolean }) {
  const plusMiddle = { x: attach.left + attach.width / 2, y: attach.top + attach.height / 2 }
  const sendMiddle = { x: send.left + send.width / 2, y: send.top + send.height / 2 }
  return (
    <svg
      {...(described
        ? { role: 'img', 'aria-label': 'An AI chat composer, drawn in outline.' }
        : { 'aria-hidden': true })}
      viewBox={`0 0 ${frame.width} ${frame.height}`}
      className="absolute inset-0 size-full overflow-visible text-neutral-300 dark:text-neutral-700"
      style={fade}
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
const slideBy = popover.middle.y - popover.height / 2 - (pillBottom - popover.height)

/** The picker's box at `grown` of the way open (0 to 1) and `slid` of the slide, in points. */
function useBox(grown: MotionValue<number>, slid: MotionValue<number>) {
  const width = useTransform(grown, (g) => mix(picker.width, popover.width, g))
  const height = useTransform(grown, (g) => mix(picker.height, popover.height, g))
  return {
    width: useTransform(width, pt),
    height: useTransform(height, pt),
    left: useTransform(width, (w) => pt(pickerMiddle.x - w / 2)),
    top: useTransform([height, slid], ([h, s]: number[]) => pt(pillBottom - h + s * slideBy)),
    borderRadius: useTransform(grown, (g) => pt(mix(picker.height / 2, popover.radius, g))),
  }
}

/**
 * The model picker. Closed, a pill of the lab's logo, the model and its thinking level; open, a
 * popover in static glass over the composer with the same three at twice the size, each a shared element of the one
 * box (laid out at the open size and scaled down by half closed, so they're sharp once open). In the
 * open card a mouse over it opens it and leaving closes it; a tap (no hover) or a key toggles it, and
 * a tap outside or Escape closes it; elsewhere it stays closed. It makes no sound.
 * Open, each part (logo, tier, version, effort) is a `Wheel` that shows its neighbours on hover.
 */
function Picker({ interactive, grown }: { interactive: boolean; grown: MotionValue<number> }) {
  const [open, setOpen] = useState(false)
  const reduceMotion = useReducedMotion() ?? false
  const slid = useMotionValue(0)
  const box = useBox(grown, slid)
  const contentScale = useTransform(grown, (g) => mix(1 / popover.scale, 1, g))
  const pillFill = useTransform(grown, (g) => 1 - g)
  // SAFETY: motion sets a CSS variable given a motion value; its types only list CSS properties.
  const glassStyle = { '--open': grown } as MotionStyle
  const ref = useRef<HTMLButtonElement>(null)
  const hovered = useRef(false)

  useEffect(() => {
    if (!interactive) return
    const to = open ? 1 : 0
    // With reduced motion it jumps (DESIGN.md: nothing slides or scales).
    if (reduceMotion) {
      grown.jump(to)
      slid.jump(to)
      return
    }
    const moves = [
      animate(grown, to, grow),
      animate(slid, to, open ? { ...slide, delay: slideDelay } : slide),
    ]
    return () => {
      for (const move of moves) move.stop()
    }
  }, [open, interactive, reduceMotion, grown, slid])

  // Open, a tap outside closes it, and so does Escape, before the open doohickey sees the key
  // (its listener skips a key already handled).
  useEffect(() => {
    if (!open) return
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
  }, [open])

  const content = (
    <>
      <m.span
        aria-hidden
        className="absolute inset-0 rounded-[inherit] bg-black/5 dark:bg-white/8"
        style={{ opacity: pillFill }}
      />
      <m.span aria-hidden className={popoverGlass} style={glassStyle} />
      <m.span
        className="relative flex shrink-0 items-center"
        style={{ gap: pt(12), fontSize: pt(28), scale: contentScale }}
      >
        <Wheel
          {...wheels.lab}
          turnable={open}
          gap={wheelRow.logoGap}
          render={(lab) => logos[lab]}
        />
        <span className="flex font-medium" style={{ gap: '0.25em' }}>
          <Wheel {...wheels.tier} turnable={open} />
          <Wheel {...wheels.version} turnable={open} />
        </span>
        <Wheel
          {...wheels.effort}
          turnable={open}
          className="text-neutral-500 dark:text-neutral-400"
        />
      </m.span>
    </>
  )
  const className =
    'absolute flex items-center justify-center text-neutral-900 dark:text-neutral-100'
  if (!interactive)
    return (
      <m.span className={className} style={box}>
        {content}
      </m.span>
    )
  return (
    <m.button
      ref={ref}
      type="button"
      aria-expanded={open}
      aria-label="Model: Opus 5.5, thinking High"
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
      {content}
    </m.button>
  )
}

// The open popover's glass, the site's static glass (src/lib/glass.ts), as the Pseudo Glass hero's
// controls are. It comes in as the picker grows by fading its own layers (the dark knee at its
// share, and the frost with its fill and rims), not the element: an element below full opacity is
// a backdrop root, so the frost inside it would see nothing behind and come out clear until the
// fade ended, then pop.
const popoverGlass = tw(
  `absolute inset-0 rounded-[inherit] ${glassSurface.loading} before:opacity-[calc(var(--glass-knee-share,0)*var(--open))]! after:opacity-(--open)`,
)

const logoSize = { width: pt(wheelRow.height), height: pt(wheelRow.height) }
const logos = {
  openai: <OpenAIMark style={logoSize} />,
  claude: <ClaudeMark style={logoSize} />,
  gemini: <GeminiMark style={logoSize} />,
} satisfies Record<(typeof wheels.lab.items)[number], ReactNode>

/**
 * One part of the open picker, a column that turns like a wheel: it shows its one row, and while
 * the picker is open, hovering it brings in the rows above and below it (`items`, top to bottom),
 * fading out each way to nothing at the popover's edges, so only the nearest peeks in, and fading out on the right where a row
 * is wider than the wheel. They fade in and out over 200 ms on an
 * ease-out, a state swap rather than a move. They're only a picture so far: nothing picks them.
 */
function Wheel<Item extends string>({
  items,
  shown,
  turnable,
  render = (item) => item,
  gap = wheelRow.gap,
  className = '',
}: {
  items: readonly Item[]
  shown: number
  turnable: boolean
  render?: (item: Item) => ReactNode
  gap?: number
  className?: string
}) {
  const row = (item: Item) => (
    <span
      className="flex items-center leading-none whitespace-nowrap"
      style={{ height: pt(wheelRow.height) }}
    >
      {render(item)}
    </span>
  )
  // The shown row's middle, down the column of every row.
  const middle = shown * (wheelRow.height + gap) + wheelRow.height / 2
  const edge = (distance: number, sign: number) => pt(middle + sign * distance)
  const taper = `linear-gradient(to bottom, transparent ${edge(wheelRow.clear, -1)}, black ${edge(wheelRow.solid, -1)}, black ${edge(wheelRow.solid, 1)}, transparent ${edge(wheelRow.clear, 1)})`
  // A row wider than the wheel is cut at the wheel's right edge, the shown row's, and fades out
  // over the 0.75 em before it; a row that fits keeps all of itself. Which rows overflow is
  // measured, after the font has loaded and whenever the wheel's size changes.
  const rows = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const box = rows.current
    if (!box) return
    const mark = () => {
      for (const slot of box.children)
        slot.toggleAttribute('data-overflows', slot.scrollWidth > slot.clientWidth + 1)
    }
    mark()
    void document.fonts.ready.then(mark)
    const observer = new ResizeObserver(mark)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  return (
    <span className={`group/wheel relative flex ${className}`}>
      {row(items[shown])}
      <span
        ref={rows}
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 flex flex-col opacity-0 transition-opacity duration-200 ease-out ${turnable ? 'group-hover/wheel:opacity-100' : ''}`}
        style={{
          top: pt(-shown * (wheelRow.height + gap)),
          gap: pt(gap),
          maskImage: taper,
        }}
      >
        {items.map((item, index) => (
          // The shown row stays in place above it, so its slot here is left empty.
          <span
            key={item}
            className={`overflow-hidden data-overflows:[mask-image:linear-gradient(to_right,black_calc(100%-0.75em),transparent)] ${index === shown ? 'invisible' : ''}`}
          >
            {row(item)}
          </span>
        ))}
      </span>
    </span>
  )
}
