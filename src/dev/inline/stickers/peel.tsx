import type { MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '#/lib/utils'

import { useSvgId } from './shared'

// A sticker peeling, after ui-topia's sticker-peel (cahyawibawa/ui-topia, registry/ui/sticker-peel):
// the same silhouette drawn three times, as the face still stuck down, as the flap folded back
// over it across the crease, and as the mark it leaves on the liner. The peel is one vector in
// the sticker's own units: how far the lifted edge has been pulled, and which way. The edge it
// lifts is the one facing away from the pull, the crease is the perpendicular bisector between
// where that edge was and where it is now, and the flap is what lay behind the crease, mirrored
// across it. Its back is the sticker's paper, with a sheen that's darkest in the bend.

/** How far into its box a baked 256 px sticker's art starts (its rim and shadow padding). */
export const FACE_INSET = 0.885

type Vec = { x: number; y: number }

const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y

/** The part of `polygon` on the side of the line `dot(p, n) = c` that `keep` names. */
function clipHalf(polygon: Vec[], n: Vec, c: number, keep: 1 | -1) {
  const out: Vec[] = []
  for (let index = 0; index < polygon.length; index++) {
    const a = polygon[index]
    const b = polygon[(index + 1) % polygon.length]
    const da = (dot(a, n) - c) * keep
    const db = (dot(b, n) - c) * keep
    if (da >= 0) out.push(a)
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}

export type PeelGeometry = {
  /** Whether anything is lifted at all. */
  lifted: boolean
  /** The pull's direction, a unit vector. */
  n: Vec
  /** The crease: `dot(p, n) = c`. What lies below `c` is lifted. */
  c: number
  /** Where the lifted edge was, and a point on the crease, for the flap's sheen. */
  edge: Vec
  crease: Vec
  /** The mirror across the crease, as an SVG `matrix()`. */
  matrix: string
  /** How far across the sticker the crease has got, 0 to 1. */
  progress: number
}

/**
 * The fold for a pull of (`x`, `y`) on a `w` x `h` sticker. A `round` sticker's edge is a circle
 * `round` of its width across (a baked sticker's art and rim), so a pull any way lifts the art
 * itself rather than the empty corner of its box.
 */
export function peelGeometry(
  w: number,
  h: number,
  x: number,
  y: number,
  round?: number,
): PeelGeometry {
  const length = Math.hypot(x, y)
  const n = length > 1e-4 ? { x: x / length, y: y / length } : { x: 1, y: 0 }
  // The edge facing away from the pull: its support point in -n, at the centre's line.
  const reach = round ? (w / 2) * round : (w / 2) * Math.abs(n.x) + (h / 2) * Math.abs(n.y)
  const edge = { x: w / 2 - n.x * reach, y: h / 2 - n.y * reach }
  const c = dot(edge, n) + length / 2
  const crease = { x: edge.x + (n.x * length) / 2, y: edge.y + (n.y * length) / 2 }
  const a = 1 - 2 * n.x * n.x
  const b = -2 * n.x * n.y
  const d = 1 - 2 * n.y * n.y
  return {
    lifted: length > 0.05,
    n,
    c,
    edge,
    crease,
    matrix: `matrix(${a} ${b} ${b} ${d} ${2 * c * n.x} ${2 * c * n.y})`,
    progress: length / 2 / (2 * reach),
  }
}

const box = (x0: number, y0: number, x1: number, y1: number): Vec[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]
const points = (polygon: Vec[]) => polygon.map(({ x, y }) => `${x},${y}`).join(' ')

/**
 * A sticker that can peel. `face` is the art as stuck down and `silhouette` anything whose alpha
 * is the sticker's outline (its own art will do: the threshold drops a baked shadow). `pullX` and
 * `pullY` are the peel, in viewBox units. `under` is HTML shown where the sticker has lifted,
 * clipped to the lifted part of the box, for a liner that carries print.
 */
export function PeelArt({
  width,
  height,
  pullX,
  pullY,
  face,
  silhouette,
  under,
  mark = true,
  shadowUnit = 1,
  round,
  className,
  style,
}: {
  /** The viewBox's size, in the art's units. */
  width: number
  height: number
  pullX: MotionValue<number>
  pullY: MotionValue<number>
  face: ReactNode
  silhouette: ReactNode
  under?: ReactNode
  /** Leave the sticker's mark on the liner where it lifted. */
  mark?: boolean
  /** The art's units per CSS pixel, for the flap's shadow. */
  shadowUnit?: number
  /** A round sticker's edge, as a share of its width (see peelGeometry). */
  round?: number
  className?: string
  style?: CSSProperties
}) {
  const id = useSvgId('stickers-peel')
  const faceClip = useRef<SVGPolygonElement>(null)
  const peelClip = useRef<SVGPolygonElement>(null)
  const flap = useRef<SVGGElement>(null)
  const fold = useRef<SVGGElement>(null)
  const sheen = useRef<SVGLinearGradientElement>(null)
  const underBox = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const big = box(-width, -height, width * 2, height * 2)
    const update = () => {
      const geometry = peelGeometry(width, height, pullX.get(), pullY.get(), round)
      const { lifted, n, c, edge, crease, matrix } = geometry
      faceClip.current?.setAttribute('points', points(lifted ? clipHalf(big, n, c, 1) : big))
      peelClip.current?.setAttribute('points', lifted ? points(clipHalf(big, n, c, -1)) : '0,0')
      if (flap.current) flap.current.style.display = lifted ? '' : 'none'
      fold.current?.setAttribute('transform', matrix)
      if (sheen.current) {
        sheen.current.setAttribute('x1', String(crease.x))
        sheen.current.setAttribute('y1', String(crease.y))
        sheen.current.setAttribute('x2', String(edge.x))
        sheen.current.setAttribute('y2', String(edge.y))
      }
      if (underBox.current) {
        const lifts = lifted ? clipHalf(box(0, 0, width, height), n, c, -1) : []
        underBox.current.style.clipPath =
          lifts.length > 2
            ? `polygon(${lifts.map(({ x, y }) => `${(x / width) * 100}% ${(y / height) * 100}%`).join(', ')})`
            : 'inset(50%)'
      }
    }
    update()
    const offX = pullX.on('change', update)
    const offY = pullY.on('change', update)
    return () => {
      offX()
      offY()
    }
  }, [width, height, pullX, pullY, round])

  return (
    <span aria-hidden="true" className={cn('relative block', className)} style={style}>
      {under && (
        <span ref={underBox} className="absolute inset-0" style={{ clipPath: 'inset(50%)' }}>
          {under}
        </span>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <defs>
          <clipPath id={`${id}-face`}>
            <polygon ref={faceClip} />
          </clipPath>
          <clipPath id={`${id}-lift`}>
            <polygon ref={peelClip} points="0,0" />
          </clipPath>
          {/* The outline alone: a baked shadow's faint alpha falls under the threshold. */}
          <filter id={`${id}-white`} colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceAlpha" result="cut">
              <feFuncA type="linear" slope="5" intercept="-1.5" />
            </feComponentTransfer>
            <feFlood floodColor="#fff" />
            <feComposite in2="cut" operator="in" />
          </filter>
          <filter id={`${id}-liner`} colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceAlpha" result="cut">
              <feFuncA type="linear" slope="5" intercept="-1.5" />
            </feComponentTransfer>
            <feFlood style={{ floodColor: 'var(--stickers-liner)' }} />
            <feComposite in2="cut" operator="in" result="liner" />
            {/* The sticker's edge pressed faintly into the wax. */}
            <feMorphology in="cut" operator="erode" radius={0.6 * shadowUnit} result="inner" />
            <feComposite in="cut" in2="inner" operator="out" result="edge" />
            <feFlood floodColor="#000" floodOpacity="0.1" />
            <feComposite in2="edge" operator="in" result="edge-ink" />
            <feMerge>
              <feMergeNode in="liner" />
              <feMergeNode in="edge-ink" />
            </feMerge>
          </filter>
          <mask
            id={`${id}-shape`}
            maskUnits="userSpaceOnUse"
            x={-width}
            y={-height}
            width={width * 3}
            height={height * 3}
          >
            <g filter={`url(#${id}-white)`}>{silhouette}</g>
          </mask>
          <linearGradient id={`${id}-sheen`} ref={sheen} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#c9c5bd" />
            <stop offset="0.14" stopColor="#f3f1ec" />
            <stop offset="0.5" stopColor="#ffffff" />
            <stop offset="1" stopColor="#ebe8e2" />
          </linearGradient>
          <filter id={`${id}-lifted`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow
              dx="0"
              dy={1.2 * shadowUnit}
              stdDeviation={1.4 * shadowUnit}
              floodColor="#000"
              floodOpacity="0.28"
            />
          </filter>
        </defs>
        {mark && (
          <g clipPath={`url(#${id}-lift)`}>
            <g filter={`url(#${id}-liner)`}>{silhouette}</g>
          </g>
        )}
        <g clipPath={`url(#${id}-face)`}>{face}</g>
        <g ref={flap} filter={`url(#${id}-lifted)`} className="dark:brightness-[.94]">
          <g ref={fold} mask={`url(#${id}-shape)`} clipPath={`url(#${id}-lift)`}>
            <rect
              x={-width}
              y={-height}
              width={width * 3}
              height={height * 3}
              fill={`url(#${id}-sheen)`}
            />
          </g>
        </g>
      </svg>
    </span>
  )
}

/**
 * Where a pointer event falls in a sticker's own units: `element` is its unrotated box, turned
 * by `rotate` degrees about its centre, and `width` its viewBox width.
 */
export function localPoint(
  event: { clientX: number; clientY: number },
  element: HTMLElement,
  rotate: number,
  width: number,
  height: number,
): Vec {
  const rect = element.getBoundingClientRect()
  const scale = width / element.offsetWidth
  const dx = event.clientX - (rect.left + rect.width / 2)
  const dy = event.clientY - (rect.top + rect.height / 2)
  const turn = (-rotate * Math.PI) / 180
  return {
    x: width / 2 + (dx * Math.cos(turn) - dy * Math.sin(turn)) * scale,
    y: height / 2 + (dx * Math.sin(turn) + dy * Math.cos(turn)) * scale,
  }
}

/** A screen-space vector turned into a sticker's own units. */
export function localVector(dx: number, dy: number, rotate: number, scale: number): Vec {
  const turn = (-rotate * Math.PI) / 180
  return {
    x: (dx * Math.cos(turn) - dy * Math.sin(turn)) * scale,
    y: (dx * Math.sin(turn) + dy * Math.cos(turn)) * scale,
  }
}

/**
 * The pull that curls the corner (or edge) of a `w` x `h` sticker nearest `point` toward its
 * middle, `share` of the way across.
 */
export function curlToward(point: Vec, w: number, h: number, share: number): Vec {
  const cx = point.x < w / 2 ? -1 : 1
  const cy = point.y < h / 2 ? -1 : 1
  // Toward the middle from that corner.
  const n = { x: -cx * w, y: -cy * h }
  const length = Math.hypot(n.x, n.y)
  const unit = { x: n.x / length, y: n.y / length }
  const reach = (w / 2) * Math.abs(unit.x) + (h / 2) * Math.abs(unit.y)
  const pull = 2 * 2 * reach * share
  return { x: unit.x * pull, y: unit.y * pull }
}
