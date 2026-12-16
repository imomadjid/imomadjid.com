import { aboutCopy } from '../kit'

// The About intro as it stands, cut where the boarding pass sits, so the demo quotes the real
// copy and follows it when it changes.

const [untilCity = '', afterCity = ''] = aboutCopy.intro.split('Jakarta')

export const intro = {
  /** `Hey, I’m Imo. I’m a software engineer based in ` */
  untilCity,
  /** `, but in the fast-paced, messy world of tech we’re in, …` */
  afterCity,
} as const
