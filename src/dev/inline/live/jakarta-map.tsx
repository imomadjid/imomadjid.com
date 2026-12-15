import { useId } from 'react'
import type { CSSProperties } from 'react'

import { cn } from '#/lib/utils'

import { jakartaBay, jakartaPill } from './jakarta-map-data'
import type { JakartaMap as MapData } from './jakarta-map-data'

import './jakarta-map.css'

// Greater Jakarta and its bay as an inline SVG, drawn from OpenStreetMap data with no labels and
// no marker. Its colours are the --map-* custom properties, which jakarta-map.css sets for light
// and for `.dark`; the box it fills is the caller's, and the map covers it (cropping, not squashing).

const maps = { pill: jakartaPill, bay: jakartaBay } satisfies Record<string, MapData>

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** A line drawn twice: its casing, then its fill. */
function Road({
  d,
  width,
  caseWidth,
  color,
  caseColor,
}: {
  d: string
  width: number
  caseWidth: number
  color: string
  caseColor: string
}) {
  if (!d) return null
  return (
    <>
      {caseWidth > 0 && (
        <path d={d} {...line} stroke={`var(${caseColor})`} strokeWidth={caseWidth} />
      )}
      <path d={d} {...line} stroke={`var(${color})`} strokeWidth={width} />
    </>
  )
}

export function JakartaMap({
  map = 'pill',
  className,
  style,
  label,
}: {
  map?: keyof typeof maps
  className?: string
  style?: CSSProperties
  /** Names the map for screen readers; without it the map is decoration. */
  label?: string
}) {
  // useId's punctuation differs between React versions; a url(#...) reference wants a plain name.
  const id = `jkt${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const { width, height, strokes, shallowsBlur, seaStop, paths } = maps[map]
  const sea = `${id}sea`
  const soft = `${id}soft`
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('jkt-map', className)}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={sea} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--map-water-deep)" />
          <stop offset={seaStop} stopColor="var(--map-water)" />
        </linearGradient>
        <filter id={soft} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={shallowsBlur} />
        </filter>
      </defs>
      <rect width={width} height={height} fill={`url(#${sea})`} />
      <path d={paths.shallows} fill="var(--map-shallows)" filter={`url(#${soft})`} />
      <path
        d={paths.land}
        fill="var(--map-land)"
        stroke="var(--map-shore)"
        strokeWidth={strokes.shore}
      />
      {paths.sand && <path d={paths.sand} fill="var(--map-sand)" />}
      {paths.green && <path d={paths.green} fill="var(--map-green)" fillRule="evenodd" />}
      {paths.airport && <path d={paths.airport} fill="var(--map-airport)" />}
      {paths.runway && (
        <path
          d={paths.runway}
          fill="none"
          stroke="var(--map-runway)"
          strokeWidth={strokes.runway}
        />
      )}
      {paths.water && <path d={paths.water} fill="var(--map-water)" fillRule="evenodd" />}
      {paths.river && (
        <path d={paths.river} {...line} stroke="var(--map-water)" strokeWidth={strokes.river} />
      )}
      <Road
        d={paths.road}
        width={strokes.road}
        caseWidth={strokes.roadCase}
        color="--map-road"
        caseColor="--map-road-case"
      />
      <Road
        d={paths.roadMajor}
        width={strokes.roadMajor}
        caseWidth={strokes.roadMajorCase}
        color="--map-road-major"
        caseColor="--map-road-major-case"
      />
    </svg>
  )
}
