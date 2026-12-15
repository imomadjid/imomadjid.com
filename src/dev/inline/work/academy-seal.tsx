import { play } from 'cuelume'
import { useId, useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { Chip, Chips } from './chips'
import { GrowLayer, Pill, companies, useCalm, useHoverCard } from './shared'

// Hovering the Academy pill raises an embossed paper seal above it, its ring lettered with the
// Academy's name, the Apple logo pressed into its middle. The ring turns once as it arrives.

const SIZE = 64
const R = 25.2

function Seal({ cohort, calm }: { cohort: boolean; calm: boolean }) {
  const id = useId()
  const ring = cohort
    ? 'APPLE DEVELOPER ACADEMY · [COHORT] · [YEAR] · '
    : 'APPLE DEVELOPER ACADEMY · SELECTED · '
  const circle = 2 * Math.PI * R
  return (
    <button
      type="button"
      aria-label="Apple Developer Academy seal"
      onClick={() => play('tap')}
      className="work-seal relative block size-full cursor-pointer rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <defs>
          <filter id={`${id}-emboss`} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="blur" />
            <feSpecularLighting
              in="blur"
              surfaceScale="2.4"
              specularConstant="0.75"
              specularExponent="16"
              lightingColor="#ffffff"
              result="light"
            >
              <fePointLight x="-24" y="-30" z="48" />
            </feSpecularLighting>
            <feComposite in="light" in2="SourceAlpha" operator="in" result="lit" />
            <feComposite
              in="SourceGraphic"
              in2="lit"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="0.55"
              k4="0"
            />
          </filter>
          <path id={`${id}-ring`} d={`M ${SIZE / 2} ${SIZE / 2 - R} a ${R} ${R} 0 1 1 -0.01 0`} />
        </defs>
        <g filter={`url(#${id}-emboss)`} className="work-seal-ink">
          {/* The raised rim and the ring that holds the lettering. */}
          <circle cx={32} cy={32} r={30.4} fill="none" strokeWidth={1.6} />
          <circle cx={32} cy={32} r={20.4} fill="none" strokeWidth={0.7} />
          <circle
            cx={32}
            cy={32}
            r={28.4}
            fill="none"
            strokeWidth={0.4}
            strokeDasharray="0.6 1.4"
          />
          <g
            className={cn('work-seal-turn', calm && 'work-seal-still')}
            style={{ transformOrigin: '32px 32px' }}
          >
            <text
              stroke="none"
              fontSize={6.1}
              fontWeight={600}
              letterSpacing="0.12em"
              dominantBaseline="central"
              textLength={circle - 2}
              lengthAdjust="spacing"
            >
              <textPath href={`#${id}-ring`}>{ring}</textPath>
            </text>
          </g>
        </g>
      </svg>
      {/* The Apple logo pressed into the paper. */}
      <span
        aria-hidden="true"
        className="work-seal-deboss absolute top-1/2 left-1/2 size-[18px] -translate-1/2"
      >
        <span
          className="work-seal-logo block size-full"
          style={{ maskImage: `url(${companies.apple.logo})` }}
        />
      </span>
    </button>
  )
}

export function AcademySeal() {
  const calm = useCalm()
  const frame = useRef<HTMLDivElement>(null)
  const hover = useHoverCard<'apple'>()
  const [cohort, setCohort] = useState(false)
  // Each open turns the ring afresh.
  const [take, setTake] = useState(0)
  const [wasOpen, setWasOpen] = useState(false)
  if (hover.open !== wasOpen) {
    setWasOpen(hover.open)
    if (hover.open) setTake(take + 1)
  }
  return (
    <div>
      <div ref={frame} className="relative">
        <Para>
          I was lucky enough to get selected for the{' '}
          <Pill company="apple" {...hover.anchor('apple')} />, where I learned to build native
          experiences for the Apple ecosystem alongside world-class developers and mentors, in an
          environment even Steve Jobs would love.
        </Para>
        <GrowLayer
          frame={frame}
          anchor={hover.anchorEl}
          open={hover.open}
          size={{ w: SIZE, h: SIZE }}
          radius={SIZE / 2}
          gap={10}
          contentFrom={0.45}
          className="work-seal-paper work-seal-shadow"
          cardProps={hover.card}
        >
          <Seal key={take} cohort={cohort} calm={calm} />
        </GrowLayer>
      </div>
      <Chips>
        <Chip on={cohort} onToggle={() => setCohort((on) => !on)}>
          cohort and year
        </Chip>
      </Chips>
    </div>
  )
}
