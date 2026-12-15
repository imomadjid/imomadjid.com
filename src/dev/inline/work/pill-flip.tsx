import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { Chip, Chips } from './chips'
import { PillGlass, PillLogo, companies, mono, useCalm, useMono } from './shared'
import type { CompanyKey } from './shared'

// Each pill has a back: hover or focus flips it over, split-flap style, to the role Imo held
// there. DocDraft flips once by itself as a hint that the pills have backs.

const roles = {
  docdraft: { role: 'Software engineer', when: 'now', years: '[years]', live: true },
  meetingAi: { role: 'UX engineer', when: 'before', years: '[years]', live: false },
  apple: { role: 'Selected', when: '', years: '[year]', live: false },
} satisfies Record<CompanyKey, { role: string; when: string; years: string; live: boolean }>

const face = tw(
  'relative isolate col-start-1 row-start-1 block h-7 rounded-full px-2.5 py-1.5 text-center [backface-visibility:hidden]',
)

function FlipPill({
  company,
  hint = false,
  dates,
}: {
  company: CompanyKey
  hint?: boolean
  dates: boolean
}) {
  const calm = useCalm()
  const [hover, setHover] = useState(false)
  const [hinting, setHinting] = useState(false)
  const [arrivals, setArrivals] = useState(0)
  const { role, when, years, live } = roles[company]
  const flipped = hover || hinting

  // The one-time hint: flip over at 1 s, hold 1.2 s, flip home.
  useEffect(() => {
    if (!hint) return
    const over = setTimeout(() => setHinting(true), 1000)
    const home = setTimeout(() => setHinting(false), 2200)
    return () => {
      clearTimeout(over)
      clearTimeout(home)
    }
  }, [hint])

  const label: ReactNode = dates ? years : when
  return (
    <a
      href={companies[company].href}
      className="group relative inline-grid leading-none whitespace-nowrap text-neutral-800 outline-none [perspective:400px] focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-200"
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => setHover(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setHover(false)}
      aria-label={`${companies[company].name}: ${role}${when ? `, ${when}` : ''}`}
    >
      <motion.span
        className="col-start-1 row-start-1 grid [transform-style:preserve-3d]"
        initial={false}
        animate={calm ? {} : { rotateX: flipped ? -180 : 0 }}
        transition={toMotion(swiftui.snappy)}
        onAnimationComplete={() => flipped && setArrivals((n) => n + 1)}
      >
        <span
          className={cn(
            face,
            calm && 'transition-opacity duration-200',
            calm && flipped && 'opacity-0',
          )}
        >
          <PillGlass />
          <PillLogo company={company} className="mr-1.5" />
          {company === 'apple' ? 'Apple Developer Academy' : companies[company].name}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            face,
            'text-[13px] leading-4 font-medium',
            calm ? 'transition-opacity duration-200' : '[transform:rotateX(180deg)]',
            calm && !flipped && 'opacity-0',
          )}
        >
          <PillGlass />
          {live && !dates && (
            <span
              key={arrivals}
              className="work-live-dot mr-1.5 inline-block size-[5px] rounded-full bg-[oklch(0.72_0.15_150)] align-[0.1em]"
            />
          )}
          {role}
          {label && (
            <span
              className={`${mono} ml-1.5 text-[11px] font-normal text-neutral-500 dark:text-neutral-400`}
            >
              {label}
            </span>
          )}
        </span>
      </motion.span>
    </a>
  )
}

export function PillFlip() {
  useMono()
  const [dates, setDates] = useState(false)
  return (
    <div>
      <div className="space-y-8">
        <Para>
          I’m a software engineer at <FlipPill company="docdraft" hint dates={dates} />, building
          experiences that help Americans through high-stress, anxious legal situations. Before
          that, I was a UX engineer at <FlipPill company="meetingAi" dates={dates} />, where I
          designed and built apps across web and mobile that use AI before, during, and after
          meetings.
        </Para>
        <Para>
          I was lucky enough to get selected for the <FlipPill company="apple" dates={dates} />,
          where I learned to build native experiences for the Apple ecosystem alongside world-class
          developers and mentors, in an environment even Steve Jobs would love.
        </Para>
      </div>
      <Chips>
        <Chip on={dates} onToggle={() => setDates((on) => !on)}>
          dates
        </Chip>
      </Chips>
    </div>
  )
}
