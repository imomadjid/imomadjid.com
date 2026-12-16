import Scritto from '@scritto/react'

import { cn } from '#/lib/utils'

/** How a value rolls over: which way (up forward, down back), over how long in ms, and whether
 *  each glyph lands with Scritto's little overshoot. */
export type Rolling = { trend: 1 | -1; transition: { duration: number }; bounce: boolean }

/**
 * A value rolling over glyph by glyph on Scritto, over every value it takes across the set
 * (`values`), stacked unseen in the same place, so its box is as wide as the widest of them and
 * never moves what comes after it: Scritto's own width animation starts a frame late. The stack is
 * set like Scritto sets its glyphs, without kerning or ligatures. Scritto's glyphs are hidden from
 * screen readers, which read the plain value.
 */
export function RollingValue({
  value,
  values,
  rolling,
  className,
}: {
  value: string
  values: readonly string[]
  rolling: Rolling
  className?: string
}) {
  return (
    <span className={cn('grid [&>*]:[grid-area:1/1]', className)}>
      {values.map((each) => (
        <span
          key={each}
          aria-hidden="true"
          className="invisible [font-kerning:none] [font-variant-ligatures:none]"
        >
          {each}
        </span>
      ))}
      <span aria-hidden="true">
        <Scritto value={value} {...rolling} />
      </span>
      <span className="sr-only">{value}</span>
    </span>
  )
}
