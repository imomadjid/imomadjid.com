import { aboutCopy } from '../kit'

// The About intro as it stands, cut at the places the live batch's parts b and c put an element,
// so each demo quotes the real copy and follows it when it changes.

const [untilCity = '', afterCity = ''] = aboutCopy.intro.split('Jakarta')
const [greeting = '', afterName = ''] = aboutCopy.intro.split('Imo')
const [, afterNameUntilCity = ''] = untilCity.split('Imo')

export const intro = {
  /** `Hey, I’m Imo. I’m a software engineer based in ` */
  untilCity,
  /** `, but in the fast-paced, messy world of tech we’re in, …` */
  afterCity,
  /** `Hey, I’m ` */
  greeting,
  /** `. I’m a software engineer based in Jakarta, but …` */
  afterName,
  /** `. I’m a software engineer based in ` */
  afterNameUntilCity,
} as const
