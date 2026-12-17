import { useId } from 'react'
import type { Ref } from 'react'

// The weather's own 3D art, drawn after Microsoft's Fluent UI Emoji 3D weather set: soft
// rounded volumes lit from the top left, gentle gradients, a soft core shadow where one puff
// tucks behind another, a rim a little more saturated than the middle, and no outlines. Each
// piece is one small inline SVG, so a scene can place, layer and move them freely.

/** A cloud's colours: its lit top, body, underside, rim, and the shadow in its folds. */
type Tone = { lit: string; body: string; base: string; rim: string; fold: string }

const tones = {
  /** A fair-weather cloud: near white, with a lavender rim, as Fluent's. */
  pale: { lit: '#ffffff', body: '#ecebff', base: '#d9d5ff', rim: '#aea6ff', fold: '#6f64e4' },
  /** A rain cloud: periwinkle. */
  grey: { lit: '#dcdaff', body: '#aba5f7', base: '#8e86ef', rim: '#6e64e6', fold: '#33289f' },
  /** A storm cloud: Fluent's deep indigo. */
  dark: { lit: '#7f76ff', body: '#5144f2', base: '#3d2fdc', rim: '#3222c4', fold: '#170b62' },
} satisfies { [name: string]: Tone }
export type ToneName = keyof typeof tones

// The cloud's puffs, in a 100 x 62 box with its flat base on y = 60: one tucked behind at the top,
// a middling one on the left, and a big one on the right, drawn back to front.
const small = { cx: 40, cy: 25, r: 12.5 }
const left = { cx: 25, cy: 41, r: 19 }
const big = { cx: 66, cy: 33, r: 27 }
const joint = { x: 25, y: 34, width: 41, height: 26 }

function Silhouette({ fill }: { fill: string }) {
  return (
    <>
      <circle {...small} fill={fill} />
      <circle {...left} fill={fill} />
      <circle {...big} fill={fill} />
      <rect {...joint} fill={fill} />
    </>
  )
}

/**
 * One cloud, 100 x 62 units, as one soft volume: a body lit from the top left that deepens to its
 * underside, a little more colour at its rim, a soft core shadow where each puff tucks behind the
 * next, and a sheen where the light falls first. `glow` is a ref to the light inside it, which
 * lightning turns up.
 */
export function Cloud({
  tone,
  glow,
  flip = false,
}: {
  tone: ToneName
  glow?: Ref<SVGCircleElement>
  /** Mirrors it, so two clouds in one sky aren't twins. */
  flip?: boolean
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const c = tones[tone]
  const url = (name: string) => `url(#${id}-${name})`
  return (
    <svg viewBox="0 0 100 62" className="block size-full overflow-visible">
      <defs>
        {/* One body across every puff, so they read as one cloud, not a bunch of balls. */}
        <linearGradient
          id={`${id}-body`}
          gradientUnits="userSpaceOnUse"
          x1="38"
          y1="4"
          x2="62"
          y2="62"
        >
          <stop offset="0" stopColor={c.lit} />
          <stop offset="0.45" stopColor={c.body} />
          <stop offset="1" stopColor={c.base} />
        </linearGradient>
        <radialGradient id={`${id}-sheen`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.4" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-core`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={c.fold} stopOpacity="0.4" />
          <stop offset="1" stopColor={c.fold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-flash`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e6" stopOpacity="1" />
          <stop offset="0.45" stopColor="#ffe6b5" stopOpacity="0.8" />
          <stop offset="1" stopColor="#d9c8ff" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.4" />
        </filter>
        <filter id={`${id}-edge`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
        <clipPath id={`${id}-shape`}>
          <circle {...small} />
          <circle {...left} />
          <circle {...big} />
          <rect {...joint} />
        </clipPath>
        {/* White where the cloud meets the sky, fading to black inside: the rim's colour. */}
        <mask id={`${id}-rim`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="102">
          <rect x="-20" y="-20" width="140" height="102" fill="#fff" />
          <g filter={url('edge')}>
            <Silhouette fill="#000" />
          </g>
        </mask>
      </defs>
      <g transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        <g clipPath={url('shape')}>
          <rect x="0" y="0" width="100" height="62" fill={url('body')} />
          {/* Each puff in front throws a soft core shadow on the ones it tucks in front of. */}
          <circle
            cx={left.cx + 2}
            cy={left.cy + 1}
            r={left.r}
            fill={c.fold}
            opacity="0.22"
            filter={url('soft')}
          />
          <circle {...left} fill={url('body')} />
          <circle
            cx={big.cx - 3}
            cy={big.cy + 2}
            r={big.r}
            fill={c.fold}
            opacity="0.26"
            filter={url('soft')}
          />
          <circle {...big} fill={url('body')} />
          <rect x="-20" y="-20" width="140" height="102" fill={c.rim} mask={url('rim')} />
          <ellipse cx="50" cy="62" rx="36" ry="12" fill={url('core')} />
          {/* A sheen high on each puff, where the light falls first. */}
          <ellipse cx={big.cx - 6} cy={big.cy - 12} rx="19" ry="12" fill={url('sheen')} />
          <ellipse cx={left.cx - 3} cy={left.cy - 7} rx="12" ry="8" fill={url('sheen')} />
          <ellipse
            cx={small.cx - 2}
            cy={small.cy - 5}
            rx="5.5"
            ry="3.5"
            fill={url('sheen')}
            opacity="0.8"
          />
          {glow && (
            <circle
              ref={glow}
              cx="56"
              cy="40"
              r="36"
              fill={url('flash')}
              opacity="0"
              style={{ mixBlendMode: 'screen' }}
            />
          )}
        </g>
      </g>
    </svg>
  )
}

/** The sun, 100 x 100: a scalloped orange corona (`corona`, which turns) behind a lit disc. */
export function Sun({ corona }: { corona?: Ref<SVGGElement> }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const scallops = Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * Math.PI * 2
    return { x: 50 + Math.cos(angle) * 37, y: 50 + Math.sin(angle) * 37 }
  })
  return (
    <svg viewBox="0 0 100 100" className="block size-full overflow-visible">
      <defs>
        <linearGradient id={`${id}-corona`} x1="0.85" y1="0.1" x2="0.15" y2="0.95">
          <stop offset="0" stopColor="#ffb13b" />
          <stop offset="1" stopColor="#f5731c" />
        </linearGradient>
        <linearGradient id={`${id}-disc`} x1="0.85" y1="0.12" x2="0.2" y2="0.92">
          <stop offset="0" stopColor="#ffe04d" />
          <stop offset="0.55" stopColor="#ffc533" />
          <stop offset="1" stopColor="#f2a01e" />
        </linearGradient>
        <radialGradient id={`${id}-sheen`} cx="0.62" cy="0.3" r="0.45">
          <stop offset="0" stopColor="#fff6c4" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff6c4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-rim`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.86" stopColor="#e07a12" stopOpacity="0" />
          <stop offset="1" stopColor="#e07a12" stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <g ref={corona} style={{ transformOrigin: '50px 50px' }}>
        <circle cx="50" cy="50" r="38" fill={`url(#${id}-corona)`} />
        {scallops.map((scallop) => (
          <circle
            key={`${scallop.x}-${scallop.y}`}
            cx={scallop.x}
            cy={scallop.y}
            r="11"
            fill={`url(#${id}-corona)`}
          />
        ))}
      </g>
      <circle cx="50" cy="50" r="31" fill={`url(#${id}-disc)`} />
      <circle cx="50" cy="50" r="31" fill={`url(#${id}-rim)`} />
      <circle cx="50" cy="50" r="31" fill={`url(#${id}-sheen)`} />
    </svg>
  )
}

/**
 * A lightning bolt, 40 x 64, amber at the top to coral at its tip, with rounded corners, on a ring
 * of the page's colour that cuts it out of whatever it crosses.
 */
export function Bolt() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg viewBox="0 0 40 64" className="block size-full overflow-visible">
      <defs>
        <linearGradient id={`${id}-bolt`} x1="0.3" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#ffc93f" />
          <stop offset="1" stopColor="#ff5d4d" />
        </linearGradient>
      </defs>
      <path
        d="M25 3 L7 37 L19 37 L14 61 L34 25 L21.5 25 L25 3 Z"
        fill="var(--jakarta-wall, var(--surface-1))"
        stroke="var(--jakarta-wall, var(--surface-1))"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path
        d="M25 3 L7 37 L19 37 L14 61 L34 25 L21.5 25 L25 3 Z"
        fill={`url(#${id}-bolt)`}
        stroke={`url(#${id}-bolt)`}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  )
}
