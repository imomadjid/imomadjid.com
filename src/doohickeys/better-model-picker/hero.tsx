import { play } from 'cuelume'
import {
  LazyMotion,
  animate,
  domAnimation,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import {
  attach,
  fitted,
  frame,
  picker,
  pickerMiddle,
  popover,
  prompt,
  send,
} from '#/doohickeys/better-model-picker/scene'
import type { HeroPlace } from '#/doohickeys/list'
import { normalizeSurfaceLevel, SURFACE_BG, SURFACE_SHADOW } from '#/lib/surface-classes'
import { useSurface } from '#/lib/surface-context'
import { spring, toMotion } from '#/lib/transition'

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
 * Claude's mark, Anthropic's spark, in its terracotta (#D97757), from Simple Icons (CC0; the mark
 * itself is Anthropic's).
 */
const claudeMark =
  'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z'

/**
 * The Better Model Picker doohickey's hero: the model picker, the one real control, beside the send
 * button of an AI chat composer drawn in faint outline, as the Pseudo Glass hero draws its phone.
 * The picker stands in the middle of the box and the composer runs off to the left, fading out. The
 * card and the open card both show it, and it flies between them as a shared element; in the card
 * it is only a picture, the card being the link, and in the open card it opens (`Picker`).
 */
export function ModelPickerScene({ place: shownIn }: { place: HeroPlace }) {
  const inCard = shownIn !== 'view'
  return (
    // The card and the cover crop the composer; the view leaves that to the flight's clip-path,
    // which follows the card as it grows (see ComposerScene).
    <div
      className={`[container-type:size] absolute inset-0 rounded-[inherit] ${inCard ? 'overflow-hidden' : ''}`}
    >
      <div
        data-doohickey-shared="model-picker"
        aria-hidden={inCard || undefined}
        className="absolute"
        style={frameStyle}
      >
        <Outlines described={!inCard} />
        <Picker interactive={!inCard} />
      </div>
    </div>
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

// How the picker opens, in two moves that overlap and land together. It grows on SwiftUI's
// `.smooth` (0.5 s, no bounce) from its own bottom edge, wider either side and taller upward; a
// quarter of the way through it starts sliding down until its middle is the closed pill's middle,
// on a spring three quarters as long, so the two end at once. Closing runs it back: the slide home
// over the first three quarters, the shrink over all of it. The overlap and its timing are our own
// choice, not Apple's.
const response = 0.5
const slideDelay = response / 4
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
 * popover over the composer with the same three at twice the size, each a shared element of the one
 * box (laid out at the open size and scaled down by half closed, so they're sharp once open). In the
 * open card a click toggles it, and a click outside or Escape closes it; elsewhere it stays closed.
 */
function Picker({ interactive }: { interactive: boolean }) {
  const [open, setOpen] = useState(false)
  const reduceMotion = useReducedMotion() ?? false
  const grown = useMotionValue(0)
  const slid = useMotionValue(0)
  const box = useBox(grown, slid)
  const contentScale = useTransform(grown, (g) => mix(1 / popover.scale, 1, g))
  const pillFill = useTransform(grown, (g) => 1 - g)
  const surface = normalizeSurfaceLevel(useSurface() + 2)
  const ref = useRef<HTMLButtonElement>(null)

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

  // Open, a click outside closes it, and so does Escape, before the open doohickey sees the key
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
      play('close')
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
      <m.span
        aria-hidden
        className={`absolute inset-0 rounded-[inherit] ${SURFACE_BG[surface]} ${SURFACE_SHADOW[surface]}`}
        style={{ opacity: grown }}
      />
      <m.span
        className="relative flex shrink-0 items-center"
        style={{ gap: pt(12), fontSize: pt(28), scale: contentScale }}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="shrink-0 fill-[#d97757]"
          style={{ width: pt(32), height: pt(32) }}
        >
          <path d={claudeMark} />
        </svg>
        <span className="leading-none font-medium whitespace-nowrap">Opus 5.5</span>
        <span className="leading-none whitespace-nowrap text-neutral-500 dark:text-neutral-400">
          High
        </span>
      </m.span>
    </>
  )
  const className =
    'absolute flex items-center justify-center text-neutral-900 dark:text-neutral-100'
  if (!interactive)
    return (
      <LazyMotion features={domAnimation}>
        <m.span className={className} style={box}>
          {content}
        </m.span>
      </LazyMotion>
    )
  return (
    <LazyMotion features={domAnimation}>
      <m.button
        ref={ref}
        type="button"
        aria-expanded={open}
        aria-label="Model: Opus 5.5, thinking High"
        data-cuelume-open={open ? undefined : ''}
        data-cuelume-close={open ? '' : undefined}
        onClick={() => setOpen((value) => !value)}
        className={`${className} cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring`}
        style={box}
      >
        {content}
      </m.button>
    </LazyMotion>
  )
}
