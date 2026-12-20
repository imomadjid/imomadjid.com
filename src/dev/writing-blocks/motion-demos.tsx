import {
  IconChevronLeft,
  IconChevronRight,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from '@tabler/icons-react'
import { LazyMotion, domAnimation, m } from 'motion/react'
import { useMemo, useRef, useState } from 'react'

import { Slider } from '#/components/ui/slider'
import { figuresClass } from '#/lib/figures'
import { springOf, springStep } from '#/lib/flight-springs'
import { type SpringConfig, spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import {
  Figure,
  Pill,
  Scrub,
  Segmented,
  guide,
  ink,
  useFigureClock,
  useReducedMotionLive,
} from './kit'

// The proposed figures of /dev/writing-blocks, each on a neutral subject (a box, a dot, a spring,
// a sketch of a wheel) so they show a block's form, not the model picker's real figures.

/** Where `config`'s spring has taken a move from 0 toward 1, `t` seconds in, and its speed. */
const at = (config: SpringConfig, t: number) => springStep(springOf(config), t)

/** How far past 1 a spring goes, and when, sampled every millisecond up to `span` seconds. */
function overshootOf(config: SpringConfig, span = 2) {
  let peak = 1
  let when = 0
  for (let t = 0; t <= span; t += 0.001) {
    const { value } = at(config, t)
    if (value > peak) [peak, when] = [value, t]
  }
  return { overshoot: peak - 1, when }
}

/** When a spring last leaves 0.1% of its target, sampled every millisecond up to `span` s. */
function settleOf(config: SpringConfig, span = 4) {
  let settled = 0
  for (let t = 0; t <= span; t += 0.001) if (Math.abs(1 - at(config, t).value) > 0.001) settled = t
  return settled
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`
const seconds = (value: number) => `${value.toFixed(2)} s`

const speeds = [
  { value: '1', label: '1x' },
  { value: '0.5', label: '½x' },
  { value: '0.25', label: '¼x' },
] as const

type Speed = (typeof speeds)[number]['value']

const tagClass =
  'absolute top-3 left-3 rounded-full bg-black/6 px-2.5 py-0.5 text-xs font-medium text-neutral-600 dark:bg-white/8 dark:text-neutral-300'

/* ------------------------------------------------------------------------------------------ */
/* A/B with slow-mo                                                                            */
/* ------------------------------------------------------------------------------------------ */

const popOpen = spring(0.35)
const popSpan = 0.6

/** One half of the A/B: a panel opening out of a trigger, scaled from `origin`. */
function OriginPane({
  name,
  origin,
  t,
  still,
}: {
  name: string
  origin: string
  t: number
  still: boolean
}) {
  const panel = (time: number) => {
    const p = at(popOpen, time).value
    return { scale: 0.5 + 0.5 * p, opacity: Math.min(1, time / 0.12) }
  }
  const now = panel(t)
  const box = 'absolute bottom-14 left-4 h-24 w-[min(9rem,calc(100%-2rem))] rounded-xl'
  return (
    <div className="relative h-52 overflow-hidden">
      <span className={tagClass}>{name}</span>
      {/* The still: where the panel was a few moments into its open, as outlines. */}
      {still &&
        [0.03, 0.07, 0.12].map((time) => (
          <span
            key={time}
            aria-hidden="true"
            className={cn(box, 'border border-dashed border-current', guide)}
            style={{ transformOrigin: origin, scale: panel(time).scale, opacity: 0.6 }}
          />
        ))}
      <span
        className={cn(box, 'bg-white shadow-[0_4px_16px_rgb(0_0_0/0.12)] dark:bg-neutral-700')}
        style={{ transformOrigin: origin, scale: now.scale, opacity: now.opacity }}
      >
        <span className="absolute inset-x-3 top-3 grid gap-2">
          <span className="h-2 w-3/4 rounded-full bg-neutral-200 dark:bg-neutral-600" />
          <span className="h-2 w-1/2 rounded-full bg-neutral-200 dark:bg-neutral-600" />
          <span className="h-2 w-2/3 rounded-full bg-neutral-200 dark:bg-neutral-600" />
        </span>
      </span>
      <span className={cn('absolute bottom-4 left-4 h-7 w-16 rounded-full', ink)} />
    </div>
  )
}

/**
 * The same open twice, side by side: from the panel's centre and from its trigger, after Emil
 * Kowalski's origin-aware animations. Replay plays both together; ½x and ¼x slow them down.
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
          <OriginPane name="A · Centre" origin="center" t={clock.t} still={still} />
          <OriginPane
            name="B · Trigger"
            origin="2rem calc(100% + 1.625rem)"
            t={clock.t}
            still={still}
          />
        </div>
      }
      controls={
        <>
          <Pill onClick={clock.replay} label="Replay">
            <IconRefresh size={14} stroke={2} aria-hidden="true" />
            Replay
          </Pill>
          <Segmented legend="Speed" options={speeds} value={speed} onChange={setSpeed} />
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------------------------------ */
/* Debugger with a playhead                                                                    */
/* ------------------------------------------------------------------------------------------ */

const moveSpring = swiftui.snappy
const moveSpan = 1.2

/** A zigzag from `x0` to `x1` at height `y`: a spring's coil, as many turns whatever its length. */
function coil(x0: number, x1: number, y: number) {
  const turns = 10
  const points = [`${x0},${y}`]
  for (let i = 1; i < turns; i++)
    points.push(`${x0 + ((x1 - x0) * i) / turns},${y + (i % 2 ? -7 : 7)}`)
  points.push(`${x1},${y}`)
  return points.join(' ')
}

/**
 * A box moving and growing on a spring, with a playhead to scrub it and Play, and a Layers switch
 * that draws what's hidden: where it starts and lands, the spring pulling it, and its speed.
 * After Raphael Salaja's glass menu and genie debuggers.
 */
export function Debugger() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [layers, setLayers] = useState(true)
  const clock = useFigureClock(ref, { duration: moveSpan, autoplay: !reduced })
  const { value: p, velocity } = at(moveSpring, clock.t)
  const [from, to, y] = [70, 370, 96]
  const size = 56 * (0.6 + 0.4 * p)
  const x = from + (to - from) * p
  return (
    <Figure
      label="A box moving on a spring, with its hidden layers drawn"
      stageRef={ref}
      stage={
        <>
          <svg viewBox="0 0 480 176" className="block w-full" aria-hidden="true">
            {layers && (
              <g className={guide} fill="none" stroke="currentColor" strokeWidth={1.25}>
                <rect
                  x={from - 17}
                  y={y - 17}
                  width={34}
                  height={34}
                  rx={8}
                  strokeDasharray="4 4"
                  opacity={0.7}
                />
                <rect
                  x={to - 28}
                  y={y - 28}
                  width={56}
                  height={56}
                  rx={12}
                  strokeDasharray="4 4"
                  opacity={0.7}
                />
                <line x1={to} x2={to} y1={36} y2={156} strokeDasharray="2 4" />
                {Math.abs(to - x) > 6 && (
                  <polyline points={coil(x, to, y)} strokeLinejoin="round" />
                )}
                {Math.abs(velocity) > 0.02 && (
                  <g>
                    <line
                      x1={x}
                      x2={x + velocity * 28}
                      y1={y - size / 2 - 12}
                      y2={y - size / 2 - 12}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={x + velocity * 28}
                      cy={y - size / 2 - 12}
                      r={2.5}
                      fill="currentColor"
                    />
                  </g>
                )}
                <text x={to + 8} y={44} fill="currentColor" stroke="none" fontSize={13}>
                  target
                </text>
              </g>
            )}
            <rect
              x={x - size / 2}
              y={y - size / 2}
              width={size}
              height={size}
              rx={size * 0.22}
              className="fill-neutral-900 dark:fill-neutral-100"
            />
          </svg>
          <p className={cn('px-4 pb-3 text-xs text-neutral-500', figuresClass)}>
            {`t ${clock.t.toFixed(2)} s · x ${p.toFixed(3)} · speed ${velocity.toFixed(2)}/s`}
          </p>
        </>
      }
      controls={
        <>
          <Pill
            onClick={clock.playing ? clock.pause : clock.play}
            label={clock.playing ? 'Pause' : 'Play'}
          >
            {clock.playing ? (
              <IconPlayerPause size={14} stroke={2} aria-hidden="true" />
            ) : (
              <IconPlayerPlay size={14} stroke={2} aria-hidden="true" />
            )}
          </Pill>
          <Scrub label="Time" value={clock.t} max={moveSpan} onChange={clock.seek} />
          <Pill onClick={() => setLayers(!layers)} pressed={layers}>
            Layers
          </Pill>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------------------------------ */
/* Exploded anatomy                                                                            */
/* ------------------------------------------------------------------------------------------ */

const anatomy = [
  { name: 'Content', note: 'dot and two bars, 12 in' },
  { name: 'Rim', note: '1 px hairline, outside' },
  { name: 'Fill', note: '144 × 40, radius 20' },
  { name: 'Shadow', note: '0 4 16, 12% black' },
] as const

/** One layer of the placeholder pill, drawn alone. */
function Layer({ name }: { name: (typeof anatomy)[number]['name'] }) {
  const pill = 'absolute inset-0 rounded-full'
  if (name === 'Shadow')
    return (
      <span
        className={cn(
          pill,
          'shadow-[0_4px_16px_rgb(0_0_0/0.12)] dark:shadow-[0_4px_16px_rgb(0_0_0/0.5)]',
        )}
      />
    )
  if (name === 'Fill') return <span className={cn(pill, 'bg-white/90 dark:bg-neutral-700/90')} />
  if (name === 'Rim')
    return <span className={cn(pill, 'ring-1 ring-black/12 dark:ring-white/20')} />
  return (
    <span className="absolute inset-0 flex items-center gap-2 px-3">
      <span className={cn('size-4 rounded-full', ink)} />
      <span className="h-2 w-14 rounded-full bg-neutral-400 dark:bg-neutral-500" />
      <span className="h-2 w-8 rounded-full bg-neutral-300 dark:bg-neutral-600" />
    </span>
  )
}

/**
 * A placeholder pill pulled apart into its layers, each labelled, with its measurements, then put
 * back. It starts apart, so the still is the diagram. After Raphael Salaja's command menu and
 * notifications.
 */
export function ExplodedAnatomy() {
  const reduced = useReducedMotionLive()
  const [apart, setApart] = useState(true)
  const gap = 64
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A pill's layers pulled apart and labelled"
        stage={
          <div className="relative h-80">
            <div className="absolute top-1/2 left-[max(1rem,calc(50%-9.5rem))] h-10 w-32 -translate-y-1/2 sm:w-36">
              {anatomy.map((layer, index) => {
                const offset = (index - (anatomy.length - 1) / 2) * gap
                return (
                  <m.div
                    key={layer.name}
                    className="absolute inset-0"
                    initial={false}
                    animate={{ y: apart ? offset : 0 }}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { ...toMotion(swiftui.smooth), delay: (apart ? index : 3 - index) * 0.03 }
                    }
                  >
                    <Layer name={layer.name} />
                    <span
                      className={cn(
                        'absolute top-1/2 left-full ml-3 flex -translate-y-1/2 items-center gap-2 text-xs leading-snug whitespace-nowrap transition-opacity duration-300 motion-reduce:duration-150',
                        apart ? 'opacity-100' : 'opacity-0',
                      )}
                    >
                      <span className={cn('h-px w-4 bg-current', guide)} />
                      <span className="flex flex-col sm:block">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {layer.name}
                        </span>{' '}
                        <span className={cn('text-neutral-500', figuresClass)}>{layer.note}</span>
                      </span>
                    </span>
                    {layer.name === 'Fill' && (
                      <span
                        className={cn(
                          'pointer-events-none absolute inset-x-0 -top-3 flex items-center transition-opacity duration-300',
                          guide,
                          apart ? 'opacity-100' : 'opacity-0',
                        )}
                      >
                        <span className="h-2 w-px bg-current" />
                        <span className="h-px flex-1 bg-current" />
                        <span className="h-2 w-px bg-current" />
                      </span>
                    )}
                  </m.div>
                )
              })}
            </div>
          </div>
        }
        controls={
          <Pill onClick={() => setApart(!apart)}>{apart ? 'Put together' : 'Take apart'}</Pill>
        }
      />
    </LazyMotion>
  )
}

/* ------------------------------------------------------------------------------------------ */
/* Curve plot beside a live demo                                                               */
/* ------------------------------------------------------------------------------------------ */

const curveSprings = [
  { value: 'smooth', label: 'Smooth', config: swiftui.smooth },
  { value: 'snappy', label: 'Snappy', config: swiftui.snappy },
  { value: 'bouncy', label: 'Bouncy', config: swiftui.bouncy },
] as const

type CurveName = (typeof curveSprings)[number]['value']

const plotSpan = 1.2
const plot = { left: 72, right: 464, top: 24, bottom: 180 }
const plotX = (t: number) => plot.left + ((plot.right - plot.left) * t) / plotSpan
// 0 at the foot, 1 a fifth of the way down, so overshoot has room.
const plotY = (value: number) => plot.bottom - (plot.bottom - plot.top) * 0.82 * value

/**
 * A spring's position over time, a dot every 50 ms, its overshoot printed on it, and beside it
 * on the same scale the thing it moves: a dot rising on a track, leaving the 50 ms dots as a
 * trail. After Raphael Salaja's spring plots and Josh Comeau's timing-function graphs.
 */
export function CurvePlot() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [name, setName] = useState<CurveName>('bouncy')
  const config = curveSprings.find((option) => option.value === name)?.config ?? swiftui.smooth
  const clock = useFigureClock(ref, { duration: plotSpan, autoplay: !reduced })

  const { path, dots, peak } = useMemo(() => {
    const steps = 240
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const t = (plotSpan * i) / steps
      return `${plotX(t).toFixed(1)},${plotY(at(config, t).value).toFixed(1)}`
    })
    const marks = Array.from({ length: Math.round(plotSpan / 0.05) + 1 }, (_, i) => {
      const t = i * 0.05
      return { t, value: at(config, t).value }
    })
    return { path: `M${points.join(' L')}`, dots: marks, peak: overshootOf(config) }
  }, [config])

  const now = at(config, clock.t).value
  const shown = clock.playing ? dots.filter((dot) => dot.t <= clock.t) : dots
  return (
    <Figure
      label="A spring's position over time beside the dot it moves"
      stageRef={ref}
      stage={
        <svg viewBox="0 0 480 204" className="block w-full" aria-hidden="true">
          {/* The live demo: a dot on a track, on the plot's own vertical scale. */}
          <line
            x1={28}
            x2={28}
            y1={plotY(0)}
            y2={plotY(1.2)}
            className="stroke-neutral-300 dark:stroke-neutral-700"
            strokeWidth={6}
            strokeLinecap="round"
          />
          {shown.map((dot) => (
            <circle
              key={dot.t}
              cx={28}
              cy={plotY(dot.value)}
              r={4}
              className={cn('fill-current', guide)}
              opacity={0.25}
            />
          ))}
          <circle
            cx={28}
            cy={plotY(now)}
            r={9}
            className="fill-neutral-900 dark:fill-neutral-100"
          />

          {/* The plot. */}
          <line
            x1={plot.left}
            x2={plot.right}
            y1={plotY(1)}
            y2={plotY(1)}
            className="stroke-neutral-300 dark:stroke-neutral-700"
            strokeDasharray="3 4"
          />
          <line
            x1={plot.left}
            x2={plot.right}
            y1={plotY(0)}
            y2={plotY(0)}
            className="stroke-neutral-300 dark:stroke-neutral-700"
          />
          <path
            d={path}
            fill="none"
            strokeWidth={1.5}
            className="stroke-neutral-400 dark:stroke-neutral-500"
          />
          {dots.map((dot) => (
            <circle
              key={dot.t}
              cx={plotX(dot.t)}
              cy={plotY(dot.value)}
              r={2.5}
              className={cn('fill-current', guide)}
            />
          ))}
          {peak.overshoot > 0.0005 && (
            <text
              x={plotX(peak.when)}
              y={plotY(1 + peak.overshoot) - 8}
              textAnchor="middle"
              fontSize={13}
              className={cn('fill-neutral-700 dark:fill-neutral-200', figuresClass)}
            >
              {`+${percent(peak.overshoot)}`}
            </text>
          )}
          {clock.t < plotSpan && (
            <g>
              <line
                x1={plotX(clock.t)}
                x2={plotX(clock.t)}
                y1={plot.top - 8}
                y2={plotY(0)}
                className="stroke-neutral-900 dark:stroke-neutral-100"
                strokeWidth={1}
              />
              <line
                x1={28}
                x2={plotX(clock.t)}
                y1={plotY(now)}
                y2={plotY(now)}
                className="stroke-neutral-400 dark:stroke-neutral-500"
                strokeDasharray="2 3"
              />
            </g>
          )}
          <text
            x={plot.left}
            y={198}
            fontSize={13}
            className={cn('fill-neutral-500', figuresClass)}
          >
            0
          </text>
          <text
            x={plot.right}
            y={198}
            fontSize={13}
            textAnchor="end"
            className={cn('fill-neutral-500', figuresClass)}
          >
            1.2 s
          </text>
        </svg>
      }
      controls={
        <>
          <Pill onClick={clock.replay} label="Replay">
            <IconRefresh size={14} stroke={2} aria-hidden="true" />
            Replay
          </Pill>
          <Segmented
            legend="Spring"
            options={curveSprings}
            value={name}
            onChange={(value) => {
              setName(value)
              if (!reduced) clock.replay()
            }}
          />
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------------------------------ */
/* One slider, one quantity                                                                     */
/* ------------------------------------------------------------------------------------------ */

/**
 * One slider for one quantity, a spring's bounce, with what it works out to read out live (its
 * damping ratio, overshoot and when it settles) and a box that moves on it as it changes. After
 * Josh Comeau's spring sandbox and Bartosz Ciechanowski's sliders.
 */
export function OneSlider() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [bounce, setBounce] = useState(0.3)
  const config = spring(0.5, bounce)
  const clock = useFigureClock(ref, { duration: 1.6 })
  const readout = useMemo(() => {
    const c = spring(0.5, bounce)
    return { overshoot: overshootOf(c).overshoot, settle: settleOf(c) }
  }, [bounce])
  const p = at(config, clock.t).value
  return (
    <Figure
      label="A spring's bounce on a slider, with what it works out to"
      stageRef={ref}
      stage={
        <div className="relative h-44">
          <span className="absolute inset-x-8 top-20 h-px bg-neutral-300 dark:bg-neutral-700" />
          <span
            className={cn('absolute top-20 left-8 h-px w-px', guide)}
            style={{ left: 'calc(2rem + (100% - 4rem) * 0.8)' }}
          >
            <span className="absolute -top-6 h-12 w-px border-l border-dashed border-current" />
          </span>
          <span
            className={cn('absolute top-20 size-10 -translate-1/2 rounded-xl', ink)}
            style={{ left: `calc(2rem + (100% - 4rem) * ${0.1 + 0.7 * p})` }}
          />
          <p
            className={cn(
              'absolute inset-x-0 bottom-4 text-center text-xs text-neutral-500',
              figuresClass,
            )}
          >
            {`bounce ${bounce.toFixed(2)}  →  damping ratio ${(1 - bounce).toFixed(2)}  ·  overshoot ${percent(readout.overshoot)}  ·  settles in ${seconds(readout.settle)}`}
          </p>
        </div>
      }
      controls={
        <div className="w-full max-w-72">
          <Slider
            label="Bounce"
            value={bounce}
            min={0}
            max={0.6}
            step={0.01}
            formatValue={(value) => value.toFixed(2)}
            onChange={(value) => {
              setBounce(Array.isArray(value) ? value[0] : value)
              if (reduced) clock.seek(1.6)
              else clock.replay()
            }}
          />
        </div>
      }
    />
  )
}

/* ------------------------------------------------------------------------------------------ */
/* Step-through                                                                                */
/* ------------------------------------------------------------------------------------------ */

/** A sketch of a detent wheel's turn onto the next row, in rows of scroll and of wheel. */
const moments = [
  { label: '1', name: 'Rest', scroll: 0, shown: 0, lean: 0, note: 'The wheel sits on its row.' },
  {
    label: '2',
    name: 'Strain',
    scroll: 0.4,
    shown: 0.18,
    lean: 4,
    note: 'The scroll runs ahead; the wheel follows less than half as far.',
  },
  {
    label: '3',
    name: 'Break away',
    scroll: 0.58,
    shown: 0.26,
    lean: 6,
    note: 'Past the midpoint, the hold lets go.',
  },
  {
    label: '4',
    name: 'Click',
    scroll: 0.62,
    shown: 1,
    lean: 6,
    note: 'The wheel snaps onto the next row, with a tick.',
  },
  {
    label: '5',
    name: 'Settle',
    scroll: 1,
    shown: 1,
    lean: 0,
    note: 'The scroll catches up and the lean springs back.',
  },
] as const

const pitch = 36
const rows = ['Row 1', 'Row 2', 'Row 3', 'Row 4', 'Row 5']

/**
 * A gesture as numbered moments you step through, on a sketch of a wheel: the scroll on the
 * left, what the wheel shows on the right, inside a popover that leans.
 */
export function StepThrough() {
  const reduced = useReducedMotionLive()
  const [step, setStep] = useState(0)
  const moment = moments[step]
  const quick = reduced ? { duration: 0 } : toMotion(spring(0.2, 0.1))
  const slow = reduced ? { duration: 0 } : toMotion(swiftui.smooth)
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A wheel's turn onto the next row in five moments"
        stage={
          <div className="relative flex h-64 items-center justify-center gap-10">
            <div className="flex flex-col items-center gap-2">
              <div className="relative h-40 w-2 rounded-full bg-neutral-300 dark:bg-neutral-700">
                {[0, 1, 2].map((row) => (
                  <span
                    key={row}
                    className="absolute left-1/2 h-px w-4 -translate-x-1/2 bg-neutral-400 dark:bg-neutral-500"
                    style={{ top: `${20 + row * pitch + pitch / 2}px` }}
                  />
                ))}
                <m.span
                  className={cn('absolute left-1/2 size-4 rounded-full', ink)}
                  style={{ top: 20 + pitch / 2, x: '-50%' }}
                  initial={false}
                  animate={{ y: moment.scroll * pitch - 8 }}
                  transition={slow}
                />
              </div>
              <span className="text-xs text-neutral-500">Scroll</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <m.div
                className="relative h-40 w-36 overflow-hidden rounded-[1.25rem] bg-white shadow-[0_4px_16px_rgb(0_0_0/0.1)] ring-1 ring-black/8 dark:bg-neutral-800 dark:ring-white/12"
                initial={false}
                animate={{ y: -moment.lean }}
                transition={slow}
              >
                <span className="absolute inset-x-2 top-1/2 h-9 -translate-y-1/2 rounded-full bg-black/5 dark:bg-white/8" />
                <m.div
                  className="absolute inset-x-0 top-1/2"
                  initial={false}
                  animate={{ y: -pitch / 2 - moment.shown * pitch }}
                  transition={quick}
                >
                  {rows.map((row, index) => (
                    <span
                      key={row}
                      className={cn(
                        'flex h-9 items-center justify-center text-sm transition-colors duration-200',
                        index === Math.round(moment.shown)
                          ? 'font-medium text-neutral-900 dark:text-neutral-100'
                          : 'text-neutral-400 dark:text-neutral-500',
                      )}
                    >
                      {row}
                    </span>
                  ))}
                </m.div>
                {step === 3 && (
                  <span
                    className={cn('absolute top-2 right-3 text-[0.6875rem] font-semibold', guide)}
                  >
                    tick
                  </span>
                )}
              </m.div>
              <span className="text-xs text-neutral-500">Wheel</span>
            </div>
            <p className="absolute inset-x-4 bottom-3 text-center text-xs text-neutral-500">
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                {moment.label}. {moment.name}
              </span>{' '}
              {moment.note}
            </p>
          </div>
        }
        controls={
          <>
            <Pill
              onClick={() => setStep(Math.max(0, step - 1))}
              label="Previous moment"
              disabled={step === 0}
            >
              <IconChevronLeft size={14} stroke={2} aria-hidden="true" />
            </Pill>
            <Segmented
              legend="Moment"
              options={moments.map((m, index) => ({ value: String(index), label: m.label }))}
              value={String(step)}
              onChange={(value) => setStep(Number(value))}
            />
            <Pill
              onClick={() => setStep(Math.min(moments.length - 1, step + 1))}
              label="Next moment"
              disabled={step === moments.length - 1}
            >
              <IconChevronRight size={14} stroke={2} aria-hidden="true" />
            </Pill>
          </>
        }
      />
    </LazyMotion>
  )
}

/* ------------------------------------------------------------------------------------------ */
/* Annotated capture                                                                           */
/* ------------------------------------------------------------------------------------------ */

const callouts = [
  { x: 240, y: 214, text: 'Notice how the pill keeps its height as it opens.' },
  { x: 330, y: 92, text: 'Notice how the panel grows out of the pill, not the middle.' },
  { x: 150, y: 128, text: 'Notice how the rows past the edge fade rather than cut.' },
] as const

/**
 * A still (or a recording) with numbered "notice how" callouts, after Rauno Freiberg's
 * interaction design essay. Pointing at a note marks its pin, and the other way round.
 */
export function AnnotatedCapture() {
  const [active, setActive] = useState<number | null>(null)
  return (
    <figure aria-label="A placeholder capture with numbered notes" className="py-6">
      <div className="relative overflow-hidden rounded-2xl bg-black/4 dark:bg-white/4">
        <svg viewBox="0 0 480 260" className="block w-full" aria-hidden="true">
          <rect
            x={24}
            y={20}
            width={432}
            height={224}
            rx={14}
            className="fill-white stroke-black/8 dark:fill-neutral-800 dark:stroke-white/10"
          />
          <rect
            x={150}
            y={60}
            width={180}
            height={124}
            rx={18}
            className="fill-neutral-100 dark:fill-neutral-700"
          />
          {[0, 1, 2, 3].map((row) => (
            <rect
              key={row}
              x={174}
              y={80 + row * 24}
              width={row === 1 ? 132 : 100}
              height={10}
              rx={5}
              className={row === 1 ? 'fill-neutral-500' : 'fill-neutral-300 dark:fill-neutral-600'}
              opacity={row === 3 ? 0.4 : 1}
            />
          ))}
          <rect
            x={190}
            y={198}
            width={100}
            height={30}
            rx={15}
            className="fill-neutral-900 dark:fill-neutral-100"
          />
          {callouts.map((callout, index) => (
            <g
              key={callout.text}
              className={cn('transition-opacity duration-200', guide)}
              opacity={active === null || active === index ? 1 : 0.35}
            >
              <circle cx={callout.x} cy={callout.y} r={11} className="fill-current" />
              <text
                x={callout.x}
                y={callout.y + 4}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                className="fill-white"
              >
                {index + 1}
              </text>
            </g>
          ))}
        </svg>
        <span className="absolute right-3 bottom-3 rounded-full bg-black/6 px-2.5 py-0.5 text-xs text-neutral-500 dark:bg-white/8">
          Placeholder capture
        </span>
      </div>
      <ol className="mt-3 grid gap-1 text-sm leading-normal">
        {callouts.map((callout, index) => (
          <li key={callout.text}>
            <button
              type="button"
              aria-pressed={active === index}
              onClick={() => setActive(active === index ? null : index)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(index)}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
              className={cn(
                'flex w-full cursor-default gap-2 rounded-lg px-2 py-1 text-left outline-none focus-visible:ring-1 focus-visible:ring-focus-ring',
                active === index && 'bg-black/4 dark:bg-white/4',
              )}
            >
              <span className={cn('font-semibold', guide)}>{index + 1}</span>
              {callout.text}
            </button>
          </li>
        ))}
      </ol>
    </figure>
  )
}
