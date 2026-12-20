import { IconRefresh } from '@tabler/icons-react'
import { useMemo, useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, Pill, Segmented, guide, useFigureClock, useReducedMotionLive } from './kit'
import { at, overshootOf, percent } from './spring-math'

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
