import Scritto from '@scritto/react'

import type { TallyKey } from '#/doohickeys/model-picker/tally'
import { useTally } from '#/doohickeys/model-picker/tally-client'

const format = new Intl.NumberFormat('en-US')

/**
 * One of the tally's counts in the essay's text, semibold in the text's own foreground colour,
 * rolling up glyph by glyph on Scritto's bouncy spring as clicks come in: this page's at once,
 * everyone else's with each read. A dash until the server first answers.
 */
export function TallyCount({ of }: { of: TallyKey | 'total' }) {
  const tally = useTally()
  const count = tally && (of === 'total' ? tally.lab + tally.model + tally.effort : tally[of])
  const value = count === null ? '–' : format.format(count)
  return (
    <span className="font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
      <span aria-hidden="true">
        <Scritto value={value} trend={1} transition={{ duration: 700 }} bounce />
      </span>
      <span className="sr-only">{value}</span>
    </span>
  )
}
