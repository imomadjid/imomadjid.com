import { play } from 'cuelume'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { surfaceClasses } from '#/lib/surface-classes'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para } from '../kit'
import { Pill, PillLogo, useCalm } from './shared'
import type { CompanyKey } from './shared'

// Three favicons after “design engineer”, stacked like avatars, back the claim up. Hover fans
// them; click one to jump to its pill in the paragraphs below.

const order: CompanyKey[] = ['docdraft', 'meetingAi', 'apple']
const tips = {
  docdraft: 'DocDraft',
  meetingAi: 'Meeting.ai',
  apple: 'Apple Developer Academy',
} satisfies Record<CompanyKey, string>

const TIGHT = -9
const FANNED = -3

function Stack({ onPick }: { onPick: (company: CompanyKey) => void }) {
  const calm = useCalm()
  const [fanned, setFanned] = useState(false)
  const [hinting, setHinting] = useState(false)
  const [tip, setTip] = useState<CompanyKey | null>(null)
  const tipTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const open = fanned || hinting

  // A one-time fan at 1.2 s, so the stack shows it opens.
  useEffect(() => {
    if (calm) return
    const out = setTimeout(() => setHinting(true), 1200)
    const back = setTimeout(() => setHinting(false), 1650)
    return () => {
      clearTimeout(out)
      clearTimeout(back)
    }
  }, [calm])
  useEffect(() => () => clearTimeout(tipTimer.current), [])

  const enterTile = (company: CompanyKey) => {
    clearTimeout(tipTimer.current)
    if (tip) setTip(company)
    else tipTimer.current = setTimeout(() => setTip(company), 300)
  }

  return (
    <span
      className="relative ml-1 inline-flex align-[-2px]"
      onPointerEnter={(event) => event.pointerType === 'mouse' && setFanned(true)}
      onPointerLeave={() => {
        setFanned(false)
        clearTimeout(tipTimer.current)
        setTip(null)
      }}
    >
      {order.map((company, index) => (
        <motion.button
          key={company}
          type="button"
          aria-label={`${tips[company]}: show it below`}
          className={cn(
            'work-tile relative flex size-[14px] cursor-pointer items-center justify-center rounded-[3.5px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
            index < order.length - 1 && 'work-tile-cut',
          )}
          style={{ zIndex: order.length - index }}
          initial={false}
          animate={{
            marginLeft: index === 0 ? 0 : open ? FANNED : TIGHT,
            y: tip === company ? -2 : 0,
          }}
          transition={
            calm
              ? { duration: 0 }
              : {
                  ...toMotion(swiftui.snappy),
                  marginLeft: {
                    ...toMotion(swiftui.snappy),
                    delay: index * (hinting ? 0.04 : 0.03),
                  },
                }
          }
          onPointerEnter={() => enterTile(company)}
          onFocus={() => {
            setFanned(true)
            setTip(company)
          }}
          onBlur={() => {
            setFanned(false)
            setTip(null)
          }}
          onClick={() => {
            play('select')
            onPick(company)
          }}
        >
          <PillLogo company={company} className="size-[10px] align-baseline" />
          {tip === company && (
            <span
              role="tooltip"
              className={cn(
                'pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-30 -translate-x-1/2 rounded-md px-1.5 py-0.5 text-[11px] leading-4 whitespace-nowrap text-neutral-700 dark:text-neutral-200',
                surfaceClasses(3),
              )}
            >
              {tips[company]}
            </span>
          )}
        </motion.button>
      ))}
    </span>
  )
}

export function ProofStack() {
  const [wash, setWash] = useState<{ company: CompanyKey; take: number } | null>(null)
  const docdraftPill = useRef<HTMLAnchorElement>(null)
  const meetingAiPill = useRef<HTMLAnchorElement>(null)
  const applePill = useRef<HTMLAnchorElement>(null)
  const pick = (company: CompanyKey) => {
    const pill = { docdraft: docdraftPill, meetingAi: meetingAiPill, apple: applePill }[company]
    pill.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    setWash((last) => ({ company, take: (last?.take ?? 0) + 1 }))
  }
  const washLayer = (company: CompanyKey) =>
    wash?.company === company ? (
      <span
        key={wash.take}
        aria-hidden="true"
        className="work-wash absolute inset-0 rounded-[inherit]"
      />
    ) : null

  return (
    <div className="space-y-8">
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
        of tech we’re in, I like to think my love for design, engineering, and product makes me
        worthy of being called a design engineer
        <Stack onPick={pick} />.
      </Lead>
      <Para>
        I’m a software engineer at{' '}
        <Pill ref={docdraftPill} company="docdraft" layers={washLayer('docdraft')} />, building
        experiences that help Americans through high-stress, anxious legal situations. Before that,
        I was a UX engineer at{' '}
        <Pill ref={meetingAiPill} company="meetingAi" layers={washLayer('meetingAi')} />, where I
        designed and built apps across web and mobile that use AI before, during, and after
        meetings.
      </Para>
      <Para>
        I was lucky enough to get selected for the{' '}
        <Pill ref={applePill} company="apple" layers={washLayer('apple')} />, where I learned to
        build native experiences for the Apple ecosystem alongside world-class developers and
        mentors, in an environment even Steve Jobs would love.
      </Para>
    </div>
  )
}
