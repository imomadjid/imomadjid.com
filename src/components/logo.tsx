import type { CSSProperties, SVGProps } from 'react'

/** Each shape's place, left to right, for a motion that staggers them (`--part`). */
function part(index: number): CSSProperties & Record<'--part', number> {
  return { '--part': index }
}

/**
 * The "imo" mark, as in public/favicon.svg, drawn as centre-lines with a currentColor stroke: a
 * capsule, a rounded rectangle and a circle. At the default stroke width of 12 it matches the
 * favicon's outline; set `stroke-width` to change its weight. Size it by height. Each shape is a
 * child marked `data-part`, its place left to right in `--part`, so a motion can take them one
 * after another (the contents' way home rolls them away so).
 */
export function Logo(props: Omit<SVGProps<SVGSVGElement>, 'children' | 'viewBox'>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 152 68"
      fill="none"
      stroke="currentColor"
      strokeWidth={12}
      {...props}
    >
      <path data-part style={part(0)} d="M6 22A16 16 0 0 1 38 22V46A16 16 0 0 1 6 46Z" />
      <path
        data-part
        style={part(1)}
        d="M54 6H74A16 16 0 0 1 90 22V46A16 16 0 0 1 74 62H54A16 16 0 0 1 38 46V22A16 16 0 0 1 54 6Z"
      />
      <circle data-part style={part(2)} cx="118" cy="34" r="28" />
    </svg>
  )
}
