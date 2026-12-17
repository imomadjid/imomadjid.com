// The companies the About section links to as glass pills, as the homepage has always linked them.

export const companies = {
  docdraft: {
    name: 'DocDraft',
    href: 'https://docdraft.ai',
    logo: '/images/companies/docdraft.svg',
    invertLogo: false,
  },
  meetingAi: {
    name: 'Meeting.ai',
    href: 'https://meeting.ai',
    logo: '/images/companies/meeting-ai.png',
    invertLogo: false,
  },
  apple: {
    name: 'Apple Developer Academy',
    href: 'https://developeracademy.apps.binus.ac.id/',
    logo: '/images/companies/apple.svg',
    // Apple's black mark turns white on the dark wall.
    invertLogo: true,
  },
} as const

export type Company = keyof typeof companies
