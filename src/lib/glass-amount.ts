// Tint amount for static glass, after iOS 27's Settings > Appearance > Liquid Glass > Tint
// Amount slider, from Clear (0%) to Tinted (100%), default 50%. Fitted to simulator captures of
// untinted .regular glass at 0 to 100% (tools/glass-tints): on the flat backdrops the glass is
// fitted on (white, #f2f1f6, #1c1c1e, black) and on #808080, and over three bands of a busy photo
// (tools/glass-compare/tokyo.jpg), where the slider mostly moves the frost.
//
// - The fill. Past 50% by u (0 to 1), iOS lays the scheme's base under the glass, white in light
//   and black in dark, at `backing` times u², and dark glass's added light dips midway, by up to
//   4 levels on black, as black laid over it at `dim` times u(1 - u). Light glass's body (the
//   stops below `body` alpha, not its rim shine) also lets more through the clearer the glass,
//   by `opacity` at each level, read off #808080 and the photo alike: on white and #f2f1f6 a
//   near-white fill looks the same at any opacity, so they can't show it. Dark's body doesn't
//   move below 50%. The default fill in src/styles.css is `reference` at the 50% opacity.
// - The frost (blur and saturate, --glass-frost) gets heavier with the amount, and in dark the
//   knee's share drops at 100%.
//
// The fill and frost at a level are tokens in src/styles.css (--glass-fill-<scheme>-<level>,
// --glass-frost-<level>, --glass-knee-share-dark-<level>) that glass-<level> swaps in.
// tools/glass-tints/amount.ts writes the fills from the default ones, and glass-amount.test.ts
// fails when the stylesheet and this model disagree.

import { splitTopLevel, tokenValue } from '#/doohickeys/pseudo-glass/snippet'

type Scheme = 'light' | 'dark'

/** The fitted model: the layer under the fill, the dim over it and the body's opacity. */
const glassAmountModel = {
  backing: { light: { channel: 255, alpha: 0.5 }, dark: { channel: 0, alpha: 0.55 } },
  dim: { light: 0, dark: 0.55 },
  /** Stops whose reference alpha is below this are the body; the rest are the rim's shine. */
  body: 0.65,
  /** The body's opacity at each fitted level, linear between them. */
  opacity: {
    light: { 0: 0.7, 25: 0.8, 50: 0.9, 75: 0.95, 100: 0.9 },
    dark: { 0: 1, 25: 1, 50: 1, 75: 1, 100: 1 },
  },
} as const

/** The frost and the dark knee's share at each level with a utility; 50 is the default's. */
export const glassAmountFrost = {
  0: { frost: 'blur(1px) saturate(2)', kneeShare: 0.4 },
  25: { frost: 'blur(6px) saturate(2)', kneeShare: 0.4 },
  50: { frost: 'blur(12px) saturate(2)', kneeShare: 0.4 },
  75: { frost: 'blur(12px) saturate(2)', kneeShare: 0.4 },
  100: { frost: 'blur(15px) saturate(2)', kneeShare: 0.2 },
} as const

/** The tint amounts with a utility; glass-50 is the default glass. */
export const glassAmounts = [0, 25, 75, 100] as const

const round = (value: number, places: number) => String(Number(value.toFixed(places)))

/** The body's opacity at an amount, 0 to 100. */
function opacityAt(scheme: Scheme, amount: number): number {
  const knots = Object.entries(glassAmountModel.opacity[scheme]).map(([at, value]) => [
    Number(at),
    value,
  ])
  const upper = knots.findIndex(([at]) => at >= amount)
  if (upper <= 0) return knots[Math.max(upper, 0)][1]
  const [a, va] = knots[upper - 1]
  const [b, vb] = knots[upper]
  return va + ((vb - va) * (amount - a)) / (b - a)
}

/** One stop's colour at an amount, from the reference stop, as one rgb(). */
function stopAt(stop: string, scheme: Scheme, amount: number): string {
  const rgb = /^rgb\((\S+) (\S+) (\S+) \/ (\S+)\)(.*)$/.exec(stop)
  if (!rgb) throw new Error(`not an rgb() stop: ${stop}`)
  const [, r, g, b, a, position] = rgb
  const u = Math.min(1, Math.max(0, amount / 50 - 1))
  const { channel, alpha: backingAlpha } = glassAmountModel.backing[scheme]
  const backing = backingAlpha * u * u
  const dim = glassAmountModel.dim[scheme] * u * (1 - u)
  const alpha = Number(a)
  // Premultiplied: the fill over the backing, then the dim (black) over both.
  const under = alpha + (1 - alpha) * backing
  const total = under + dim * (1 - under)
  const opacity = alpha < glassAmountModel.body ? opacityAt(scheme, amount) : 1
  const channelAt = (value: string) => {
    const premultiplied = (1 - dim) * (alpha * Number(value) + (1 - alpha) * backing * channel)
    return round(total > 0 ? premultiplied / total : 0, 1)
  }
  return `rgb(${channelAt(r)} ${channelAt(g)} ${channelAt(b)} / ${round(total * opacity, 3)})${position}`
}

/** The fill a default fill was drawn from: its body at the default's opacity undone. */
function glassReferenceFill(fill: string, scheme: Scheme): string {
  const opacity = opacityAt(scheme, 50)
  return mapStops(fill, (stop) =>
    stop.replace(/\/ (\S+)\)/, (match, a: string) =>
      Number(a) / opacity < glassAmountModel.body && opacity !== 1
        ? `/ ${round(Number(a) / opacity, 4)})`
        : match,
    ),
  )
}

function mapStops(fill: string, each: (stop: string) => string): string {
  const gradient = /^linear-gradient\((.*)\)$/.exec(fill)
  if (!gradient) throw new Error(`not a linear-gradient: ${fill}`)
  const [direction, ...stops] = splitTopLevel(gradient[1])
  return `linear-gradient(${[direction, ...stops.map(each)].join(', ')})`
}

/** The fill at a tint amount, 0 to 100, from the default fill (the reference at 50%). */
export function glassAmountFill(fill: string, scheme: Scheme, amount: number): string {
  if (amount === 50) return fill
  return mapStops(glassReferenceFill(fill, scheme), (stop) => stopAt(stop, scheme, amount))
}

/** Whether a scheme's fill at an amount is its default fill (dark below 50%). */
export function isDefaultFill(scheme: Scheme, amount: number): boolean {
  return amount <= 50 && opacityAt(scheme, amount) === opacityAt(scheme, 50)
}

/** Every tint amount's fill token, name and value, where it isn't the default fill. */
export function glassAmountTokens(stylesCss: string) {
  return glassAmounts.flatMap((amount) =>
    (['light', 'dark'] as const).flatMap((scheme) =>
      isDefaultFill(scheme, amount)
        ? []
        : [
            {
              name: `--glass-fill-${scheme}-${amount}`,
              value: glassAmountFill(
                tokenValue(stylesCss, `--glass-fill-${scheme}`),
                scheme,
                amount,
              ),
            },
          ],
    ),
  )
}
