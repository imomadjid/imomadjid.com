import Scritto from '@scritto/react'

import { figuresClass } from '#/lib/figures'
import { cn } from '#/lib/utils'

// Each glyph's roll. The charge ticks over a percent at a time, a tenth of a second apart at its
// quickest, so a roll is short and lands without a bounce, as a phone's battery figure does.
const roll = { duration: 420 }

/**
 * The ink's charge in the glow's tooltip (./lasting-impression.tsx), rolling over glyph by glyph
 * with Scritto, the way it is going. Its box is always as wide as “100%”, in tabular figures with
 * the number flush right, so the tooltip never changes width as it rolls (Scritto's own width
 * animation starts a frame late). Loaded with the tooltip, not with the page.
 */
export default function ChargeFigure({ percent, trend }: { percent: number; trend: 1 | -1 }) {
  return (
    <span className={cn('grid justify-items-end [&>*]:[grid-area:1/1]', figuresClass)}>
      <span aria-hidden="true" className="invisible [font-kerning:none]">
        100%
      </span>
      <Scritto value={`${percent}%`} trend={trend} transition={roll} />
    </span>
  )
}
