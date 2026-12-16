import { loadCuts } from './google-cut'

// The faces "messy" is set in: one or two of each kind of type, as unlike each other as type
// gets, each cut down to the word's four letters and registered as `ink <family>`.

export type Letter = 'm' | 'e' | 's' | 'y'

export type Face = {
  /** What kind of type it is: no two letters of a word share one. */
  kind: string
  family: string
  weight: number
  italic: boolean
  /** The font size, in em, at which its x-height is the page face's. */
  scale: number
  /** How wide each letter's ink is at that size, in em. */
  ink: Record<Letter, number>
  /** How far the middle of that ink is from the middle of the letter's advance, in em. */
  shift: Record<Letter, number>
}

// kind, family, weight, italic, scale, then the ink's width and shift for m, e, s and y. Measured in
// Chrome with measureText at 100 px: the scale is Allo's "e" over the face's.
// prettier-ignore
const table = [
  ['mono', 'Space Mono', 400, true, 1.02, 0.592, 0.004, 0.51, -0.027, 0.469, -0.006, 0.581, 0.009],
  ['mono', 'Space Mono', 700, false, 1.02, 0.561, -0.001, 0.52, -0.001, 0.449, 0.004, 0.479, -0.001],
  ['sans', 'Poppins', 300, false, 0.929, 0.808, 0.004, 0.502, -0.001, 0.39, -0.005, 0.483, -0.002],
  ['sans', 'Poppins', 900, true, 0.897, 0.942, -0.012, 0.538, 0.002, 0.484, -0.017, 0.682, 0.019],
  ['serif', 'EB Garamond', 500, true, 1.209, 0.87, 0.01, 0.435, 0.015, 0.411, -0.006, 0.653, -0.068],
  ['serif', 'EB Garamond', 800, false, 1.182, 0.922, 0.004, 0.449, -0.002, 0.39, 0.001, 0.591, 0.005],
  ['didone', 'Playfair Display', 900, true, 0.963, 0.828, -0.013, 0.501, 0.002, 0.462, -0.013, 0.597, -0.069],
  ['didone', 'Playfair Display', 400, false, 0.981, 0.844, 0.006, 0.422, 0.002, 0.343, 0.001, 0.5, -0.007],
  ['slab', 'Alfa Slab One', 400, false, 0.912, 0.93, -0.001, 0.529, 0.003, 0.456, 0, 0.556, -0.001],
  ['slab', 'Zilla Slab', 300, true, 1.13, 0.825, 0.004, 0.418, -0.003, 0.384, -0.018, 0.497, -0.003],
  ['blackletter', 'UnifrakturCook', 700, false, 0.981, 0.608, 0, 0.363, 0.001, 0.412, 0.001, 0.451, 0.002],
  ['blackletter', 'Pirata One', 400, false, 0.912, 0.584, 0, 0.301, 0.002, 0.31, -0.002, 0.356, -0.019],
  ['handwriting', 'Caveat', 700, false, 1.3, 0.741, 0.105, 0.429, 0.114, 0.468, 0.111, 0.663, 0.006],
  ['handwriting', 'Gochi Hand', 400, false, 1.368, 0.903, 0.007, 0.711, 0.016, 0.52, 0.035, 0.657, -0.008],
  ['script', 'Pacifico', 400, false, 1.106, 0.73, 0.015, 0.453, 0.033, 0.453, -0.013, 0.498, -0.011],
  ['brush', 'Caveat Brush', 400, false, 1.182, 0.579, 0.001, 0.366, 0.006, 0.319, 0.006, 0.378, -0.007],
  ['pixel', 'Pixelify Sans', 600, false, 1.106, 0.73, 0.003, 0.531, 0.002, 0.531, 0.002, 0.531, 0.002],
  ['stencil', 'Stardos Stencil', 700, false, 1.02, 0.826, -0.002, 0.469, -0.006, 0.408, 0.006, 0.551, 0.005],
  ['stencil', 'Saira Stencil One', 400, false, 1, 0.75, -0.003, 0.48, 0.002, 0.44, 0.001, 0.49, 0.001],
  ['typewriter', 'Special Elite', 400, false, 1.04, 0.624, 0.009, 0.489, 0.003, 0.468, 0.005, 0.624, 0.004],
  ['typewriter', 'Courier Prime', 700, true, 1.106, 0.641, 0.011, 0.531, 0, 0.553, 0, 0.697, 0.006],
  ['display', 'Shrikhand', 400, false, 0.963, 1.04, -0.033, 0.549, 0.014, 0.597, -0.006, 0.684, -0.034],
  ['condensed', 'Anton', 400, false, 0.693, 0.485, 0.001, 0.305, -0.003, 0.312, -0.002, 0.319, 0],
  ['condensed', 'Barlow Condensed', 300, true, 1, 0.55, 0.004, 0.33, 0.011, 0.32, 0.014, 0.38, 0.009],
  ['rounded', 'Fredoka', 700, false, 1.02, 0.765, -0.001, 0.52, -0.003, 0.449, 0.002, 0.592, 0.002],
  ['rounded', 'Chewy', 400, false, 0.881, 0.537, -0.003, 0.379, 0.001, 0.3, -0.011, 0.423, -0.008],
] as const

export const faces: readonly Face[] = table.map(
  ([kind, family, weight, italic, scale, m, mShift, e, eShift, s, sShift, y, yShift]) => ({
    kind,
    family,
    weight,
    italic,
    scale,
    ink: { m, e, s, y },
    shift: { m: mShift, e: eShift, s: sShift, y: yShift },
  }),
)

/** The name a family's cut file is registered under. */
const named = (family: string) => `ink ${family}`
export const faceFamily = (face: Face) => named(face.family)

/** Google's css2 query for every face, a family at a time, its styles in the order it asks for. */
function query() {
  const families = new Map<string, Face[]>()
  for (const face of faces) families.set(face.family, [...(families.get(face.family) ?? []), face])
  return [...families]
    .map(([family, styles]) => {
      const name = family.replaceAll(' ', '+')
      if (styles.every((face) => !face.italic && face.weight === 400)) return `family=${name}`
      const tuples = styles
        .map((face) => [face.italic ? 1 : 0, face.weight] as const)
        .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      return styles.some((face) => face.italic)
        ? `family=${name}:ital,wght@${tuples.map((tuple) => tuple.join(',')).join(';')}`
        : `family=${name}:wght@${tuples.map(([, weight]) => weight).join(';')}`
    })
    .join('&')
}

let loading: Promise<readonly Face[]> | undefined

/**
 * Loads every face once, however often it is asked, and answers with the ones that arrived (none
 * offline: the word then stays in the page's face, and the next to ask tries again).
 */
export function loadFaces(text: string): Promise<readonly Face[]> {
  loading ??= loadCuts(query(), text, ({ family }) => named(family))
    .then(
      (cuts) =>
        faces.filter((face) =>
          cuts.some(
            (cut) =>
              cut.family === face.family &&
              cut.weight === face.weight &&
              cut.italic === face.italic,
          ),
        ),
      (): Face[] => [],
    )
    .then((arrived) => {
      if (arrived.length === 0) loading = undefined
      return arrived
    })
  return loading
}
