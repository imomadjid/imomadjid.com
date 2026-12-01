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
const stiffness = ((2 * Math.PI) / visualDuration) ** 2

// The flight opens in DialKit's Physics mode: the same spring as stiffness and damping at a mass
// of 1, which springOf reads exactly (damping ratio = damping / 2√stiffness). Its Time mode stops
// at a bounce of 0, so an overdamped flight can only be tried there.
const landingControls = {
  flight: {
    type: 'spring',
    stiffness: Math.round(stiffness),
    damping: Math.round(2 * (1 - bounce) * Math.sqrt(stiffness)),
    mass: 1,
  },
  /** How far the farthest photo trails the nearest, as a share of the flight's response. */
  spread: [landing.spread, 0, 0.9, 0.01],
  /** How large the grid the photos land in is, against the tile. */
  scale: [landing.scale, 0.6, 1, 0.01],
  /** The share of its way the slowest photo has made when the spring on sets off. */
  springOnAt: [landing.start, 0.5, 0.999, 0.001],
  springOn: landing.motion,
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
  const { flight, spread, scale, springOnAt, springOn } = useDialKit(
    'See more close',
    landingControls,
  )
  return {
    flight: asSpring(flight),
    spread,
    start: springOnAt,
    scale,
    motion: asSpring(springOn),
    press: landing.press,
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
