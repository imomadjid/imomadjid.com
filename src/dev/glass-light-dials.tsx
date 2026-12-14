import { useDialKit } from 'dialkit'
import type { DialConfig } from 'dialkit'
import { useMemo } from 'react'

import { defaultAmbientSettings } from '#/lib/ambient-settings'
import type { AmbientSettings } from '#/lib/ambient-settings'

const { glass } = defaultAmbientSettings

const glassControls = {
  /** Off lights the cards as the wall, as before glass: no depth, no rim, nothing held back. */
  on: true,
  depth: [glass.depth, 0, 80, 1],
  transmission: [glass.transmission, 0, 1, 0.01],
  surfaceShare: [glass.surfaceShare, 0, 1, 0.01],
  frost: [glass.frost, 0, 60, 1],
  scatter: [glass.scatter, 0, 20, 0.5],
  rim: [glass.rim, 0, 2, 0.05],
  shadowSpread: [glass.shadowSpread, 0, 2, 0.05],
} satisfies DialConfig

/**
 * The Sunlit settings with the glass panes tuned live in DialKit's "Glass light" panel: only on
 * the dev tools (the homepage calls this only under `import.meta.env.DEV_TOOLS`, so production
 * keeps `defaultAmbientSettings` and leaves DialKit out).
 */
export function useGlassLightDials(): AmbientSettings {
  const { on, depth, transmission, surfaceShare, frost, scatter, rim, shadowSpread } = useDialKit(
    'Glass light',
    glassControls,
  )
  return useMemo(
    () => ({
      ...defaultAmbientSettings,
      glass: on
        ? { depth, transmission, surfaceShare, frost, scatter, rim, shadowSpread }
        : { depth: 0, transmission: 1, surfaceShare: 1, frost, scatter: 0, rim: 0, shadowSpread },
    }),
    [on, depth, transmission, surfaceShare, frost, scatter, rim, shadowSpread],
  )
}
