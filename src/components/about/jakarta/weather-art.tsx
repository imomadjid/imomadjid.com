import { Fragment, useId } from 'react'
import type { Ref } from 'react'

// The weather's own art, drawn the way Microsoft draws its Fluent UI Emoji weather set (MIT) in
// vector: smooth one-piece silhouettes, a ground colour, soft pools of light high on each puff
// from the top right, a shade round the outer rim, and a soft glow inside the rim that melts the
// edge into the body, with no outlines. The clouds are longer than Fluent's, to lie along a word.
// Each piece is one small inline SVG, so a scene can place, layer and move them freely.

/**
 * A cloud's colours, after Fluent's own vector clouds: the puff tucked behind (`back`, lit to
 * shaded), the body's ground (`base`), the glows inside its rim (`inner`, which soften its edge
 * into the body), the tint low in its belly, the light on each puff (`lit`), and the shade round
 * its outer rim and in its lower corner.
 */
type Tone = {
  back: [string, string]
  base: string
  inner: { color: string; dx: number; dy: number; blur: number }[]
  belly: string
  lit: string
  rim: string
  corner: string
}

const tones = {
  /** A fair-weather cloud: white, lavender in its belly and at its rim (Fluent's ☁️). */
  pale: {
    back: ['#eeeef1', '#d4d3db'],
    base: '#e2e1e8',
    inner: [{ color: '#d3cbf6', dx: 0, dy: -3, blur: 3 }],
    belly: '#ded7fa',
    lit: '#fcfbfe',
    rim: '#cecbda',
    corner: '#d0c9ee',
  },
  /** A rain cloud: lilac, glowing periwinkle inside its rim (Fluent's 🌧️). */
  grey: {
    back: ['#cecdff', '#b7b6fa'],
    base: '#e0d3ff',
    inner: [
      { color: '#b3b2fd', dx: 0, dy: 0, blur: 10 },
      { color: '#b3b2fd', dx: 0, dy: 0, blur: 3.5 },
    ],
    belly: '#d6ccff',
    lit: '#f2f0ff',
    rim: '#bdb6f7',
    corner: '#cfc4ff',
  },
  /** A storm cloud: indigo, lit violet on top (Fluent's 🌩️). */
  dark: {
    back: ['#5347d7', '#3831b0'],
    base: '#3124c5',
    inner: [{ color: '#352098', dx: 3, dy: -4, blur: 4.5 }],
    belly: '#3a24ad',
    lit: '#6051ff',
    rim: '#35209a',
    corner: '#2a1a88',
  },
} satisfies { [name: string]: Tone }
export type ToneName = keyof typeof tones

/** The art is this tall to its 100 wide, its flat base 2 units above its foot. */
export const CLOUD_HEIGHT = 0.52

type Circle = { cx: number; cy: number; r: number }

/**
 * The kinds of cloud, in a 100 x 52 box with its flat base on y = 50: a body of puffs blended
 * into each other and into a flat base (smooth unions, generated offline, so its dips are round
 * rather than notched), and a puff tucked behind it. Longer than Fluent's, to lie along a word.
 */
const kinds = {
  /** Three puffs, the middle one high. */
  cumulus: {
    body: 'M85.80 50.00C98.37 49.71 88.22 48.96 89.30 48.24C90.38 47.53 91.41 46.66 92.30 45.72C93.19 44.78 93.98 43.72 94.64 42.60C95.29 41.48 95.95 40.37 96.23 39.00C96.50 37.63 96.37 35.85 96.30 34.40C96.23 32.95 96.05 31.55 95.79 30.30C95.54 29.05 95.23 27.97 94.79 26.90C94.35 25.83 93.71 24.74 93.16 23.90C92.61 23.06 92.12 22.51 91.50 21.88C90.88 21.24 90.18 20.63 89.47 20.10C88.75 19.57 87.99 19.11 87.20 18.71C86.41 18.31 85.47 17.96 84.70 17.71C83.93 17.46 83.30 17.33 82.60 17.21C81.90 17.10 81.23 17.03 80.50 17.01C79.77 16.99 79.30 16.97 78.20 17.10C77.10 17.23 74.83 17.67 73.90 17.77C72.97 17.86 73.00 17.76 72.60 17.68C72.20 17.60 71.97 17.60 71.50 17.31C71.03 17.01 70.70 16.96 69.80 15.91C68.90 14.86 67.19 12.25 66.09 11.00C64.99 9.75 64.03 9.07 63.20 8.40C62.37 7.73 61.82 7.43 61.10 7.01C60.38 6.59 59.65 6.21 58.90 5.88C58.15 5.55 57.38 5.26 56.60 5.01C55.82 4.77 55.28 4.57 54.20 4.40C53.12 4.24 51.47 4.01 50.10 4.00C48.73 3.99 47.35 4.12 46.00 4.37C44.65 4.62 43.28 5.01 42.00 5.51C40.72 6.01 39.40 6.70 38.30 7.37C37.20 8.04 36.31 8.74 35.40 9.54C34.49 10.35 33.64 11.24 32.87 12.20C32.10 13.16 31.51 13.98 30.78 15.30C30.04 16.62 28.98 19.14 28.47 20.10C27.95 21.06 27.98 20.79 27.70 21.05C27.42 21.31 27.25 21.52 26.80 21.66C26.35 21.80 26.02 22.01 25.00 21.92C23.98 21.82 21.90 21.25 20.70 21.10C19.50 20.96 18.80 20.96 17.80 21.05C16.80 21.15 15.70 21.35 14.70 21.68C13.70 22.00 12.72 22.44 11.80 22.99C10.88 23.55 9.99 24.23 9.20 25.00C8.41 25.77 7.69 26.65 7.07 27.60C6.45 28.55 5.91 29.58 5.47 30.70C5.03 31.82 4.67 32.92 4.43 34.30C4.19 35.68 3.96 37.85 4.01 39.00C4.06 40.15 4.45 40.49 4.75 41.20C5.05 41.91 5.36 42.55 5.80 43.26C6.24 43.97 6.82 44.79 7.40 45.47C7.98 46.14 8.62 46.76 9.30 47.33C9.98 47.89 10.73 48.42 11.50 48.86C12.27 49.31 1.52 49.81 13.90 50.00C26.28 50.19 73.23 50.29 85.80 50.00Z',
    puffs: [
      { cx: 19, cy: 35, r: 14 },
      { cx: 50, cy: 26, r: 22 },
      { cx: 80, cy: 33, r: 16 },
    ],
    back: { cx: 33, cy: 20, r: 11 },
  },
  /** Four puffs, low and long. */
  long: {
    body: 'M87.60 50.00C101.02 49.86 89.57 49.55 90.50 49.17C91.43 48.79 92.37 48.29 93.20 47.73C94.03 47.16 94.82 46.49 95.50 45.77C96.18 45.05 96.80 44.19 97.28 43.40C97.76 42.61 98.14 41.70 98.38 41.00C98.62 40.30 98.70 40.03 98.71 39.20C98.72 38.37 98.65 37.02 98.45 36.00C98.24 34.98 97.94 34.02 97.50 33.10C97.06 32.18 96.48 31.27 95.80 30.49C95.12 29.71 94.23 28.98 93.40 28.42C92.57 27.86 92.02 27.59 90.80 27.13C89.58 26.68 87.11 26.09 86.10 25.70C85.10 25.31 85.09 25.13 84.76 24.80C84.42 24.47 84.42 24.60 84.10 23.70C83.79 22.80 83.31 20.62 82.88 19.40C82.45 18.18 82.09 17.38 81.55 16.40C81.00 15.42 80.34 14.40 79.61 13.50C78.89 12.60 77.99 11.69 77.20 10.97C76.41 10.26 75.67 9.73 74.85 9.20C74.03 8.67 73.18 8.20 72.30 7.80C71.42 7.40 70.52 7.07 69.60 6.80C68.68 6.53 67.68 6.33 66.80 6.20C65.92 6.06 65.15 6.01 64.30 6.00C63.45 5.99 62.55 6.04 61.70 6.13C60.85 6.23 60.03 6.38 59.20 6.58C58.37 6.79 57.72 6.94 56.70 7.38C55.68 7.82 54.00 8.70 53.10 9.23C52.20 9.76 52.12 9.88 51.30 10.55C50.48 11.22 49.10 12.61 48.20 13.25C47.30 13.89 46.65 14.16 45.90 14.39C45.15 14.62 44.82 14.67 43.70 14.61C42.58 14.56 40.38 14.14 39.20 14.05C38.02 13.95 37.52 13.97 36.60 14.06C35.68 14.15 34.65 14.32 33.70 14.59C32.75 14.86 31.78 15.23 30.90 15.66C30.02 16.10 29.17 16.63 28.40 17.20C27.63 17.77 26.92 18.44 26.30 19.09C25.68 19.74 25.35 20.13 24.70 21.10C24.05 22.07 23.05 24.04 22.40 24.93C21.75 25.82 21.22 26.12 20.80 26.43C20.38 26.75 20.23 26.72 19.90 26.81C19.57 26.90 19.68 27.00 18.80 26.98C17.92 26.95 15.73 26.67 14.60 26.65C13.47 26.63 12.88 26.70 12.00 26.88C11.12 27.06 10.15 27.35 9.30 27.74C8.45 28.13 7.59 28.66 6.88 29.20C6.16 29.74 5.56 30.34 5.00 30.99C4.44 31.64 3.96 32.35 3.54 33.10C3.12 33.85 2.76 34.67 2.49 35.50C2.21 36.33 2.01 37.35 1.88 38.10C1.76 38.85 1.71 39.48 1.74 40.00C1.76 40.52 1.85 40.67 2.02 41.20C2.19 41.73 2.46 42.55 2.76 43.20C3.06 43.85 3.45 44.52 3.84 45.10C4.23 45.68 4.64 46.18 5.10 46.67C5.56 47.17 6.07 47.64 6.60 48.06C7.13 48.48 7.73 48.88 8.30 49.20C8.87 49.53 -3.22 49.87 10.00 50.00C23.22 50.13 74.18 50.14 87.60 50.00Z',
    puffs: [
      { cx: 14, cy: 38, r: 11 },
      { cx: 38, cy: 30, r: 16 },
      { cx: 64, cy: 26, r: 20 },
      { cx: 88, cy: 37, r: 10 },
    ],
    back: { cx: 49, cy: 18, r: 11 },
  },
} satisfies { [name: string]: { body: string; puffs: Circle[]; back: Circle } }
export type CloudKind = keyof typeof kinds

/**
 * One cloud, 100 x 52 units, drawn as Fluent draws its clouds: a body on its ground colour, a
 * tint in its belly, a pool of light high on each puff, a shade round its outer rim, a soft glow
 * inside its rim, and the puff tucked behind. `glow` is a ref to the light inside it, which
 * lightning turns up.
 */
export function Cloud({
  tone,
  kind = 'cumulus',
  glow,
  flip = false,
}: {
  tone: ToneName
  kind?: CloudKind
  glow?: Ref<SVGCircleElement>
  /** Mirrors it, so two clouds in one sky aren't twins. */
  flip?: boolean
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const c: Tone = tones[tone]
  const { body, puffs, back } = kinds[kind]
  const url = (name: string) => `url(#${id}-${name})`
  // The biggest puff catches the most light, from the top right as Fluent lights its clouds.
  const big = puffs.reduce((most, puff) => (puff.r > most.r ? puff : most))
  return (
    <svg viewBox="0 0 100 52" className="block size-full overflow-visible">
      <defs>
        <radialGradient
          id={`${id}-back`}
          gradientUnits="userSpaceOnUse"
          cx={back.cx + back.r * 0.35}
          cy={back.cy - back.r * 0.45}
          r={back.r * 1.3}
        >
          <stop offset="0.3" stopColor={c.back[0]} />
          <stop offset="1" stopColor={c.back[1]} />
        </radialGradient>
        <filter id={`${id}-inner`} x="-10%" y="-10%" width="120%" height="120%">
          {c.inner.map((rim, index) => (
            <Fragment key={rim.blur}>
              <feOffset in="SourceAlpha" dx={rim.dx} dy={rim.dy} />
              <feGaussianBlur stdDeviation={rim.blur} />
              <feComposite
                in2="SourceAlpha"
                operator="arithmetic"
                k2={-1}
                k3={1}
                result={`edge${index}`}
              />
              <feFlood floodColor={rim.color} />
              <feComposite in2={`edge${index}`} operator="in" result={`rim${index}`} />
            </Fragment>
          ))}
          <feMerge>
            {c.inner.map((rim, index) => (
              <feMergeNode key={rim.blur} in={`rim${index}`} />
            ))}
          </feMerge>
        </filter>
        <radialGradient
          id={`${id}-belly`}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(46 54) scale(1 0.5)"
          cx="0"
          cy="0"
          r="52"
        >
          <stop offset="0.2" stopColor={c.belly} />
          <stop offset="1" stopColor={c.belly} stopOpacity="0" />
        </radialGradient>
        {puffs.map((puff, index) => (
          <radialGradient
            key={`${puff.cx}`}
            id={`${id}-crease${index}`}
            gradientUnits="userSpaceOnUse"
            cx={puff.cx}
            cy={puff.cy}
            r={puff.r * 1.45}
          >
            <stop offset="0.62" stopColor={c.rim} stopOpacity="0" />
            <stop offset="0.72" stopColor={c.rim} stopOpacity="0.4" />
            <stop offset="1" stopColor={c.rim} stopOpacity="0" />
          </radialGradient>
        ))}
        {puffs.map((puff, index) => (
          <radialGradient
            key={`${puff.cx}`}
            id={`${id}-lit${index}`}
            gradientUnits="userSpaceOnUse"
            cx={puff.cx + puff.r * (puff === big ? 0.5 : 0.15)}
            cy={puff.cy - puff.r * (puff === big ? 0.3 : 0.2)}
            r={puff.r * (puff === big ? 1.45 : 1.1)}
          >
            <stop offset={puff === big ? 0.22 : 0} stopColor={c.lit} />
            <stop offset={puff === big ? 1 : 0.75} stopColor={c.lit} stopOpacity="0" />
          </radialGradient>
        ))}
        <radialGradient
          id={`${id}-rim`}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(58 30) scale(1 0.78)"
          cx="0"
          cy="0"
          r="58"
        >
          <stop offset="0.8" stopColor={c.rim} stopOpacity="0" />
          <stop offset="1" stopColor={c.rim} />
        </radialGradient>
        <radialGradient id={`${id}-corner`} gradientUnits="userSpaceOnUse" cx="6" cy="54" r="24">
          <stop stopColor={c.corner} />
          <stop offset="1" stopColor={c.corner} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-flash`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e6" stopOpacity="1" />
          <stop offset="0.45" stopColor="#ffe6b5" stopOpacity="0.8" />
          <stop offset="1" stopColor="#d9c8ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-shape`}>
          <path d={body} />
        </clipPath>
      </defs>
      <g transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
        <circle {...back} fill={url('back')} />
        <path d={body} fill={c.base} />
        <g clipPath={url('shape')}>
          <rect x="-10" y="0" width="120" height="60" fill={url('belly')} />
          {/* Each smaller puff sits in front of the big one: a soft shade round it, then its light. */}
          {puffs.map((puff, index) =>
            puff === big ? null : (
              <circle key={`${puff.cx}`} {...puff} r={puff.r * 1.45} fill={url(`crease${index}`)} />
            ),
          )}
          {puffs.map((puff, index) => (
            <circle key={`${puff.cx}`} {...puff} r={puff.r * 1.6} fill={url(`lit${index}`)} />
          ))}
          <rect x="-10" y="-10" width="120" height="72" fill={url('rim')} />
          <rect x="0" y="20" width="40" height="32" fill={url('corner')} />
        </g>
        {/* The glow inside the rim, over the rest, so the edge melts into the body. */}
        <path d={body} fill="#000" filter={url('inner')} />
        {glow && (
          <g clipPath={url('shape')}>
            <circle
              ref={glow}
              cx="56"
              cy="32"
              r="34"
              fill={url('flash')}
              opacity="0"
              style={{ mixBlendMode: 'screen' }}
            />
          </g>
        )}
      </g>
    </svg>
  )
}

/** The corona's lobes: twelve circles this big, this far from the middle, around it. */
const LOBE = 10.9
const LOBE_RING = 32.7
const LOBES = Array.from({ length: 12 }, (_, index) => (index / 12) * Math.PI * 2)

/** The sun's corona: a wavy disc of twelve round lobes, as Fluent's, a smooth curve through it. */
const corona = (() => {
  const points = Array.from({ length: 144 }, (_, index) => {
    const angle = (index / 144) * Math.PI * 2
    // Twelve round lobes, each a circle on a ring, blended where they meet (a soft maximum).
    const reach = LOBES.map((lobe) => {
      const off = angle - lobe
      const across = LOBE_RING * Math.sin(off)
      return across ** 2 > LOBE ** 2
        ? 0
        : LOBE_RING * Math.cos(off) + Math.sqrt(LOBE ** 2 - across ** 2)
    })
    const radius = 1.4 * Math.log(reach.reduce((sum, t) => sum + Math.exp(t / 1.4), 0))
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius] as const
  })
  const at = (index: number) => points[(index + points.length) % points.length]!
  const f = (value: number) => value.toFixed(2)
  let path = `M${f(points[0]![0])} ${f(points[0]![1])}`
  for (let index = 0; index < points.length; index += 1) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)]
    path += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return `${path}Z`
})()

/**
 * The sun, 100 x 100, as Fluent draws it: a wavy orange corona (`corona`, which turns), warmer
 * where the light falls and redder underneath, with a soft inner shadow, and a golden disc lit
 * from the top right, set on it with a thin amber edge to its lower left.
 */
export function Sun({ corona: turn }: { corona?: Ref<HTMLSpanElement> }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const url = (name: string) => `url(#${id}-${name})`
  // The corona is a drawing of its own under the disc, so it turns as a layer, never repainted.
  return (
    <span className="relative block size-full">
      <span ref={turn} className="absolute inset-0 block">
        <svg viewBox="0 0 100 100" className="block size-full overflow-visible">
          <defs>
            <linearGradient
              id={`${id}-corona`}
              gradientUnits="userSpaceOnUse"
              x1="75"
              y1="20"
              x2="27"
              y2="82"
            >
              <stop stopColor="#fc8b23" />
              <stop offset="1" stopColor="#e67639" />
            </linearGradient>
            <radialGradient id={`${id}-warm`} gradientUnits="userSpaceOnUse" cx="78" cy="22" r="34">
              <stop offset="0.3" stopColor="#ffa13d" />
              <stop offset="1" stopColor="#ffa13d" stopOpacity="0" />
            </radialGradient>
            <radialGradient
              id={`${id}-under`}
              gradientUnits="userSpaceOnUse"
              cx="40"
              cy="92"
              r="30"
            >
              <stop offset="0.2" stopColor="#e3745b" />
              <stop offset="1" stopColor="#e3745b" stopOpacity="0" />
            </radialGradient>
            <filter id={`${id}-inner`} x="-10%" y="-10%" width="120%" height="120%">
              <feOffset in="SourceAlpha" dx="0.6" dy="-0.6" />
              <feGaussianBlur stdDeviation="1.2" />
              <feComposite in2="SourceAlpha" operator="arithmetic" k2={-1} k3={1} result="edge" />
              <feFlood floodColor="#d67336" />
              <feComposite in2="edge" operator="in" />
            </filter>
          </defs>
          <g>
            <path d={corona} fill={url('corona')} />
            <path d={corona} fill={url('warm')} />
            <path d={corona} fill={url('under')} />
            <path d={corona} fill="#000" filter={url('inner')} />
          </g>
        </svg>
      </span>
      <svg viewBox="0 0 100 100" className="absolute inset-0 block size-full overflow-visible">
        <defs>
          <radialGradient
            id={`${id}-disc`}
            gradientUnits="userSpaceOnUse"
            gradientTransform="translate(69 31) rotate(117.7) scale(1 1.23)"
            cx="0"
            cy="0"
            r="60"
          >
            <stop offset="0.17" stopColor="#ffd13d" />
            <stop offset="1" stopColor="#dca21c" />
          </radialGradient>
        </defs>
        <circle cx="49" cy="51" r="34.4" fill="#eb7922" />
        <circle cx="50" cy="50" r="34.4" fill={url('disc')} />
      </svg>
    </span>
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
