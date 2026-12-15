import { useRef } from 'react'

import { Para } from '../kit'
import { GrowCard, Pill, companies, mono, useHoverCard, useMono } from './shared'
import type { CompanyKey } from './shared'

// Hovering a pill grows a little browser window out of it: an address bar, a screenshot slot,
// one line lifted from the copy and the role.

const previews = {
  docdraft: {
    address: 'docdraft.ai',
    line: 'Help through anxious legal situations',
    role: 'Software engineer',
    tag: 'Now',
  },
  meetingAi: {
    address: 'meeting.ai',
    line: 'AI before, during and after meetings',
    role: 'UX engineer',
    tag: 'Before',
  },
  apple: {
    address: 'developer.apple.com/academies',
    line: 'Native apps for the Apple ecosystem',
    role: 'Selected',
    tag: 'Academy',
  },
} satisfies Record<CompanyKey, { address: string; line: string; role: string; tag: string }>

const CARD = { w: 256, h: 252 }

function Window({ company }: { company: CompanyKey }) {
  const preview = previews[company]
  return (
    <div className="flex size-full flex-col p-2 pt-0">
      {/* Title bar: three neutral dots and the address, which is the link. */}
      <div className="relative flex h-[26px] shrink-0 items-center">
        <span aria-hidden="true" className="flex gap-[5px] pl-1">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-1.5 rounded-full bg-neutral-300 dark:bg-neutral-600" />
          ))}
        </span>
        <a
          href={companies[company].href}
          className={`${mono} absolute left-1/2 max-w-[170px] -translate-x-1/2 truncate rounded-full bg-neutral-500/8 px-2 py-[3px] text-[11px] leading-none text-neutral-500 transition-colors outline-none hover:bg-neutral-500/14 hover:text-neutral-800 focus-visible:outline-1 focus-visible:outline-focus-ring dark:bg-white/6 dark:text-neutral-400 dark:hover:text-neutral-100`}
        >
          {preview.address}
        </a>
      </div>
      {/* The screenshot slot, a placeholder until real shots exist. */}
      <div className="relative aspect-[8/5] w-full shrink-0 overflow-hidden rounded-[8px] bg-neutral-100 ring-[0.5px] ring-black/8 dark:bg-neutral-800/80 dark:ring-white/8">
        <div aria-hidden="true" className="absolute inset-x-4 top-4 space-y-2">
          <span className="block h-2 w-1/3 rounded-full bg-neutral-200 dark:bg-neutral-700" />
          <span className="block h-1.5 w-4/5 rounded-full bg-neutral-200/80 dark:bg-neutral-700/80" />
          <span className="block h-1.5 w-3/5 rounded-full bg-neutral-200/80 dark:bg-neutral-700/80" />
        </div>
        <span
          className={`${mono} absolute right-2.5 bottom-2 text-[9px] tracking-wide text-neutral-400 uppercase dark:text-neutral-500`}
        >
          [screenshot]
        </span>
      </div>
      <p className="mt-2.5 px-1 text-[13px] leading-[1.35] text-neutral-600 dark:text-neutral-300">
        {preview.line}
      </p>
      <div className="mt-2 flex items-center gap-1.5 px-1">
        <span className="rounded-full bg-neutral-500/10 px-2 py-0.5 text-[11px] leading-4 font-medium text-neutral-700 dark:bg-white/8 dark:text-neutral-200">
          {preview.role}
        </span>
        <span
          className={`${mono} text-[10px] tracking-wide text-neutral-400 uppercase dark:text-neutral-500`}
        >
          {preview.tag}
        </span>
      </div>
    </div>
  )
}

export function BrowserPreview() {
  useMono()
  const frame = useRef<HTMLDivElement>(null)
  const hover = useHoverCard<CompanyKey>()
  return (
    <div ref={frame} className="relative space-y-8">
      <Para>
        I’m a software engineer at <Pill company="docdraft" {...hover.anchor('docdraft')} />,
        building experiences that help Americans through high-stress, anxious legal situations.
        Before that, I was a UX engineer at{' '}
        <Pill company="meetingAi" {...hover.anchor('meetingAi')} />, where I designed and built apps
        across web and mobile that use AI before, during, and after meetings.
      </Para>
      <Para>
        I was lucky enough to get selected for the{' '}
        <Pill company="apple" {...hover.anchor('apple')} />, where I learned to build native
        experiences for the Apple ecosystem alongside world-class developers and mentors, in an
        environment even Steve Jobs would love.
      </Para>
      <GrowCard
        frame={frame}
        anchor={hover.anchorEl}
        open={hover.open}
        size={CARD}
        contentKey={hover.key ?? undefined}
        cardProps={hover.card}
      >
        {hover.key && <Window company={hover.key} />}
      </GrowCard>
    </div>
  )
}
