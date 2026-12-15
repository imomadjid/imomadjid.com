import { useId } from 'react'
import type { CSSProperties } from 'react'

/**
 * Steve Jobs's round rimless glasses, after the visual scout's `RoundGlasses`: two true circles
 * with no frame round them, a thin arched bridge joining them high up, short end pieces at the
 * same height and a screw dot where metal meets glass. The metal is `currentColor`; the lenses
 * take `--lens` and their rim `--lens-rim`, so each theme tints them its own way, and a soft bar
 * of light crosses both now and then (`type-b-glint` in type-b.css). 64 by 26.
 */
export function SteveGlasses({ className, style }: { className?: string; style?: CSSProperties }) {
  const id = useId().replaceAll(':', '')
  const lenses = `type-b-lenses-${id}`
  const tint = `type-b-tint-${id}`
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 26"
      className={className}
      style={{ height: '0.74em', width: '1.82em', overflow: 'visible', ...style }}
    >
      <defs>
        <clipPath id={lenses}>
          <circle cx="16" cy="14" r="10.5" />
          <circle cx="48" cy="14" r="10.5" />
        </clipPath>
        <linearGradient id={tint} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--lens-top)" />
          <stop offset="1" stopColor="var(--lens)" />
        </linearGradient>
      </defs>
      <g fill={`url(#${tint})`} stroke="var(--lens-rim)" strokeWidth="1.1">
        <circle cx="16" cy="14" r="10.5" />
        <circle cx="48" cy="14" r="10.5" />
      </g>
      {/* The reflection each lens always carries, and the light that crosses them. */}
      <g clipPath={`url(#${lenses})`}>
        <g fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="1.5" strokeLinecap="round">
          <path d="M9.5 10.5Q11.5 6.8 15.5 6.2" />
          <path d="M41.5 10.5Q43.5 6.8 47.5 6.2" />
        </g>
        <g className="type-b-glint" fill="#fff" fillOpacity=".7">
          <path d="M12 1 17 1 9 27 4 27Z" />
          <path d="M44 1 49 1 41 27 36 27Z" />
        </g>
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M25.6 10.2C28.5 6.6 35.5 6.6 38.4 10.2" />
        <path d="M5.9 10.6 1.2 9.4M58.1 10.6l4.7-1.2" />
      </g>
      <g fill="currentColor">
        <circle cx="26.2" cy="10.6" r="1.2" />
        <circle cx="37.8" cy="10.6" r="1.2" />
        <circle cx="6" cy="10.7" r="1.2" />
        <circle cx="58" cy="10.7" r="1.2" />
      </g>
    </svg>
  )
}
