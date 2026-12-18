import { useDialKit } from 'dialkit'
import { useEffect } from 'react'

import { ratchetDials, tuneRatchet } from '#/doohickeys/better-model-picker/wheel-physics'
import { spring } from '#/lib/transition'
import type { SpringConfig } from '#/lib/transition'

/**
 * The model picker's ratchet, tuned live in DialKit's "Model picker wheels" panel: only on the dev
 * tools, and only for the open picker (hero.tsx renders this only under `import.meta.env.DEV_TOOLS`,
 * so production keeps `ratchetDials`' values and leaves DialKit out). Its Save, on the dev server,
 * writes the values back to `ratchetDials`. It draws nothing.
 */
export function WheelDials() {
  const { travel, breakaway, pull, give, snap, coast } = useDialKit(
    'Model picker wheels',
    ratchetDials,
  )
  useEffect(() => {
    tuneRatchet({ travel, breakaway, pull, give, snap: springy(snap), coast: springy(coast) })
  })
  return null
}

/** DialKit's spring control can switch to an easing; the ratchet's springs stay springs. */
function springy(control: SpringConfig | { type: 'easing'; duration: number }) {
  return control.type === 'spring' ? control : spring(control.duration)
}
