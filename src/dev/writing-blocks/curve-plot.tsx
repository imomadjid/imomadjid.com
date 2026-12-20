import { IconRefresh } from '@tabler/icons-react'
import type { RefObject } from 'react'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import {
  Figure,
  Pill,
  Segmented,
  guide,
  useFigureClock,
  useReducedMotionLive,
} from '#/doohickeys/figures/kit'
import { at, overshootOf, percent } from '#/doohickeys/figures/spring-math'
import { figuresClass } from '#/lib/figures'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

const curveSprings = [
  { value: 'smooth', label: 'Smooth', config: swiftui.smooth },
  { value: 'snappy', label: 'Snappy', config: swiftui.snappy },
  { value: 'bouncy', label: 'Bouncy', config: swiftui.bouncy },
] as const

type CurveName = (typeof curveSprings)[number]['value']

const plotSpan = 1.2
const ticks = [0, 0.4, 0.8, 1.2]
/** The stage's height; its width is the column's, measured, so the drawing's text and strokes
 *  keep their size on a phone instead of scaling down with a fixed viewBox. */
const height = 232
/** The demo's track, in its own column left of the plot, a faint rule between them. */
const track = 22
const divider = 46
const top = 44
const bottom = height - 40
// 0 at the foot, 1 a fifth of the way down, so overshoot has room.
const plotY = (value: number) => bottom - (bottom - top) * 0.8 * value

/** The column's width, following it as it changes (a ResizeObserver, which reports before paint,
 *  so the first frame is drawn at the right size). */
function useWidth(ref: RefObject<HTMLDivElement | null>, fallback: number) {
  const [width, setWidth] = useState(fallback)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

const hairline = 'stroke-neutral-300 dark:stroke-neutral-700'
const small = cn('fill-neutral-500 dark:fill-neutral-400', figuresClass)

/**
 * A spring's position over time, a dot every 50 ms, its overshoot marked on it, and beside it on
 * the same scale the thing it moves: a dot rising on a track, leaving the 50 ms dots as a trail.
 * While it plays the curve draws in behind a playhead, joined to the dot by a dotted line. After
 * Raphael Salaja's spring plots and Josh Comeau's timing-function graphs.
 */
export function CurvePlot() {
  const ref = useRef<HTMLDivElement>(null)
  const clipId = useId()
  const reduced = useReducedMotionLive()
  const [name, setName] = useState<CurveName>('bouncy')
  const spring = curveSprings.find((option) => option.value === name) ?? curveSprings[0]
  const config = spring.config
  const clock = useFigureClock(ref, { duration: plotSpan, autoplay: !reduced })
  const width = useWidth(ref, 480)
  const left = width < 420 ? 72 : 80
  const right = width - 20
  const plotX = (t: number) => left + ((right - left) * t) / plotSpan

  const { points, dots, peak } = useMemo(() => {
    const steps = 240
    return {
      points: Array.from({ length: steps + 1 }, (_, i) => {
        const t = (plotSpan * i) / steps
        return [t, at(config, t).value] as const
      }),
      dots: Array.from({ length: Math.round(plotSpan / 0.05) + 1 }, (_, i) => {
        const t = i * 0.05
        return { t, value: at(config, t).value }
      }),
      peak: overshootOf(config),
    }
  }, [config])
  const path = `M${points.map(([t, v]) => `${plotX(t).toFixed(1)},${plotY(v).toFixed(1)}`).join(' L')}`

  const moving = clock.t < plotSpan
  const now = at(config, clock.t).value
  const trail = moving ? dots.filter((dot) => dot.t <= clock.t) : dots
  // Under 1% the peak sits on the target line and a marker there is only clutter, so the plot
  // says so in words instead.
  const overshoots = peak.overshoot >= 0.01
  const peakX = plotX(peak.when)
  const peakY = plotY(1 + peak.overshoot)

  return (
    <Figure
      label="A spring's position over time beside the dot it moves"
      stageRef={ref}
      stage={
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="block w-full"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={0} y={0} width={moving ? plotX(clock.t) : width} height={height} />
            </clipPath>
          </defs>

          {/* The spring's name and settings, top right, clear of the overshoot. */}
          <text x={right} y={24} textAnchor="end" fontSize={12} className={small}>
            <tspan className="fill-neutral-900 font-semibold dark:fill-neutral-100">
              {spring.label}
            </tspan>
            {`  ${config.visualDuration} s · bounce ${(config.bounce ?? 0).toFixed(2)}`}
          </text>

          {/* The live demo: a dot on a track, on the plot's own vertical scale, in a column of
              its own so the track doesn't read as the plot's axis. */}
          <line
            x1={divider}
            x2={divider}
            y1={plotY(1.2) - 8}
            y2={plotY(0) + 8}
            className="stroke-black/8 dark:stroke-white/10"
          />
          <line
            x1={track}
            x2={track}
            y1={plotY(0)}
            y2={plotY(1.2)}
            className={hairline}
            strokeWidth={2}
            strokeLinecap="round"
          />
          {trail.map((dot) => (
            <circle
              key={dot.t}
              cx={track}
              cy={plotY(dot.value)}
              r={3}
              className={cn('fill-current', guide)}
              opacity={0.55}
            />
          ))}

          {/* Axes: the target dotted at 1, the floor at 0, time in ticks along it. */}
          <line
            x1={left}
            x2={right}
            y1={plotY(1)}
            y2={plotY(1)}
            className={hairline}
            strokeDasharray="2 4"
            strokeLinecap="round"
          />
          <line x1={left} x2={right} y1={plotY(0)} y2={plotY(0)} className={hairline} />
          <line x1={left} x2={left} y1={plotY(0)} y2={plotY(1.2)} className={hairline} />
          {[0, 1].map((value) => (
            <g key={value}>
              <line
                x1={left - 5}
                x2={left}
                y1={plotY(value)}
                y2={plotY(value)}
                className={hairline}
              />
              <text
                x={left - 9}
                y={plotY(value) + 4}
                textAnchor="end"
                fontSize={11}
                className={small}
              >
                {value}
              </text>
            </g>
          ))}
          {!overshoots && (
            <text x={right} y={plotY(1) - 12} textAnchor="end" fontSize={11} className={small}>
              {peak.overshoot > 0 ? 'no visible overshoot' : 'no overshoot'}
            </text>
          )}
          {ticks.map((tick, i) => (
            <g key={tick}>
              <line
                x1={plotX(tick)}
                x2={plotX(tick)}
                y1={plotY(0)}
                y2={plotY(0) + 5}
                className={hairline}
              />
              <text
                x={plotX(tick)}
                y={plotY(0) + 21}
                textAnchor={i === ticks.length - 1 ? 'end' : 'middle'}
                dx={i === ticks.length - 1 ? 3 : 0}
                fontSize={11}
                className={small}
              >
                {/* The value axis's 0 names the corner, so time's starts at its first tick. */}
                {tick === 0 ? null : i === ticks.length - 1 ? `${tick} s` : tick}
              </text>
            </g>
          ))}

          {/* The overshoot: a drop line to the time it peaks, and how far past 1 it goes. */}
          {overshoots && (
            <g>
              <line
                x1={peakX}
                x2={peakX}
                y1={peakY + 6}
                y2={plotY(0)}
                className={hairline}
                strokeDasharray="2 4"
                strokeLinecap="round"
              />
              <text
                x={peakX}
                y={peakY - 12}
                textAnchor="middle"
                fontSize={12}
                className={cn('fill-neutral-700 dark:fill-neutral-200', figuresClass)}
              >
                {`+${percent(peak.overshoot)}`}
              </text>
            </g>
          )}

          {/* The curve and its 50 ms dots: faint ahead of the playhead, drawn in behind it. On a narrow
              column the dots shrink so the settled tail still reads as separate beads. */}
          <path
            d={path}
            fill="none"
            strokeWidth={1.5}
            strokeLinejoin="round"
            className="stroke-neutral-300 dark:stroke-neutral-700"
          />
          <g clipPath={`url(#${clipId})`}>
            <path
              d={path}
              fill="none"
              strokeWidth={1.5}
              strokeLinejoin="round"
              className="stroke-neutral-500 dark:stroke-neutral-400"
            />
          </g>
          {dots.map((dot) => (
            <circle
              key={dot.t}
              cx={plotX(dot.t)}
              cy={plotY(dot.value)}
              r={width < 420 ? 2 : 2.75}
              className={cn('fill-current', guide)}
              opacity={moving && dot.t > clock.t ? 0.25 : 1}
            />
          ))}
          {overshoots && (
            <circle
              cx={peakX}
              cy={peakY}
              r={4.5}
              fill="none"
              strokeWidth={1.5}
              className="stroke-neutral-900 dark:stroke-neutral-100"
            />
          )}

          {moving && (
            <g>
              <line
                x1={plotX(clock.t)}
                x2={plotX(clock.t)}
                y1={plotY(1.2)}
                y2={plotY(0)}
                className="stroke-neutral-400 dark:stroke-neutral-500"
              />
              {/* The dot joined to the playhead, broken over the axis labels' column. */}
              {[
                [track + 12, divider - 4],
                [left + 4, plotX(clock.t) - 6],
              ].map(([x1, x2]) => (
                <line
                  key={x1}
                  x1={x1}
                  x2={Math.max(x1, x2)}
                  y1={plotY(now)}
                  y2={plotY(now)}
                  className="stroke-neutral-400 dark:stroke-neutral-500"
                  strokeDasharray="2 4"
                  strokeLinecap="round"
                />
              ))}
              <circle
                cx={plotX(clock.t)}
                cy={plotY(now)}
                r={3.5}
                className="fill-neutral-900 dark:fill-neutral-100"
              />
            </g>
          )}
          <circle
            cx={track}
            cy={plotY(now)}
            r={9}
            className="fill-neutral-900 dark:fill-neutral-100"
          />
        </svg>
      }
      controls={
        <>
          <Pill onClick={clock.replay} label="Replay">
            <IconRefresh size={16} stroke={2} aria-hidden="true" />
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
