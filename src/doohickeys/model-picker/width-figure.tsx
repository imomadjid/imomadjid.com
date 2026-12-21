import { IconRefresh } from '@tabler/icons-react'
import type { RefObject } from 'react'
import { useId, useLayoutEffect, useRef, useState } from 'react'

import {
  Figure,
  Pill,
  Segmented,
  guide,
  useFigureClock,
  useReducedMotionLive,
} from '#/doohickeys/figures/kit'
import { at } from '#/doohickeys/figures/spring-math'
import { spring } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { drumLight, drumReach, drumScale, drumY, horizon } from './drum'
import { ClaudeMark } from './marks'
import { widthAt } from './picker-wheels'
import { popover, popoverContent, wheelRow } from './scene'

// The essay's figure of the popover's width (src/doohickeys/writing.tsx): Haiku's version wheel
// turned from 5.5 down to 4.5 under the pointer, and the effort wheel going, since Haiku 4.5 has no
// effort setting (`models.ts`), twice over: the popover keeping its middle, and keeping the point
// under the pointer, as `PickerWheels.keep` has it. At the open picker's own sizes (`scene.ts`),
// the turn and the effort wheel's going both on the picker's own spring (0.35 s, no bounce,
// `follow` in picker-wheels.ts), the effort's a moment after, once the version clicks on.

const speeds = [
  { value: '1', label: '1×' },
  { value: '0.5', label: '0.5×' },
  { value: '0.25', label: '0.25×' },
] as const
type Speed = (typeof speeds)[number]['value']

const turn = spring(0.35)
const versionStart = 0.2
const effortStart = 0.3
const duration = 1.1
/** How far apart the hatching's lines are in the outline of where the popover stood. */
const hatchGap = 6
/** How long the outline of where the popover stood takes to fade in, once it starts to narrow. */
const outlineFade = 0.25

/** The words it measures, top to bottom on their wheels. */
const tier = 'Haiku'
const versions = ['5.5', '4.5'] as const
const effort = 'Medium'

const { gap, nameGap, fontSize } = popoverContent
const padding = (popover.height - popoverContent.height) / 2
const logo = wheelRow.height
const pitch = wheelRow.height + wheelRow.gap
const between = nameGap * fontSize
/** From the popover's left edge to the version wheel's, with the tier `tierWidth` wide. */
const toVersion = (tierWidth: number) => padding + logo + gap + tierWidth + between

type Widths = { tier: number; versions: number[]; effort: number }

/** Rough widths for the first paint, in Allo at 28 px, before the font is measured. */
const roughly: Widths = { tier: 72, versions: [42, 42], effort: 102 }

/** The words' widths in the stage's own font, measured once it has loaded. */
function useWidths(ref: RefObject<HTMLElement | null>) {
  const [widths, setWidths] = useState(roughly)
  useLayoutEffect(() => {
    let live = true
    const measure = () => {
      const element = ref.current
      const context = document.createElement('canvas').getContext('2d')
      if (!element || !context || !live) return
      const family = getComputedStyle(element).fontFamily
      const width = (word: string, weight: number) => {
        context.font = `${weight} ${fontSize}px ${family}`
        return context.measureText(word).width
      }
      setWidths({
        tier: width(tier, 500),
        versions: versions.map((word) => width(word, 500)),
        effort: width(effort, 400),
      })
    }
    measure()
    void document.fonts.ready.then(measure)
    return () => {
      live = false
    }
  }, [ref])
  return widths
}

/** The drawing's own size; the stage scales it down to fit a narrower column. */
const [paneWidth, paneHeight] = [440, 200]
const middle = paneWidth / 2
/** The popover sits low enough that its tag, top left, stays clear of it and of its outline. */
const rowMiddle = paneHeight / 2 + 12

/** The drum's radius: its silhouette at the popover's top and bottom edges, as in `drum.ts`. */
const drumRadius = popover.height / 2 / drumReach
/** Where on the drum a point `offset` px along its surface from the middle shows, from the middle. */
const seenAt = (offset: number) =>
  drumY(Math.min(Math.max(offset / drumRadius, -horizon), horizon)) * drumRadius

/**
 * A wheel's rows on the picker's drum (`drum.ts`), turned to `position`: as the hovered wheel
 * shows them, out to the popover's top and bottom edges, which clip them, squashed toward the rim,
 * smaller as they roll away, and dimming with the drum's light. Rows wider than the wheel are cut
 * at its sides. `middle` is the popover's middle from the wheel's left edge, which the rows shrink
 * toward, as all the drum's rows do.
 */
function Wheel({
  words,
  position,
  width,
  middle,
}: {
  words: readonly string[]
  position: number
  width: number
  middle: number
}) {
  return (
    <span
      className="relative block shrink-0 overflow-x-clip"
      style={{ width, height: popover.height }}
    >
      {words.map((word, row) => {
        const offset = (row - position) * pitch
        const angle = offset / drumRadius
        const top = seenAt(offset - wheelRow.height / 2)
        const bottom = seenAt(offset + wheelRow.height / 2)
        if (bottom - top < 0.5) return null
        return (
          <span
            key={word}
            className="absolute left-0 flex items-center whitespace-nowrap"
            style={{
              top: popover.height / 2 - wheelRow.height / 2,
              height: wheelRow.height,
              transformOrigin: `${middle}px 50%`,
              translate: `0 ${(top + bottom) / 2}px`,
              scale: `${drumScale(angle)} ${(bottom - top) / wheelRow.height}`,
              opacity: drumLight(angle),
            }}
          >
            {word}
          </span>
        )
      })}
    </span>
  )
}

/** A macOS-style arrow pointer, its tip at its top left. */
function Pointer({ x, y }: { x: number; y: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 22"
      width={16}
      height={22}
      className="absolute drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]"
      style={{ left: x - 1.5, top: y - 1 }}
    >
      <path
        d="M1.5 1v16.5l4.2-4 2.7 6.3 2.6-1.1-2.7-6.2h5.7z"
        className="fill-neutral-950 stroke-white"
        strokeWidth={1.25}
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** How far, in px, the pointer slips off the version wheel before its lines are fully red. */
const slip = 8
/** The lines stand this far out from the wheel's word, so they don't touch its ink. */
const clear = 4

/** Each half's name, plain, in its top left corner. */
const tagClass = tw(
  'pointer-events-none absolute top-3 left-4 text-xs font-medium text-neutral-500 dark:text-neutral-400',
)

/** One half of the A/B: the popover at `t`, keeping its middle or the point under the pointer. */
function Pane({ keep, t, widths }: { keep: 'middle' | 'pointer'; t: number; widths: Widths }) {
  const versionAt = at(turn, t - versionStart).value
  const gone = at(turn, t - effortStart).value
  const versionWidth = widthAt(widths.versions, versionAt)
  const effortGap = gap * (1 - gone)
  const effortWidth = widths.effort * (1 - gone)
  const width = toVersion(widths.tier) + versionWidth + effortGap + effortWidth + padding
  const startWidth = toVersion(widths.tier) + widths.versions[0] + gap + widths.effort + padding
  const startLeft = middle - startWidth / 2
  // The pointer rests on the middle of the version wheel as it starts.
  const pointerX = startLeft + toVersion(widths.tier) + widths.versions[0] / 2
  const left =
    keep === 'middle' ? middle - width / 2 : pointerX - toVersion(widths.tier) - versionWidth / 2
  const top = rowMiddle - popover.height / 2
  // The version wheel's sides, which its lines follow. Once the pointer is off the wheel, on the
  // tier beside it, the lines turn red: a scroll there would now turn the wrong wheel.
  const wheelLeft = left + toVersion(widths.tier)
  const wheelRight = wheelLeft + versionWidth
  const off = Math.max(wheelLeft - pointerX, pointerX - wheelRight, 0)
  const miss = Math.round(Math.min(1, off / slip) * 100)
  const fade = useId()
  const hatch = useId()
  return (
    <div className="relative" style={{ width: paneWidth, height: paneHeight }}>
      {/* Where the popover stood before the turn, under it: a muted grey outline filled with
          diagonal hatching, left behind as the popover starts to narrow, fading in as the effort
          goes. */}
      {t > effortStart && (
        <svg
          aria-hidden="true"
          className="absolute overflow-visible text-neutral-300 dark:text-neutral-600"
          style={{
            left: startLeft,
            top,
            opacity: Math.min(1, (t - effortStart) / outlineFade),
          }}
          width={startWidth}
          height={popover.height}
        >
          <defs>
            <pattern
              id={hatch}
              width={hatchGap}
              height={hatchGap}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1={0} y1={0} x2={0} y2={hatchGap} stroke="currentColor" strokeWidth={1.75} />
            </pattern>
          </defs>
          <rect
            x={0.5}
            y={0.5}
            width={startWidth - 1}
            height={popover.height - 1}
            rx={(popover.height - 1) / 2}
            fill={`url(#${hatch})`}
            stroke="currentColor"
            strokeWidth={1}
          />
        </svg>
      )}
      <span
        className="absolute flex items-center overflow-hidden rounded-full bg-white text-neutral-900 shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_6px_20px_rgb(0_0_0/0.08)] dark:bg-neutral-700 dark:text-neutral-100 dark:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_6px_20px_rgb(0_0_0/0.4)]"
        style={{
          left,
          top,
          width,
          height: popover.height,
          paddingInline: padding,
          gap,
          fontSize,
          lineHeight: 1,
        }}
      >
        <ClaudeMark style={{ width: logo, height: logo }} />
        <span className="flex items-center font-medium" style={{ gap: between }}>
          <span>{tier}</span>
          <Wheel
            words={versions}
            position={versionAt}
            width={versionWidth}
            middle={width / 2 - toVersion(widths.tier)}
          />
        </span>
        {/* The effort wheel, going: narrowing to nothing, its gap with it, faded out first. */}
        <span
          className="block shrink-0 overflow-hidden whitespace-nowrap text-neutral-500 dark:text-neutral-400"
          style={{
            width: effortWidth,
            marginLeft: effortGap - gap,
            opacity: Math.max(0, 1 - gone * 2.5),
          }}
        >
          {effort}
        </span>
      </span>
      {/* The version wheel's sides, the pane's full height and fading out at its top and bottom:
          blue while the pointer is on the wheel, red once the wheel has moved out from under it. */}
      <svg
        aria-hidden="true"
        className={cn(
          'absolute overflow-visible [--miss:var(--color-red-500)] dark:[--miss:var(--color-red-400)]',
          guide,
        )}
        style={{ left: 0, top: 0 }}
        width={paneWidth}
        height={paneHeight}
      >
        <defs>
          <linearGradient id={`${fade}-ramp`} x1={0} y1={0} x2={0} y2={1}>
            <stop offset={0} stopColor="white" stopOpacity={0} />
            <stop offset={0.3} stopColor="white" />
            <stop offset={0.7} stopColor="white" />
            <stop offset={1} stopColor="white" stopOpacity={0} />
          </linearGradient>
          <mask
            id={fade}
            maskUnits="userSpaceOnUse"
            x={0}
            y={0}
            width={paneWidth}
            height={paneHeight}
          >
            <rect width={paneWidth} height={paneHeight} fill={`url(#${fade}-ramp)`} />
          </mask>
        </defs>
        <g
          mask={`url(#${fade})`}
          style={{ color: `color-mix(in oklab, currentColor, var(--miss) ${miss}%)` }}
        >
          {[wheelLeft - clear, wheelRight + clear].map((x, side) => (
            <line
              key={side}
              x1={x}
              x2={x}
              y1={0}
              y2={paneHeight}
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          ))}
        </g>
      </svg>
      <Pointer x={pointerX} y={rowMiddle + 4} />
    </div>
  )
}

/** The stage's width, so the drawing scales down to fit it. */
function useScale(ref: RefObject<HTMLDivElement | null>) {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setScale(Math.min(1, entry.contentRect.width / paneWidth)),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return scale
}

/**
 * The same turn twice, one above the other: the popover keeping its middle, and keeping the point
 * under the pointer. Replay plays both together; 0.5× and 0.25× slow them down.
 */
export function WidthFigure() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [speed, setSpeed] = useState<Speed>('1')
  const clock = useFigureClock(ref, { duration, rate: Number(speed), autoplay: !reduced })
  const widths = useWidths(ref)
  const scale = useScale(ref)
  return (
    <Figure
      label="Haiku's version wheel turned from 5.5 to 4.5 under the pointer, the popover keeping its middle, then the point under the pointer"
      stageRef={ref}
      stage={
        <div
          className="grid divide-y divide-black/6 dark:divide-white/8"
          style={{ height: paneHeight * 2 * scale }}
        >
          {(['middle', 'pointer'] as const).map((keep) => (
            <div
              key={keep}
              className="relative overflow-hidden"
              style={{ height: paneHeight * scale }}
            >
              <div
                className="absolute top-0 left-1/2 origin-top"
                style={{ width: paneWidth, translate: '-50% 0', scale }}
              >
                <Pane keep={keep} t={clock.t} widths={widths} />
              </div>
              <span className={tagClass}>
                {keep === 'middle' ? 'A · From its middle' : 'B · Around the pointer'}
              </span>
            </div>
          ))}
        </div>
      }
      controls={
        <>
          <Pill onClick={clock.replay} label="Replay">
            <IconRefresh aria-hidden="true" />
          </Pill>
          <Segmented legend="Speed" options={speeds} value={speed} onChange={setSpeed} />
        </>
      }
    />
  )
}
