import type { ReactNode } from 'react'

import { Para, aboutCopy } from '../kit'
import type { CompanyKey } from './shared'

// The two paragraphs that hold the company pills, cut from the About copy at each company's name
// so a concept only says how to draw a pill.

const names: [string, CompanyKey][] = [
  ['DocDraft', 'docdraft'],
  ['Meeting.ai', 'meetingAi'],
  ['Apple Developer Academy', 'apple'],
]

function withPills(text: string, pill: (company: CompanyKey) => ReactNode) {
  const parts: ReactNode[] = []
  let rest = text
  for (const [name, company] of names) {
    const at = rest.indexOf(name)
    if (at === -1) continue
    parts.push(rest.slice(0, at), <span key={company}>{pill(company)}</span>)
    rest = rest.slice(at + name.length)
  }
  parts.push(rest)
  return parts
}

/** “I’m a software engineer at DocDraft … Meeting.ai …”, each company drawn by `pill`. */
export function WorkPara({ pill }: { pill: (company: CompanyKey) => ReactNode }) {
  return <Para>{withPills(aboutCopy.work, pill)}</Para>
}

/** “I was selected for the Apple Developer Academy …”, the Academy drawn by `pill`. */
export function AcademyPara({ pill }: { pill: (company: CompanyKey) => ReactNode }) {
  return <Para>{withPills(aboutCopy.academy, pill)}</Para>
}
