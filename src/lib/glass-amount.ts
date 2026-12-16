// Tint amount for static glass, after iOS 27's Settings > Appearance > Liquid Glass > Tint
// Amount slider, from Clear (0%) to Tinted (100%), default 50%. Fitted to simulator captures of
// untinted .regular glass at 0 to 100% (tools/glass-tints) with today's 50% tokens held:
//
// - Below 50%, iOS's glass doesn't change on the flat backdrops the glass is fitted on (dark is
//   identical, light moves a level or two on #f2f1f6), so glass-0 and glass-25 are the default.
// - Above it the glass turns opaque. Past 50% by u (0 to 1), iOS lays the scheme's base under
//   the glass, white in light and black in dark, at `backing` times u², and dark glass's added
//   light dips midway, by up to 4 levels on black, as black laid over it at `dim` times u(1 - u).
//
// Both layers are flat, so they fold into each stop of the fitted fill: the fill at a level is
// one gradient (--glass-fill-<scheme>-<level> in src/styles.css), and glass-<level> swaps it in
// for --glass-fill. tools/glass-tints/amount.ts writes those tokens from the default ones, and
// glass-amount.test.ts fails when they disagree.

import { splitTopLevel, tokenValue } from '#/lib/pseudo-glass'

type Scheme = 'light' | 'dark'

/** The fitted model: the layer under the fill and the dim over it, per scheme. */
const glassAmountModel = {
  backing: { light: { channel: 255, alpha: 0.5 }, dark: { channel: 0, alpha: 0.55 } },
  dim: { light: 0, dark: 0.55 },
} as const

/** The tint amounts with a fill of their own; glass-0 to glass-50 draw the default glass. */
const glassAmounts = [75, 100] as const

const round = (value: number, places: number) => String(Number(value.toFixed(places)))

/** One stop's colour with the backing under it and the dim over it, as one rgb(). */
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
  const channelAt = (value: string) => {
    const premultiplied = (1 - dim) * (alpha * Number(value) + (1 - alpha) * backing * channel)
    return round(total > 0 ? premultiplied / total : 0, 1)
  }
  return `rgb(${channelAt(r)} ${channelAt(g)} ${channelAt(b)} / ${round(total, 3)})${position}`
}

/** A fitted fill (a linear-gradient of rgb() stops) at a tint amount, 0 to 100. */
export function glassAmountFill(fill: string, scheme: Scheme, amount: number): string {
  const gradient = /^linear-gradient\((.*)\)$/.exec(fill)
  if (!gradient) throw new Error(`not a linear-gradient: ${fill}`)
  const [direction, ...stops] = splitTopLevel(gradient[1])
  return `linear-gradient(${[direction, ...stops.map((stop) => stopAt(stop, scheme, amount))].join(', ')})`
}

/** Every tint amount's fill token, name and value, from the default fills in a stylesheet. */
export function glassAmountTokens(stylesCss: string) {
  return glassAmounts.flatMap((amount) =>
    (['light', 'dark'] as const).map((scheme) => ({
      name: `--glass-fill-${scheme}-${amount}`,
      value: glassAmountFill(tokenValue(stylesCss, `--glass-fill-${scheme}`), scheme, amount),
    })),
  )
}
