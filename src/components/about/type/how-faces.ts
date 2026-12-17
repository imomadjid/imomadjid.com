import type { CSSProperties } from 'react'

import { loadFace } from '#/lib/about/fonts'
import type { LazyFace } from '#/lib/about/fonts'

import { alloEx } from './faces'

// The eight faces the picker on “how” rolls through (./figma-how.tsx), each a subset of the
// glyphs of “how” under public/fonts/<family>/. Only the one “how” rests in is in the stylesheet
// (./type.css); the rest, and the tab's face, are registered on the first hover, focus or press.

/** A cut of a face: its weight, and `i` when slanted. */
type Cut = '400' | '400i' | '700' | '700i'

export type Face = {
  /** Its family's name, as the tab gives it before the style. */
  name: string
  family: string
  /** Its weight, and its bold one if it has one. */
  weights: [number, number?]
  /** Whether it has an upright style. */
  upright: boolean
  /**
   * Its slanted style as a `font-style`, if it has one, and what the tab calls it; `lean` slants
   * a face with no slanted cut by that many degrees itself. A browser's own oblique is no use
   * there: neither Safari nor Chromium synthesizes one for Allo, so `oblique 10deg` stood upright.
   */
  slant?: { style: string; called: string; lean?: number }
  /**
   * “how”'s width in em in each cut it has, measured in Chromium at 16 px with the hosted
   * subsets. Fixed, not measured on the page, so the word's place holds before the faces have
   * loaded (they load only on first use) and nothing shifts when they do. Measure again after
   * changing a face's file or its `font-size-adjust`.
   */
  widths: Partial<Record<Cut, number>>
}

const italic = { style: 'italic', called: 'Italic' }

export const faces: Face[] = [
  {
    name: 'Averia Serif Libre',
    family: "'About Averia Serif Libre'",
    weights: [400, 700],
    upright: true,
    slant: italic,
    widths: { 400: 2.2568, '400i': 2.1455, 700: 2.291, '700i': 2.1563 },
  },
  // Pinned at its soft, wonky setting (SOFT 100, WONK 1) when it was cut down.
  {
    name: 'Fraunces',
    family: "'About Fraunces'",
    weights: [400, 700],
    upright: true,
    slant: italic,
    widths: { 400: 2.2773, '400i': 2.1514, 700: 2.4268, '700i': 2.375 },
  },
  {
    name: 'Instrument Serif',
    family: "'About Instrument Serif'",
    weights: [400],
    upright: true,
    slant: italic,
    widths: { 400: 1.5713, '400i': 1.6035 },
  },
  // Only its bold slanted cut is hosted, so it has no upright and no regular.
  {
    name: 'Avara',
    family: "'About Avara'",
    weights: [700],
    upright: false,
    slant: italic,
    widths: { '700i': 2.2656 },
  },
  {
    name: 'Corben',
    family: "'About Corben'",
    weights: [400, 700],
    upright: true,
    widths: { 400: 2.3545, 700: 2.3301 },
  },
  {
    name: 'Katagami Serif',
    family: "'About Katagami Serif'",
    weights: [400, 700],
    upright: true,
    widths: { 400: 2.0781, 700: 2.2061 },
  },
  {
    name: 'kaeru kaeru',
    family: "'About kaeru kaeru'",
    weights: [400],
    upright: true,
    widths: { 400: 1.8965 },
  },
  // The paragraph's own face has no italic and no slant axis: it is leaned as an oblique.
  {
    name: 'Allo',
    family: "'Allo'",
    weights: [400, 700],
    upright: true,
    slant: { style: 'oblique', called: 'Oblique', lean: 10 },
    widths: { 400: 1.9365, '400i': 1.9365, 700: 2.0215, '700i': 2.0215 },
  },
]

/** Whether `face` can be set either way, upright or slanted. */
export const slants = (face: Face) => face.upright && face.slant !== undefined

/** The face's name with its style, as Figma's style picker gives it. */
export const nameOf = (face: Face, weight: number, slanted: boolean) => {
  const style = [weight >= 700 && 'Bold', slanted && face.slant?.called].filter(Boolean)
  return `${face.name}${style.length > 0 ? ` ${style.join(' ')}` : ''}`
}

export const faceStyle = (face: Face, weight: number, slanted: boolean): CSSProperties => {
  const lean = slanted ? face.slant?.lean : undefined
  const style: CSSProperties = {
    fontFamily: face.family,
    fontStyle: slanted && !lean ? face.slant?.style : 'normal',
    fontWeight: weight,
    fontSizeAdjust: alloEx,
  }
  if (lean) {
    // Leaned about the foot of the letter, as an oblique leans from its baseline.
    style.transform = `skewX(-${lean}deg)`
    style.transformOrigin = '50% 80%'
  }
  return style
}

/** “how”'s width in em in this cut: the frame hugs it. */
export const widthOf = (face: Face, weight: number, slanted: boolean) =>
  face.widths[`${weight >= 700 ? 700 : 400}${slanted ? 'i' : ''}`] ?? 0

/** The word's place in the sentence: as wide as its widest cut, rounded up to the pixel. */
export const placeWidth = `${Math.ceil(Math.max(...faces.flatMap((face) => Object.values(face.widths))) * 16) / 16}em`

const file = (folder: string, name: string) => `/fonts/${folder}/${name}-subset.woff2`
const style = (weight: string, slanted = false): FontFaceDescriptors => ({
  weight,
  style: slanted ? 'italic' : 'normal',
  display: 'swap',
})

const lazyFaces: LazyFace[] = [
  {
    family: 'About Averia Serif Libre',
    url: file('averia-serif-libre', 'averia-regular'),
    descriptors: style('400'),
  },
  {
    family: 'About Averia Serif Libre',
    url: file('averia-serif-libre', 'averia-bold'),
    descriptors: style('700'),
  },
  {
    family: 'About Averia Serif Libre',
    url: file('averia-serif-libre', 'averia-bold-italic'),
    descriptors: style('700', true),
  },
  {
    family: 'About Fraunces',
    url: file('fraunces', 'fraunces-regular'),
    descriptors: style('400'),
  },
  { family: 'About Fraunces', url: file('fraunces', 'fraunces-bold'), descriptors: style('700') },
  {
    family: 'About Fraunces',
    url: file('fraunces', 'fraunces-italic'),
    descriptors: style('400', true),
  },
  {
    family: 'About Fraunces',
    url: file('fraunces', 'fraunces-bold-italic'),
    descriptors: style('700', true),
  },
  {
    family: 'About Avara',
    url: file('avara', 'avara-bold-italic'),
    descriptors: style('700', true),
  },
  { family: 'About Corben', url: file('corben', 'corben-regular'), descriptors: style('400') },
  { family: 'About Corben', url: file('corben', 'corben-bold'), descriptors: style('700') },
  {
    family: 'About Katagami Serif',
    url: file('katagami-serif', 'katagami-serif-regular'),
    descriptors: style('400'),
  },
  {
    family: 'About Katagami Serif',
    url: file('katagami-serif', 'katagami-serif-bold'),
    descriptors: style('700'),
  },
  {
    family: 'About kaeru kaeru',
    url: file('kaeru-kaeru', 'kaeru-kaeru'),
    descriptors: style('400'),
  },
  // The tab's lettering: the faces' names, and nothing else.
  {
    family: 'About Departure Mono',
    url: file('departure-mono', 'departure-mono'),
    descriptors: style('400'),
  },
]

/** Registers and loads the picker's faces, once, the first time anyone reaches for it. */
export function loadPickerFaces() {
  for (const face of lazyFaces) void loadFace(face)
}
