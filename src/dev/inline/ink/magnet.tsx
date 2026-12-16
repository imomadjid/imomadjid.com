import { loadCuts } from './google-cut'

// Fridge-magnet letters: moulded plastic drawn by one SVG filter over a letter in the plastic's
// colour. Light comes from the top left, as it does on a fridge door under a kitchen light.

/** The face the magnets are cut in (Corben Bold), and the size they are set at beside the text. */
export const MAGNET_FAMILY = 'ink Corben'
export const MAGNET_SIZE = 1.12

let cut: Promise<boolean> | undefined

/**
 * Loads the magnets' face for `text`, once. False if it didn't arrive: they keep the page's, and
 * the next to ask tries again.
 */
export function loadMagnetFace(text: string) {
  cut ??= loadCuts('family=Corben:wght@700', text, () => MAGNET_FAMILY)
    .then(
      (cuts) => cuts.length > 0,
      () => false,
    )
    .then((arrived) => {
      if (!arrived) cut = undefined
      return arrived
    })
  return cut
}

/** Corben Bold's advances, in em, so each magnet keeps its room before the face arrives. */
const advances = {
  p: 0.838,
  l: 0.5,
  a: 0.76,
  y: 0.806,
  i: 0.5,
  n: 0.96,
  g: 0.803,
  r: 0.659,
  o: 0.768,
  u: 0.948,
  d: 0.871,
}
const isCut = (char: string): char is keyof typeof advances => char in advances
export const magnetAdvance = (char: string) => (isCut(char) ? advances[char] : 0.8)

/** A tub of magnets' colours: saturated plastic, a touch brighter on the dark wall. */
export const magnetTones = {
  red: ['#e23a2e', '#ef4a3c'],
  yellow: ['#f5b915', '#f8c62a'],
  blue: ['#2f74e0', '#3d83f0'],
  green: ['#2da44e', '#35b55a'],
  orange: ['#f07f24', '#f58a2e'],
  purple: ['#8b54d6', '#9a63e6'],
  pink: ['#ea4c9a', '#f05aa6'],
} as const
export type MagnetTone = keyof typeof magnetTones

/**
 * The filter that turns a flat letter into a magnet, for letters about 18 px tall: a side wall in
 * a darker shade of the plastic, a rounded edge lit across it with a gloss line toward the light,
 * a dark seam where it meets the door and a soft shadow past that. On a 1x screen the lighting
 * speckles at this size, so `lit` false leaves the face flat and keeps the wall and shadows.
 */
export function MagnetFilter({ id, dark, lit }: { id: string; dark: boolean; lit: boolean }) {
  return (
    <svg aria-hidden="true" width={0} height={0} className="absolute">
      <filter id={id} x="-45%" y="-45%" width="200%" height="230%" colorInterpolationFilters="sRGB">
        <feColorMatrix
          in="SourceGraphic"
          type="matrix"
          values=".62 0 0 0 0  0 .62 0 0 0  0 0 .66 0 0  0 0 0 1 0"
          result="shade"
        />
        <feOffset in="shade" dx={0.4} dy={0.48} result="wall1" />
        <feOffset in="shade" dx={0.8} dy={0.96} result="wall2" />
        <feOffset in="shade" dx={1.2} dy={1.44} result="wall3" />
        <feMerge result="wall">
          <feMergeNode in="wall3" />
          <feMergeNode in="wall2" />
          <feMergeNode in="wall1" />
        </feMerge>
        <feGaussianBlur in="SourceAlpha" stdDeviation={0.44} result="bump" />
        <feDiffuseLighting
          in="bump"
          surfaceScale={1.66}
          diffuseConstant={1.22}
          lightingColor="#fff"
          result="diffuse"
        >
          <feDistantLight azimuth={235} elevation={55} />
        </feDiffuseLighting>
        {/* The plastic times the light, over a share of its own colour: the edge turned from the
            light is a deep shade of the plastic, never black. */}
        <feComposite
          in="SourceGraphic"
          in2="diffuse"
          operator="arithmetic"
          k1={0.74}
          k2={0.32}
          k3={0}
          k4={0}
          result="shaded"
        />
        <feComposite in="shaded" in2="SourceAlpha" operator="in" result="face" />
        <feSpecularLighting
          in="bump"
          surfaceScale={1.66}
          specularConstant={0.85}
          specularExponent={26}
          lightingColor="#fff"
          result="specular"
        >
          <feDistantLight azimuth={235} elevation={48} />
        </feSpecularLighting>
        <feComposite in="specular" in2="SourceAlpha" operator="in" result="gloss" />
        <feGaussianBlur in="SourceAlpha" stdDeviation={0.4} />
        <feOffset dx={1.36} dy={1.76} result="seamShape" />
        <feFlood floodColor="#000" floodOpacity={dark ? 0.75 : 0.32} />
        <feComposite in2="seamShape" operator="in" result="seam" />
        <feGaussianBlur in="SourceAlpha" stdDeviation={1.76} />
        <feOffset dx={2.1} dy={3.2} result="castShape" />
        <feFlood floodColor="#000" floodOpacity={dark ? 0.6 : 0.2} />
        <feComposite in2="castShape" operator="in" result="cast" />
        <feMerge>
          <feMergeNode in="cast" />
          <feMergeNode in="seam" />
          <feMergeNode in="wall" />
          <feMergeNode in={lit ? 'face' : 'SourceGraphic'} />
          {lit && <feMergeNode in="gloss" />}
        </feMerge>
      </filter>
    </svg>
  )
}
