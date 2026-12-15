import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { labAsset } from '../kit'
import { AcademyPara, WorkPara } from './copy'
import { useLive } from './live'
import { GrowCard, Pill, companies, mono, useCalm, useHoverCard, useMono } from './shared'
import type { CompanyKey } from './shared'

// Each pill carries a tiny browser window of the company's site, its page scrolling slowly by.
// Hovering the pill grows that window into a real one: an address bar over the page.

const sites = {
  docdraft: { address: 'docdraft.ai', shot: labAsset('work/docdraft.webp') },
  meetingAi: { address: 'meeting.ai', shot: labAsset('work/meeting-ai.webp') },
  apple: { address: 'developer.apple.com/academies', shot: labAsset('work/academy.webp') },
} satisfies Record<CompanyKey, { address: string; shot: string }>

const CARD = { w: 260, h: 187 }
// How far the window must have grown before the little one it grew out of is taken away.
const TAKEN = 0.3

const lights = ['#ff5f57', '#febc2e', '#28c840']

/** The window on the pill: three lights over the page, about as tall as the pill's text. */
function MiniWindow({
  company,
  ref,
}: {
  company: CompanyKey
  ref: (el: HTMLSpanElement | null) => void
}) {
  return (
    <span ref={ref} aria-hidden="true" className="work-mini">
      <span className="work-mini-bar">
        {lights.map((light) => (
          <span key={light} style={{ background: light }} />
        ))}
      </span>
      <span
        className="work-mini-page work-pan"
        style={{ backgroundImage: `url(${sites[company].shot})` }}
      />
    </span>
  )
}

function Window({ company }: { company: CompanyKey }) {
  const site = sites[company]
  return (
    <div className="flex size-full flex-col p-1.5 pt-0">
      {/* Title bar: the three lights and the address, which is the link. */}
      <div className="relative flex h-[26px] shrink-0 items-center">
        <span aria-hidden="true" className="flex gap-[5px] pl-1.5">
          {lights.map((light) => (
            <span key={light} className="size-[7px] rounded-full" style={{ background: light }} />
          ))}
        </span>
        <a
          href={companies[company].href}
          className={`${mono} absolute left-1/2 max-w-[168px] -translate-x-1/2 truncate rounded-full bg-neutral-500/10 px-2 py-[3px] text-[11px] leading-none text-neutral-600 transition-colors outline-none hover:bg-neutral-500/16 hover:text-neutral-900 focus-visible:outline-1 focus-visible:outline-focus-ring dark:bg-white/8 dark:text-neutral-300 dark:hover:text-neutral-50`}
        >
          {site.address}
        </a>
      </div>
      {/* The page, scrolling slowly by (a stand-in capture until Imo picks his own shots). The
          address above names it. */}
      <div
        aria-hidden="true"
        className="work-page work-pan min-h-0 w-full flex-1 rounded-[10px] ring-[0.5px] ring-black/10 dark:ring-white/10"
        style={{ backgroundImage: `url(${site.shot})` }}
      />
    </div>
  )
}

type Minis = Partial<Record<CompanyKey, HTMLElement>>

export function BrowserPreview() {
  useMono()
  const calm = useCalm()
  const frame = useRef<HTMLDivElement>(null)
  const live = useLive(frame)
  const hover = useHoverCard<CompanyKey>()
  const [minis, setMinis] = useState<Minis>({})
  const minisRef = useRef<Minis>({})
  const grownRef = useRef(0)
  const openKey = hover.open ? hover.key : null

  // One ref callback a pill for good: a new one each render would unset and set it again.
  const miniRefs = useMemo(() => {
    const refOf = (company: CompanyKey) => (el: HTMLSpanElement | null) => {
      if (minisRef.current[company] === (el ?? undefined)) return
      minisRef.current = { ...minisRef.current, [company]: el ?? undefined }
      setMinis(minisRef.current)
    }
    return { docdraft: refOf('docdraft'), meetingAi: refOf('meetingAi'), apple: refOf('apple') }
  }, [])

  // The little window is the big one: it leaves its pill once the big one has grown over it, and
  // is back in place as the big one shrinks home.
  const take = useCallback((key: CompanyKey | null, grown: number) => {
    for (const [company, el] of Object.entries(minisRef.current))
      el?.toggleAttribute('data-taken', company === key && grown > TAKEN)
  }, [])
  const keyRef = useRef<CompanyKey | null>(null)
  useEffect(() => {
    keyRef.current = hover.key
    // Without motion the window only fades, so the little one goes and comes with it.
    take(hover.key, calm ? (openKey ? 1 : 0) : grownRef.current)
  }, [hover.key, openKey, calm, take])

  const pill = (company: CompanyKey) => (
    <Pill company={company} className="pr-[42px]" {...hover.anchor(company)}>
      <MiniWindow company={company} ref={miniRefs[company]} />
    </Pill>
  )

  return (
    <div ref={frame} data-live={live} className="relative space-y-8">
      <WorkPara pill={pill} />
      <AcademyPara pill={pill} />
      <GrowCard
        frame={frame}
        anchor={(hover.key && minis[hover.key]) || null}
        open={hover.open}
        size={CARD}
        radius={14}
        contentKey={hover.key ?? undefined}
        cardProps={hover.card}
        onProgress={(grown) => {
          grownRef.current = grown
          if (!calm) take(keyRef.current, grown)
        }}
      >
        {hover.key && <Window company={hover.key} />}
      </GrowCard>
    </div>
  )
}
