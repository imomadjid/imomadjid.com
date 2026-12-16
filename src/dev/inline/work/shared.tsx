import type { AnchorHTMLAttributes, CSSProperties, ReactNode, Ref } from 'react'

import { glassSurface } from '#/lib/glass'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import './work.css'

// Shared pieces for the "work" batch: the company pills as the homepage draws them, rebuilt so a
// concept can change what is inside one or where it leads.

/** The three pills' targets, as the homepage links them. */
export const companies = {
  docdraft: {
    href: 'https://docdraft.ai',
    name: 'DocDraft',
    logo: '/images/companies/docdraft.svg',
  },
  meetingAi: {
    href: 'https://meeting.ai',
    name: 'Meeting.ai',
    logo: '/images/companies/meeting-ai.png',
  },
  apple: {
    href: 'https://developeracademy.apps.binus.ac.id/',
    name: 'Apple Developer Academy',
    logo: '/images/companies/apple.svg',
  },
} as const
export type CompanyKey = keyof typeof companies

/** A small seeded generator, so a hand-drawn wobble is the same on every render. */
export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The pill's glass, on an absolutely positioned child of the `group` link. */
function PillGlass({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute -z-10 rounded-[inherit] motion-reduce:transition-none',
        glassSurface.rest,
        className,
      )}
    />
  )
}

/** The link classes LinkButton wears (src/components/ui/link-button.tsx), without its width. */
const pillLink = tw(
  'group relative isolate inline-block h-7 rounded-full px-2.5 py-1.5 leading-none whitespace-nowrap text-neutral-800 transition-colors duration-180 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-reduce:transition-none dark:text-neutral-200 dark:hover:text-neutral-50',
)

/** A 16px logo set as LinkButton sets it, centred on the cap height. */
export function PillLogo({
  company,
  className,
  style,
}: {
  company: CompanyKey
  className?: string
  style?: CSSProperties
}) {
  return (
    <img
      src={companies[company].logo}
      alt=""
      width={16}
      height={16}
      draggable={false}
      className={cn(
        'inline-block size-4 object-contain align-[-0.125em]',
        company === 'apple' && 'transition-[filter] duration-300 dark:invert',
        className,
      )}
      style={style}
    />
  )
}

type PillProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  company: CompanyKey
  /** The label; the company's name by default. */
  label?: ReactNode
  /** Replaces the logo, for concepts that animate it. */
  logo?: ReactNode
  /** Extra layers inside the pill, over the glass and under the label. */
  layers?: ReactNode
  /** Classes on the pill's glass, for a concept that brings the glass in. */
  glassClassName?: string
  /** Where it leads, when not where the homepage's pill does. */
  href?: string
  ref?: Ref<HTMLAnchorElement>
}

/** A company pill as LinkButton draws it, but open: its logo, label and layers can change. */
export function Pill({
  company,
  label,
  logo,
  layers,
  glassClassName,
  href,
  className,
  children,
  ...rest
}: PillProps) {
  const { name } = companies[company]
  return (
    <a href={href ?? companies[company].href} className={cn(pillLink, className)} {...rest}>
      <PillGlass className={glassClassName} />
      {layers}
      {logo ?? <PillLogo company={company} className="mr-1.5" />}
      {label ?? name}
      {children}
    </a>
  )
}
