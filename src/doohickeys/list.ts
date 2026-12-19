import { tw } from '#/lib/tw'

// Imo's small things, shown as cards in the homepage's Doohickeys carousel, each opening full
// screen at /doohickeys/<id> over the homepage (src/doohickeys/view.tsx).

/**
 * The cards' fill, for the card, the open card's frame and the server-painted cover alike: a faint
 * shade of the wall rather than glass, which Apple keeps for controls, not content. The Sunlit light
 * falls on it as on the wall (`content.lit`). Translucent, so it reads the same few levels off the
 * wall through the sunrise and sunset glow; the flight crossfades it by its alpha (`coverageOf` in
 * src/doohickeys/flight.ts).
 */
export const cardFill = tw('bg-black/4 dark:bg-white/4')

/**
 * The cards' fill laid over the wall as one opaque colour (`cardFill` over `--surface-1`), for what
 * has to be opaque where the open card shows: the code block's sticky header, which code scrolls
 * under, and what a hero's glass frosts, since the open card's clip makes it the frost's backdrop
 * root and its translucent fill alone leaves the frost next to nothing to blur.
 */
export const cardOnWall = tw(
  'bg-[color-mix(in_srgb,var(--surface-1),black_4%)] dark:bg-[color-mix(in_srgb,var(--surface-1),white_4%)]',
)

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
  sample?: 'composer' | 'model-picker'
  /**
   * Still being made: listed in `drafts`, shown only where the dev tools are on (the dev server and
   * dev.imomadjid.com), so production builds leave its card, its page and its contents row out. It
   * needs no social card or sitemap entry until it moves into the main list.
   */
  draft?: true
}

/** Where a doohickey's hero is drawn: the homepage's card, a direct visit's cover, or the open view. */
export type HeroPlace = 'card' | 'cover' | 'view'

// What each says is in src/doohickeys/writing.tsx. Newest first: the row, the contents and the
// arrow keys go in this order, so a new one goes at the top and takes the row's left end.
const all: readonly Doohickey[] = [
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

// Still being made (`draft`): only where the dev tools are on, so a production build drops them,
// their heroes' code included. Newest first too, and ahead of the rest, being newer.
const drafts: readonly Doohickey[] = [
  // A model picker for an AI composer; for now its card holds the closed picker (the lab's logo,
  // the model and its thinking level) in a composer drawn in outline (ModelPickerScene).
  {
    id: 'trackpad-first-model-picker',
    name: 'Trackpad-first Model Picker',
    description:
      'A model picker for AI chat composers, showing the lab, the model and its thinking level in one control.',
    cardAlt:
      'An AI chat composer whose model picker shows Claude’s logo, Opus 5.5 and Medium, with the name Trackpad-first Model Picker',
    made: { year: 2026, month: 12 },
    sample: 'model-picker',
    draft: true,
  },
]

/** The doohickeys this build shows, newest first: the drafts too where the dev tools are on. */
export const doohickeys: readonly Doohickey[] = import.meta.env.DEV_TOOLS
  ? [...drafts, ...all]
  : all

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
