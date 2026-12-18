import { useDialKit } from 'dialkit'
import { useEffect } from 'react'

import { ratchetDials, tuneRatchet } from '#/doohickeys/better-model-picker/wheel-physics'
import { spring } from '#/lib/transition'

/**
 * The model picker's ratchet, tuned live in DialKit's "Model picker wheels" panel: only on the dev
 * tools, and only for the open picker (hero.tsx renders this only under `import.meta.env.DEV_TOOLS`,
 * so production keeps `ratchetDials`' values and leaves DialKit out). Its Save, on the dev server,
 * writes the values back to `ratchetDials`. It draws nothing.
 */
export function WheelDials() {
  const { travel, breakaway, pull, give, snap } = useDialKit('Model picker wheels', ratchetDials)
  // DialKit's spring control can switch to an easing; the ratchet's spring stays a spring.
  const springy = snap.type === 'spring' ? snap : spring(snap.duration)
  useEffect(() => {
    tuneRatchet({ travel, breakaway, pull, give, snap: springy })
  })
  return null
}
