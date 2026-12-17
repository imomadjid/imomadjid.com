import { tw } from '#/lib/tw'

// Imo's small things, shown as cards in the homepage's Doohickeys carousel, each opening full
// screen at /doohickeys/<id> over the homepage (src/components/doohickey-view.tsx).

/**
 * The cards' fill, for the card, the open card's frame and the server-painted cover alike: a faint
 * shade of the wall rather than glass, which Apple keeps for controls, not content. The Sunlit light
 * falls on it as on the wall (`content.lit`). Translucent, so it reads the same few levels off the
 * wall through the sunrise and sunset glow; the flight crossfades it by its alpha (`coverageOf` in
 * src/lib/doohickey-flight.ts).
 */
export const cardFill = tw('bg-black/4 dark:bg-white/4')

export type Doohickey = {
  /** Its address: /doohickeys/<id>. */
  id: string
  name: string
  /** A line on what it is, for its page's description and link previews. */
  description: string
  /** What its social card (public/og/doohickeys/<id>.jpg, from /dev/og-doohickey) shows. */
  cardAlt: string
  /** When it was made, as year and month (1 to 12). */
  made: { year: number; month: number }
  /** A picture its card and open card both show, which flies between them as a shared element. */
  sample?: 'composer'
}

// What each says is in src/components/doohickey-writing.tsx.
export const doohickeys: readonly Doohickey[] = [
  // The site's static glass, written up; its card holds a phone's message composer in it
  // (ComposerScene), which flies as a shared element.
  {
    id: 'pseudo-glass',
    name: 'Pseudo Glass',
    description:
      'Liquid Glass in plain CSS, with no dependencies or libraries, fitted to iOS 27’s own glass.',
    cardAlt:
      'An iPhone’s Messages composer in pseudo glass typing “it’s just CSS”, with the name Pseudo Glass',
    made: { year: 2026, month: 12 },
    sample: 'composer',
  },
]

// Made once: `toLocaleString` with options builds a formatter on every call, on every render.
let monthName: Intl.DateTimeFormat | undefined

/** When a doohickey was made, as the Gallery's camera label is set: `DEC 2026`. */
export function madeLabel({ year, month }: Doohickey['made']): string {
  monthName ??= new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
  return `${monthName.format(Date.UTC(year, month - 1))} ${year}`.toUpperCase()
}

export function doohickeyById(id: string): Doohickey | undefined {
  return doohickeys.find((item) => item.id === id)
}
