import { easing } from '#/lib/transition'

// The Sunlit scene's settings. The capture pages (/dev/og, /dev/story) start from these and
// override a few, and their query overrides (src/dev/scene-tuning.ts) tune them further.
export const defaultAmbientSettings = {
  light: {
    angle: -28,
    intensity: 0.7,
    warmth: 0.55,
    softness: 0.65,
    progressiveSoftness: 3,
    beamWidth: 0.32,
    pointerInfluence: 0.9,
  },
  blinds: {
    opening: 0.76,
    spacing: 0.12,
    railWidth: 0.018,
    distance: 0.25,
  },
  // Whether the light falls on the page's content too, as if it were printed on the wall.
  content: {
    lit: true,
  },
  // The tilt wand's distance from the wall, which sets how far its shadow falls.
  wand: {
    depth: 0.09,
  },
  // Glass panes standing off the wall (the Doohickeys cards, src/components/use-glass-panes.ts):
  // the light falls on their fronts shifted toward the sun by their depth, they cast a soft-edged
  // shadow with a glow inside, and their rounded edges turn toward and away from the
  // sun and glint. Lengths are CSS px. Checked against a ray-traced reference of the same scene
  // (DESIGN.md's Glass in the light); the dev tools' "Glass light" panel tunes them live.
  glass: {
    // How far the panes stand off the wall.
    depth: 28,
    // The share of the light they let through, onto the wall behind (their shadow), by theme:
    // the static glass scatters back as much as its fill's white (0.5 light, 0.13 dark) and, in
    // dark, the card's black shade over its fill (glass-card) takes 54% of the rest.
    transmission: { light: 0.5, dark: 0.4 },
    // The share of a pane's brightness that is its own lit front, by theme; the rest is the wall
    // seen through it. Light glass is half white fill (0.5) over the #fafafa wall (0.48 of it), so
    // 0.51; dark glass is 0.13 white over the #171717 wall (0.008 linear), both under 54% black,
    // so 0.058 of face to 0.003 of wall, 0.95. Not 1 - transmission: that is the light through it,
    // this is the look.
    surfaceShare: { light: 0.51, dark: 0.95 },
    // How far the frost spreads the wall seen through a pane.
    frost: 20,
    // How far light scattered inside a pane softens the pattern on its front.
    scatter: 3,
    // The width of a pane's rounded edge, a quarter circle, as the glass's edge shine draws it.
    bevel: 3,
    // The edge's glint off the sun: 1 is glass's own reflectance (4% head on).
    glint: 1,
    // How far the light a pane lets through spreads, per px of depth.
    shadowSpread: 0.6,
    // The least half-width of a pane's shadow's edge. At its depth the sun would draw it crisp
    // (a px or two), harder than the leaves' and slats', which the scene softens on purpose.
    shadowEdge: 16,
  },
  foliage: {
    movement: 0.7,
    speed: 1,
    density: 0.9,
    depth: 0.4,
    scale: 1,
  },
  // Pointer gusts swing the branches and make the leaves near the stroke flicker.
  breeze: {
    strength: 0.7,
    recovery: 1.3,
    rustle: 0.7,
  },
  // Phone tilt turns the room against the sun. Range is the most it turns, in degrees.
  phoneTilt: {
    influence: 0.15,
    range: 3,
    recenter: 3,
    wandSwing: 1,
  },
  transition: {
    dawnEntrance: easing(3.2, [0.3, 0, 0.2, 1]),
    duskEntrance: easing(3.6, [0.25, 0, 0.3, 1]),
    sunsetMotion: easing(1.7, [0.32, 0, 0.16, 1]),
    sunriseMotion: easing(1.4, [0.16, 1, 0.3, 1]),
  },
}

export type AmbientSettings = typeof defaultAmbientSettings
