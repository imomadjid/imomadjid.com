import type { CSSProperties } from 'react'

/**
 * Steve Jobs's round rimless glasses as a line icon, drawn for this in Tabler's manner (a 24 unit
 * grid, a 2 unit stroke, round caps and joins, no fill) but not one of Tabler's: seen from the
 * front, two round lenses, the high arched bridge between them and the stub of an end piece
 * either side. Only the rows of the grid it draws in are shown (6 to 20), and at this size a lens
 * is as tall as the text's x-height and stands on the baseline, as an "o" would.
 */
export function SteveGlasses({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 6 24 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ width: '1.3em', height: '0.758em', overflow: 'visible', ...style }}
    >
      <circle cx="6.5" cy="13" r="4" />
      <circle cx="17.5" cy="13" r="4" />
      <path d="M10 11c.9-1.5 3.1-1.5 4 0" />
      <path d="M2.6 12.2H1.5" />
      <path d="M21.4 12.2h1.1" />
    </svg>
  )
}
