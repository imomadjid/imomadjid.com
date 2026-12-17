import type { SVGProps } from 'react'

import { type DuoIconProps, DuoIcon, body, stroke } from './duo-icon'

// Marks for the projects in the Random bullshit list that are drawn rather than taken from a
// project's own icon file. Lukis's keeps its own greys; the rest are drawn in currentColor.

type MarkProps = Omit<SVGProps<SVGSVGElement>, 'children'>

/**
 * Lukis's favicon (lukis.imomadjid.com/favicon.svg): a stamp-edged frame, its grey gradient and
 * inner highlight switching with the site's theme rather than the system's.
 */
export function LukisMark(props: MarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="-4 -9.5 53 53"
      fill="none"
      aria-hidden="true"
      {...props}
    >
      <g filter="url(#project-lukis-inner)" transform="rotate(-7 22.5 17)">
        <path
          d="M39 0C42.3137 0 45 2.68629 45 6C45 7.64073 44.3408 9.12714 43.2734 10.21C42.6611 10.8315 42.6611 12.1685 43.2734 12.79C44.3408 13.8729 45 15.3593 45 17C45 18.6407 44.3408 20.1271 43.2734 21.21C42.6611 21.8315 42.6611 23.1685 43.2734 23.79C44.3408 24.8729 45 26.3593 45 28C45 31.3137 42.3137 34 39 34C37.3593 34 35.8729 33.3408 34.79 32.2734C34.1685 31.6611 32.8315 31.6611 32.21 32.2734C31.1271 33.3408 29.6407 34 28 34C26.3593 34 24.8729 33.3408 23.79 32.2734C23.1685 31.6611 21.8315 31.6611 21.21 32.2734C20.1271 33.3408 18.6407 34 17 34C15.3593 34 13.8729 33.3408 12.79 32.2734C12.1685 31.6611 10.8315 31.6611 10.21 32.2734C9.12714 33.3408 7.64073 34 6 34C2.68629 34 0 31.3137 0 28C0 26.3592 0.65921 24.873 1.72656 23.79C2.33894 23.1686 2.33894 21.8314 1.72656 21.21C0.65921 20.127 0 18.6408 0 17C0 15.3592 0.65921 13.873 1.72656 12.79C2.33894 12.1686 2.33894 10.8314 1.72656 10.21C0.65921 9.12703 0 7.64076 0 6C0 2.68629 2.68629 0 6 0C7.64076 0 9.12703 0.65921 10.21 1.72656C10.8314 2.33894 12.1686 2.33894 12.79 1.72656C13.873 0.65921 15.3592 0 17 0C18.6408 0 20.127 0.65921 21.21 1.72656C21.8314 2.33894 23.1686 2.33894 23.79 1.72656C24.873 0.65921 26.3592 0 28 0C29.6408 0 31.127 0.65921 32.21 1.72656C32.8314 2.33894 34.1686 2.33894 34.79 1.72656C35.873 0.65921 37.3592 0 39 0ZM10 8C8.89543 8 8 8.89543 8 10V24C8 25.1046 8.89543 26 10 26H35C36.1046 26 37 25.1046 37 24V10C37 8.89543 36.1046 8 35 8H10Z"
          fill="url(#project-lukis-gradient)"
        />
      </g>
      <defs>
        <filter
          id="project-lukis-inner"
          x="0"
          y="0"
          width="45"
          height="34"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hard-alpha"
          />
          <feOffset in="hard-alpha" dy="1" result="offset" />
          <feComposite
            in="offset"
            in2="hard-alpha"
            operator="arithmetic"
            k2="-1"
            k3="1"
            result="edge"
          />
          <feFlood floodColor="white" className="[flood-opacity:0.3] dark:[flood-opacity:1]" />
          <feComposite in2="edge" operator="in" />
          <feBlend in2="SourceGraphic" />
        </filter>
        <linearGradient
          id="project-lukis-gradient"
          x1="22.5"
          y1="0"
          x2="22.5"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop className="[stop-color:#595959] dark:[stop-color:#dfdfdf]" />
          <stop offset="1" className="[stop-color:#000] dark:[stop-color:#a3a3a3]" />
        </linearGradient>
      </defs>
    </svg>
  )
}

// Silicon's chip, redrawn from the design system's cover: a rounded square with three pins a
// side, laid flat in isometric (turned 45° and squashed to 0.64 of its width), the pins at the
// cover's lighter tone.
const pinOffsets = [-2.4, 0, 2.4]
const sides = [0, 90, 180, 270]

export function SiliconMark(props: MarkProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="-9 -9 18 18" aria-hidden="true" {...props}>
      <g transform="scale(1.08 0.69) rotate(45)">
        <g opacity="0.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          {sides.map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              {pinOffsets.map((offset) => (
                <path key={offset} d={`M${offset} -6.8V-8.2`} />
              ))}
            </g>
          ))}
        </g>
        <rect
          x="-5.4"
          y="-5.4"
          width="10.8"
          height="10.8"
          rx="2.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </g>
    </svg>
  )
}

/**
 * antijank: a frame with an easing curve, and the one frame that left it. A red body under
 * near-black details, solid rather than tinted, in both themes.
 */
export function AntijankDuoIcon(props: DuoIconProps) {
  return (
    <DuoIcon {...props}>
      <rect x="2" y="2.75" width="14" height="12.5" rx="2" {...body} className="text-[#e5484d]" />
      <g className="text-neutral-950">
        <path d="M5 11.75C8.25 11.75 9.25 6.25 13 6.25" {...stroke} />
        <circle cx="11.75" cy="11.5" r="1.25" fill="currentColor" />
      </g>
    </DuoIcon>
  )
}

// Name a Woman's rings: the Venus symbol's and a magnifying glass's, linked as a chain's are.
// They cross at (12.25, 9 ± 4.437): at the top the Venus ring passes over, at the foot under.
const venus = { cx: 9, cy: 9 }
const lens = { cx: 15.5, cy: 9 }
const ringRadius = 5.5
const lineWidth = 1.75
const crossings = { top: { cx: 12.25, cy: 4.563 }, foot: { cx: 12.25, cy: 13.437 } }
// The ring underneath is cut by the ring on top's own outline, widened by this much a side, so
// the gap's edges follow the ring on top rather than rounding off.
const crossingGap = 0.9
// How far from a crossing that cut reaches: past the ring underneath, short of the other crossing.
const cutReach = 3.5

/** Name a Woman: the Venus symbol in outline, its ring linked through a magnifying glass's. */
export function NameAWomanMark(props: MarkProps) {
  const line = {
    stroke: 'currentColor',
    strokeWidth: lineWidth,
    strokeLinecap: 'round',
    fill: 'none',
  } as const
  const cut = {
    r: ringRadius,
    fill: 'none',
    stroke: 'black',
    strokeWidth: lineWidth + 2 * crossingGap,
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="1 0 24 24" aria-hidden="true" {...props}>
      <defs>
        <clipPath id="project-naw-foot">
          <circle {...crossings.foot} r={cutReach} />
        </clipPath>
        <clipPath id="project-naw-top">
          <circle {...crossings.top} r={cutReach} />
        </clipPath>
        {/* Each ring is cut where it passes under the other, along the other's outline. */}
        <mask id="project-naw-venus" maskUnits="userSpaceOnUse" x="0" y="0" width="26" height="24">
          <rect width="26" height="24" fill="white" />
          <circle {...lens} {...cut} clipPath="url(#project-naw-foot)" />
        </mask>
        <mask id="project-naw-lens" maskUnits="userSpaceOnUse" x="0" y="0" width="26" height="24">
          <rect width="26" height="24" fill="white" />
          <circle {...venus} {...cut} clipPath="url(#project-naw-top)" />
        </mask>
      </defs>
      <g mask="url(#project-naw-venus)">
        <circle {...venus} r={ringRadius} {...line} />
      </g>
      <path d="M9 14.5V21M6 18H12" {...line} />
      <g mask="url(#project-naw-lens)">
        <circle {...lens} r={ringRadius} {...line} />
      </g>
      <path d="M19.39 12.89L22.5 16" {...line} />
    </svg>
  )
}
