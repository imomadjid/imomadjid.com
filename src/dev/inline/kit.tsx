import { useEffect } from 'react'
import type { ComponentType, ReactNode } from 'react'

import { cn } from '#/lib/utils'

/**
 * One idea for something lively inline in the About section, shown on /dev/inline. A concept
 * module in `./concepts/` exports `concepts: InlineConcept[]`; the page collects them all.
 */
export type InlineConcept = {
  /** Unique across every module, kebab-case, prefixed by the module's lens (`sticker-pin`). */
  id: string
  /** A short, evocative name. */
  name: string
  /** The lens it came from, which the page groups and filters by (`Stickers`, `Type`...). */
  lens: string
  /** One line on what it is and what to try: hover the pin, click the clock, drag the sticker. */
  note: string
  /** Facts the copy needs that Imo hasn't confirmed, shown as a warning (`Now playing track`). */
  needs?: string
  /** Credits for fonts, sets or references it borrows from, with licences. */
  credits?: string
  /** What round 2 changed, in a line or two, answering Imo's round-1 note. */
  changed?: string
  /** Renders a sentence or paragraph of the About copy with the element in it. */
  Demo: ComponentType
}

/** The About section's copy as it stands, for concepts to quote or rewrite. */
export const aboutCopy = {
  intro:
    'Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world of tech we’re in, my love for design, engineering, and product is why I’d call myself a design engineer.',
  work: 'I’m a software engineer at DocDraft, building experiences that help Americans through high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where I designed and built apps across web and mobile that use AI before, during, and after meetings.',
  academy:
    'I was selected for the Apple Developer Academy, where I learned to build native experiences for the Apple ecosystem alongside world-class developers and mentors. It was what Steve Jobs would call “insanely great”: unlike anything else I’ve known in Indonesia, and a little like being at Apple Park.',
  taste:
    'I want you to guess my taste in design and engineering from just playing around with this site. I’m the type of guy who cares less about what I’m building and more how to make it leave a lasting impression, something that inspires people and genuinely makes them say “wow.”',
} as const

/** Company marks the site already ships, in `public/images/companies/`. */
export const companyLogos = {
  docdraft: '/images/companies/docdraft.svg',
  meetingAi: '/images/companies/meeting-ai.png',
  apple: '/images/companies/apple.svg',
} as const

/** A file the lab self-hosts, under `public/inline-lab/`. */
export const labAsset = (path: string) => `/inline-lab/${path}`

/** The About section's first paragraph: darker, as on the homepage. */
export function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-neutral-900 transition-colors dark:text-neutral-100', className)}>
      {children}
    </p>
  )
}

/** An About paragraph after the first. Muted, as on the homepage. */
export function Para({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={className}>{children}</p>
}

/** Emphasised words inside a paragraph, in the lead's colour. */
export function Strong({ children }: { children: ReactNode }) {
  return <span className="text-neutral-900 dark:text-neutral-100">{children}</span>
}

const loadedSheets = new Set<string>()

/** Adds a stylesheet (a Google Fonts or Fontshare CSS URL, say) to the head once. */
export function useStylesheet(href: string) {
  useEffect(() => {
    if (loadedSheets.has(href)) return
    loadedSheets.add(href)
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    document.head.append(link)
  }, [href])
}

/** Loads Google Fonts families, e.g. `useGoogleFonts('Corben:wght@400;700', 'Averia Serif Libre')`. */
export function useGoogleFonts(...families: string[]) {
  const query = families.map((family) => `family=${family.replaceAll(' ', '+')}`).join('&')
  useStylesheet(`https://fonts.googleapis.com/css2?${query}&display=swap`)
}

const loadedFaces = new Set<string>()

/** Registers a self-hosted font face once: `useFontFace('Katagami', labAsset('fonts/katagami.woff2'))`. */
export function useFontFace(family: string, url: string, descriptors?: FontFaceDescriptors) {
  useEffect(() => {
    const key = `${family}|${url}|${JSON.stringify(descriptors ?? {})}`
    if (loadedFaces.has(key)) return
    loadedFaces.add(key)
    const face = new FontFace(family, `url(${url})`, descriptors)
    document.fonts.add(face)
    void face.load()
  }, [family, url, descriptors])
}
