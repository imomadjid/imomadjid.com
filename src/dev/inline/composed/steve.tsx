import { useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'

import { SteveName } from '../concepts/type-b'
import { labAsset, useFontFace } from '../kit'
import { LAND_AT } from '../type/shared'

// Steve Jobs in Apple's old serif (type-steve-1984), as his name and his phrase alone: the
// concept's own component holds its whole paragraph, so these are its two parts, the name the
// concept's own and the phrase set as the concept sets it.

const serifRegular = {
  style: 'normal',
  weight: '400',
  display: 'swap',
} satisfies FontFaceDescriptors
const serifItalic = {
  style: 'italic',
  weight: '400',
  display: 'swap',
} satisfies FontFaceDescriptors
/** Instrument Serif beside Allo, sized so the x-heights agree: the concept's setting. */
const serif = {
  fontFamily: "'Type B Serif', 'Instrument Serif', serif",
  fontSize: '1.24em',
  lineHeight: 1,
} as const

const useSerif = () => {
  useFontFace('Type B Serif', labAsset('fonts/instrument-serif-regular.woff2'), serifRegular)
  useFontFace('Type B Serif', labAsset('fonts/instrument-serif-italic.woff2'), serifItalic)
}

/** His name: the glasses, the serif pulled tight, and the six colours under it. */
export function SteveJobs() {
  useSerif()
  const reduced = useReducedMotion()
  const [landed, setLanded] = useState(false)

  // With reduced motion the glasses, the tight setting and the colours are there at once.
  useEffect(() => {
    const timer = window.setTimeout(() => setLanded(true), reduced ? 0 : LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])

  return <SteveName landed={landed} />
}

/** His words, in the face his name is in. */
export function InsanelyGreat() {
  useSerif()
  return (
    <span
      className="text-neutral-900 italic dark:text-neutral-100"
      style={{ ...serif, letterSpacing: '-0.012em' }}
    >
      “insanely great.”
    </span>
  )
}
