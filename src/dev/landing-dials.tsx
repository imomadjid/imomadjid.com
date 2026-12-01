import { DialRoot, useDialKit } from 'dialkit'
import type { DialConfig, TransitionConfig } from 'dialkit'

import { galleryTuning } from '#/lib/gallery-settings'
import type { GalleryTuning } from '#/lib/gallery-settings'
import { useTheme } from '#/lib/theme'
import { spring } from '#/lib/transition'

import dialkitCss from 'dialkit/styles.css?url'

type Landing = GalleryTuning['landing']

const { landing } = galleryTuning
const { visualDuration = 0.4, bounce = 0 } = landing.flight.type === 'spring' ? landing.flight : {}

// DialKit's spring control stops at a bounce of 0, and the flight is overdamped, so its spring
// is two sliders: its response and its damping ratio (1 less its bounce).
const landingControls = {
  flight: {
    response: [visualDuration, 0.05, 1, 0.005],
    damping: [1 - bounce, 0.5, 3, 0.05],
    spread: [landing.spread, 0, 0.9, 0.01],
  },
  /** How large the grid the photos land in is, against the tile. */
  scale: [landing.scale, 0.6, 1, 0.01],
  /** The share of its way the slowest photo has made when the spring on sets off. */
  springOnAt: [landing.start, 0.5, 0.999, 0.001],
  springOn: landing.motion,
  press: landing.press,
} satisfies DialConfig

/** DialKit's spring control can switch to an easing; the landing's springs stay springs. */
const asSpring = (motion: TransitionConfig) =>
  motion.type === 'spring' ? motion : spring(motion.duration)

/**
 * The See more close's landing, tuned live in DialKit's "See more close" panel: only on the dev
 * tools (gallery.tsx calls this only under `import.meta.env.DEV_TOOLS`, so production keeps
 * `galleryTuning.landing` and leaves DialKit out).
 */
export function useLandingDials(): Landing {
  const { flight, scale, springOnAt, springOn, press } = useDialKit(
    'See more close',
    landingControls,
  )
  return {
    flight: spring(flight.response, 1 - flight.damping),
    spread: flight.spread,
    start: springOnAt,
    scale,
    motion: asSpring(springOn),
    press: asSpring(press),
  }
}

/** DialKit's panel and its styles. dev.imomadjid.com is a production build, so it asks for it. */
export function LandingDialRoot() {
  return (
    <>
      <link rel="stylesheet" href={dialkitCss} precedence="default" />
      <DialRoot theme={useTheme()} defaultOpen={false} productionEnabled />
    </>
  )
}
