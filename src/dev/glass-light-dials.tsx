import { useDialKit } from 'dialkit'
import type { DialConfig } from 'dialkit'
import { useMemo } from 'react'

import { defaultAmbientSettings } from '#/lib/ambient-settings'
import type { AmbientSettings } from '#/lib/ambient-settings'

const { glass } = defaultAmbientSettings

const glassControls = {
  /** Off lights the cards as the wall, as before glass: no depth, no edge, nothing held back. */
  on: true,
  depth: [glass.depth, 0, 80, 1],
  transmission: [glass.transmission.light, 0, 1, 0.01],
  darkTransmission: [glass.transmission.dark, 0, 1, 0.01],
  surfaceShare: [glass.surfaceShare.light, 0, 1, 0.01],
  darkSurfaceShare: [glass.surfaceShare.dark, 0, 1, 0.01],
  frost: [glass.frost, 0, 60, 1],
  scatter: [glass.scatter, 0, 20, 0.5],
  bevel: [glass.bevel, 0, 12, 0.5],
  glint: [glass.glint, 0, 4, 0.05],
  shadowSpread: [glass.shadowSpread, 0, 2, 0.05],
} satisfies DialConfig

/**
 * The Sunlit settings with the glass panes tuned live in DialKit's "Glass light" panel: only on
 * the dev tools (the homepage calls this only under `import.meta.env.DEV_TOOLS`, so production
 * keeps `defaultAmbientSettings` and leaves DialKit out).
 */
export function useGlassLightDials(): AmbientSettings {
  const dials = useDialKit('Glass light', glassControls)
  const { on, depth, transmission, darkTransmission, surfaceShare, darkSurfaceShare } = dials
  const { frost, scatter, bevel, glint, shadowSpread } = dials
  return useMemo(
    () => ({
      ...defaultAmbientSettings,
      glass: on
        ? {
            depth,
            transmission: { light: transmission, dark: darkTransmission },
            surfaceShare: { light: surfaceShare, dark: darkSurfaceShare },
            frost,
            scatter,
            bevel,
            glint,
            shadowSpread,
          }
        : {
            depth: 0,
            transmission: { light: 1, dark: 1 },
            surfaceShare: { light: 1, dark: 1 },
            frost,
            scatter: 0,
            bevel: 0,
            glint: 0,
            shadowSpread,
          },
    }),
    [
      on,
      depth,
      transmission,
      darkTransmission,
      surfaceShare,
      darkSurfaceShare,
      frost,
      scatter,
      bevel,
      glint,
      shadowSpread,
    ],
  )
}
