import { IconRefresh } from '@tabler/icons-react'
import { useRef, useState } from 'react'

import {
  Figure,
  Pill,
  Segmented,
  guide,
  ink,
  useFigureClock,
  useReducedMotionLive,
} from '#/doohickeys/figures/kit'
import { at } from '#/doohickeys/figures/spring-math'
import { spring } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// Decimals, not the font's ½ and ¼: its fraction glyphs set their numerals at half size, about
// 6 px tall in a 12 px control, too small to read on a phone and smaller than the 1 beside them.
const speeds = [
  { value: '1', label: '1×' },
  { value: '0.5', label: '0.5×' },
  { value: '0.25', label: '0.25×' },
] as const

type Speed = (typeof speeds)[number]['value']

const tagClass =
  'absolute top-3 left-3 rounded-full bg-black/6 backdrop-blur-[10px] px-2.5 py-0.5 text-xs font-medium text-neutral-600 dark:bg-white/8 dark:text-neutral-300'

const popOpen = spring(0.35)
/** The trigger springs back from its press as the panel opens: a quicker spring of its own. */
const pressBack = spring(0.2)
const popSpan = 0.6

/** The panel `time` seconds into its open: grown from half size, faded in over its first 120 ms
 *  on an ease-out. */
function panelAt(time: number) {
  const p = at(popOpen, time).value
  const fade = Math.min(1, time / 0.12)
  return { scale: 0.5 + 0.5 * p, opacity: 1 - (1 - fade) ** 2 }
}

/** The panel's box: centred over its trigger, 8 px above it. */
const panelBox = tw(
  'absolute bottom-15 left-1/2 h-24 w-[min(10rem,calc(100%-2rem))] -translate-x-1/2',
)

/** How big the panel starts, and its corners in the still's units. */
const start = panelAt(0).scale
// Each corner pulled in to where the rounded corner's arc crosses the diagonal, so a line to it
// stops at the panel's edge.
const [inX, inY] = [(3.5 / 156) * 100, (3.5 / 96) * 100]
const topCorners = [
  [inX, inY],
  [100 - inX, inY],
] as const
const allCorners = [...topCorners, [inX, 100 - inY], [100 - inX, 100 - inY]] as const

/** One half of the A/B: a panel opening out of a trigger, scaled from `origin`. */
function OriginPane({
  name,
  origin,
  originTop,
  originY,
  halo,
  t,
  still,
}: {
  name: string
  origin: string
  originTop: string
  originY: number
  /** The dot's 2 px halo, in the colour of what it sits on, so it reads as a gap, not a ring. */
  halo: string
  t: number
  still: boolean
}) {
  const now = panelAt(t)
  const press = 0.94 + 0.06 * at(pressBack, t).value
  return (
    <div className="relative h-52 overflow-hidden">
      <span className={tagClass}>{name}</span>
      <span
        className={cn(
          panelBox,
          'rounded-xl bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_6px_20px_rgb(0_0_0/0.1)] dark:bg-neutral-700 dark:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_6px_20px_rgb(0_0_0/0.4)]',
        )}
        style={{ transformOrigin: origin, scale: now.scale, opacity: now.opacity }}
      >
        {/* Faded under the still's guide marks, so the outline and the dot read first. */}
        <span className={cn('absolute inset-x-3.5 top-3.5 grid gap-2', still && 'opacity-40')}>
          <span className="h-2 w-3/4 rounded-full bg-neutral-200 dark:bg-neutral-600" />
          <span className="h-2 w-1/2 rounded-full bg-neutral-200 dark:bg-neutral-600" />
          <span className="h-2 w-2/3 rounded-full bg-neutral-200 dark:bg-neutral-600" />
        </span>
      </span>
      {/* The still, drawn over the open panel in its own units (100 a side): where it started,
          dashed, and lines from the point it grows from through that outline's corners to the
          panel's (only its top ones from the trigger, whose bottom ones would run along its edge), so the origin reads without playing it. */}
      {still && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={cn(panelBox, 'overflow-visible', guide)}
        >
          <g fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke">
            {(originY > 100 ? topCorners : allCorners).map(([cx, cy]) => (
              <line
                key={`${cx}${cy}`}
                x1={50}
                y1={originY}
                x2={cx}
                y2={cy}
                strokeDasharray="2 3"
                vectorEffect="non-scaling-stroke"
                opacity={0.45}
              />
            ))}
            <rect
              x={50 - 50 * start}
              y={originY + (0 - originY) * start}
              width={100 * start}
              height={100 * start}
              rx={(12 / 156) * 100 * start}
              ry={(12 / 96) * 100 * start}
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
      )}
      <span
        className={cn(
          'absolute bottom-5 left-1/2 grid h-8 w-20 -translate-x-1/2 place-items-center rounded-full',
          ink,
        )}
        style={{ scale: press }}
      >
        <span className="h-1.5 w-8 rounded-full bg-white/45 dark:bg-black/35" />
      </span>
      {/* The hidden layer that matters here: the point the panel grows from. */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute left-1/2 size-2 -translate-1/2 rounded-full bg-current',
          halo,
          guide,
        )}
        style={{ top: originTop }}
      />
    </div>
  )
}

/** The two origins, each as the panel's transform-origin and as a CSS top in the pane for its
 *  dot, and in the still's units (the panel 100 tall): the panel's centre (6.75 rem up: its 3.75 rem offset and half its 6 rem height), and the
 *  trigger's top edge, 8 px under the panel. */
const centre = {
  origin: 'center',
  originTop: 'calc(100% - 6.75rem)',
  originY: 50,
  // On the panel, so its fill.
  halo: tw('shadow-[0_0_0_2px_white] dark:shadow-[0_0_0_2px_var(--color-neutral-700)]'),
}
const trigger = {
  origin: '50% calc(100% + 0.5rem)',
  originTop: 'calc(100% - 3.25rem)',
  originY: 100 + (8 / 96) * 100,
  halo: tw('shadow-[0_0_0_2px_var(--surface-1)]'),
}

/**
 * The same open twice, side by side: from the panel's centre and from its trigger, after Emil
 * Kowalski's origin-aware animations. Replay plays both together; 0.5× and 0.25× slow them down.
 */
export function ABSlowMo() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [speed, setSpeed] = useState<Speed>('1')
  const clock = useFigureClock(ref, { duration: popSpan, rate: Number(speed), autoplay: !reduced })
  const still = !clock.playing && clock.t >= popSpan
  return (
    <Figure
      label="The same panel opening from its centre and from its trigger"
      stageRef={ref}
      stage={
        <div className="grid grid-cols-2 divide-x divide-black/6 dark:divide-white/8">
          <OriginPane name="A · Centre" {...centre} t={clock.t} still={still} />
          <OriginPane name="B · Trigger" {...trigger} t={clock.t} still={still} />
        </div>
      }
      controls={
        <>
          <Pill onClick={clock.replay} label="Replay">
            <IconRefresh size={16} stroke={2} aria-hidden="true" />
            Replay
          </Pill>
          <Segmented legend="Speed" options={speeds} value={speed} onChange={setSpeed} />
        </>
      }
    />
  )
}
