import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { cssSpring, cssTransition } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

// Steve Jobs in Apple's old serif: his round glasses lead his name as a small line icon, and the
// name and his phrase are set in Instrument Serif, the open face nearest Apple Garamond, the
// name over Apple's six colours. As the name comes into focus the glasses drop onto the line, the
// name pulls tight as the old ads set it, and the colours draw in. Hover pushes the glasses up
// the nose and thickens the colours.

/** Instrument Serif beside Allo, sized so the x-heights agree. */
const serif: CSSProperties = {
  fontFamily: "'About Instrument Serif', Georgia, serif",
  fontSize: '1.24em',
  lineHeight: 1,
}
const tight = '-0.022em'
const loose = '0.012em'
/** Apple's six colours, in the order the old logo stacks them. */
const sixColours = ['#61bb46', '#fdb827', '#f5821f', '#e03a3e', '#963d97', '#009ddc']

const smooth = cssSpring(swiftui.smooth)
const bouncy = cssSpring(swiftui.bouncy)
const tighten = cssTransition('letter-spacing', smooth)
const drop = ['opacity', 'translate', 'rotate'].map((prop) => cssTransition(prop, bouncy)).join()

/**
 * Steve Jobs's round rimless glasses as a line icon, drawn for this in Tabler's manner (a 24 unit
 * grid, a 2 unit stroke, round caps and joins, no fill) but not one of Tabler's: two round
 * lenses, the high arched bridge between them and the stub of an end piece either side. Only the
 * rows it draws in are shown (6 to 20), so a lens is as tall as the x-height and stands on the
 * baseline, as an “o” would.
 */
function Glasses() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 6 24 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block h-[0.758em] w-[1.3em] overflow-visible align-[-0.108em]"
    >
      <circle cx="6.5" cy="13" r="4" />
      <circle cx="17.5" cy="13" r="4" />
      <path d="M10 11c.9-1.5 3.1-1.5 4 0" />
      <path d="M2.6 12.2H1.5" />
      <path d="M21.4 12.2h1.1" />
    </svg>
  )
}

/** His name: the glasses, the serif pulled tight, and the six colours under it. */
export function SteveJobs() {
  const name = useRef<HTMLSpanElement>(null)
  const calm = useCalm()
  const canHover = useCanHover()
  const inFocus = useInFocus(name)
  const [hot, setHot] = useState(false)
  // With reduced motion the glasses, the tight setting and the colours are there at once.
  const landed = calm || inFocus

  return (
    <span
      ref={name}
      className="relative inline-block whitespace-nowrap text-neutral-900 dark:text-neutral-100"
      onPointerEnter={(event) => {
        if (!calm && canHover && event.pointerType === 'mouse') setHot(true)
      }}
      onPointerLeave={() => setHot(false)}
    >
      {/* The glasses are let go onto the line; hover pushes them up the nose. */}
      <span
        aria-hidden="true"
        className="mr-[0.26em] inline-block origin-[80%_60%] motion-reduce:transition-none!"
        style={{
          opacity: landed ? 1 : 0,
          translate: `0 ${!landed ? '-0.45em' : hot ? '-0.1em' : '0em'}`,
          rotate: `${!landed ? -10 : hot ? -7 : 0}deg`,
          transition: drop,
        }}
      >
        <Glasses />
      </span>
      <span className="relative isolate inline-block" style={serif}>
        {/* The name's box, set tight, as it ends up. */}
        <span aria-hidden="true" className="invisible" style={{ letterSpacing: tight }}>
          Steve Jobs
        </span>
        {/* Laid over that box and centred on it: set loose, it reaches a little past both ends
            and pulls in, and nothing beside it moves. */}
        <span
          className="absolute inset-0 flex justify-center motion-reduce:transition-none!"
          style={{ letterSpacing: landed ? tight : loose, transition: tighten }}
        >
          Steve Jobs
        </span>
        {/* Behind the name, so the J's tail crosses the colours as it would an underline. Each
            band reaches a little under the next, so no seam shows between them. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-0.03em] -z-10 flex h-[0.1em]"
        >
          {sixColours.map((colour, index) => (
            <span
              key={colour}
              className="flex-1 origin-top-left first:rounded-l-full last:rounded-r-full motion-reduce:transition-none!"
              style={{
                backgroundColor: colour,
                // Drawn in along the name as it lands; thickened by hover, band after band.
                transform: `scaleX(${!landed ? 0 : index < sixColours.length - 1 ? 1.1 : 1})`,
                scale: `1 ${hot ? 2 : 1}`,
                transition: `${cssTransition('transform', smooth)} ${(0.1 + 0.05 * index).toFixed(2)}s, ${cssTransition('scale', bouncy)} ${(0.03 * index).toFixed(2)}s`,
              }}
            />
          ))}
        </span>
      </span>
    </span>
  )
}

/** His words, in the face his name is in. */
export function InsanelyGreat() {
  return (
    <span
      className="text-neutral-900 italic dark:text-neutral-100"
      style={{ ...serif, letterSpacing: '-0.012em' }}
    >
      “insanely great.”
    </span>
  )
}
