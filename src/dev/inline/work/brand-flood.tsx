import { play } from 'cuelume'
import { animate, motion, useMotionTemplate, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { PillGlass, PillLogo, companies, pillLink, useCalm } from './shared'
import type { CompanyKey } from './shared'

// Each pill carries its brand's colour. Hover floods it out of the logo as a circle, the label
// turning white as the colour passes under it; leaving drains it back. The Academy's pill takes
// no fill: a hairline ring in the six classic Apple stripes sweeps once around its rim.

const tints = {
  docdraft: '#0791FF',
  meetingAi: '#1a6fe6',
  apple: null,
} satisfies Record<CompanyKey, string | null>

// The logo's centre in the pill: 10px padding and half a 16px logo.
const ORIGIN_X = 18

function FloodPill({ company }: { company: CompanyKey }) {
  const calm = useCalm()
  const link = useRef<HTMLAnchorElement>(null)
  const [on, setOn] = useState(false)
  const radius = useMotionValue(0)
  const clip = useMotionTemplate`circle(${radius}px at ${ORIGIN_X}px 50%)`
  const tint = tints[company]
  const label = company === 'apple' ? 'Apple Developer Academy' : companies[company].name

  useEffect(() => {
    if (!tint) return
    const el = link.current
    // Far enough to cover the pill's farthest corner from the logo.
    const full = el ? Math.hypot(el.offsetWidth - ORIGIN_X, el.offsetHeight / 2) + 2 : 240
    const target = on ? full : 0
    if (calm) {
      radius.set(target)
      return
    }
    const controls = animate(radius, target, toMotion(swiftui.smooth))
    return () => controls.stop()
  }, [on, tint, calm, radius])

  return (
    <a
      ref={link}
      href={companies[company].href}
      className={cn(pillLink, 'hover:text-neutral-800 dark:hover:text-neutral-200')}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOn(true)}
      onPointerLeave={() => setOn(false)}
      onFocus={(event) => setOn(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setOn(false)}
      onPointerDown={() => play('tap')}
    >
      <PillGlass />
      {company === 'apple' && (
        <span
          aria-hidden="true"
          className={cn('work-stripes absolute inset-0 rounded-[inherit]', on && 'work-stripes-on')}
        />
      )}
      <PillLogo company={company} className="mr-1.5" />
      {label}
      {tint && (
        <motion.span
          aria-hidden="true"
          className="work-flood absolute inset-0 rounded-[inherit] px-2.5 py-1.5 text-white"
          style={{ clipPath: clip, background: tint }}
        >
          {/* DocDraft's mark turns white; Meeting.ai's is a filled tile, so it keeps its own. */}
          <PillLogo
            company={company}
            className={cn(
              'mr-1.5',
              company === 'docdraft' ? 'brightness-0 invert' : 'rounded-[4px] ring-1 ring-white/60',
            )}
          />
          {label}
        </motion.span>
      )}
    </a>
  )
}

export function BrandFlood() {
  return (
    <div className="space-y-8">
      <Para>
        I’m a software engineer at <FloodPill company="docdraft" />, building experiences that help
        Americans through high-stress, anxious legal situations. Before that, I was a UX engineer at{' '}
        <FloodPill company="meetingAi" />, where I designed and built apps across web and mobile
        that use AI before, during, and after meetings.
      </Para>
      <Para>
        I was lucky enough to get selected for the <FloodPill company="apple" />, where I learned to
        build native experiences for the Apple ecosystem alongside world-class developers and
        mentors, in an environment even Steve Jobs would love.
      </Para>
    </div>
  )
}
