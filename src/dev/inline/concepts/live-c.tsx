import type { InlineConcept } from '../kit'
import { AvatarDemo } from '../live/avatar'
import { BoardingPassDemo } from '../live/boarding-pass'
import { StampDemo } from '../live/stamp'

// The "live" batch, part three: wildcards from the visitor's own data.

export const concepts: InlineConcept[] = [
  {
    id: 'live-postmark-stamp',
    name: 'Jakarta, franked',
    lens: 'Wildcards',
    note: 'A tiny postage stamp before “Jakarta”: Monas, the National Monument, as the site’s own postmark die draws it, printed in the flag’s red with a gold flame, pressed onto the page as the paragraph lands and rocking a little, as if only lightly stuck. Hover, focus or tap and it comes up large enough to read and is franked with today’s date in Jakarta; leaving puts it back, mint.',
    changed:
      'The vague map outline is gone: the stamp now carries Monas, from the drawing the postmark pile already uses for Jakarta, in red and gold on paper. The handwritten “yours is at the bottom of the homepage” hint is removed, and hovering enlarges the stamp so the drawing can be seen.',
    credits: 'Monas drawing from the site’s postmark pictorials; Departure Mono (OFL).',
    Demo: StampDemo,
  },
  {
    id: 'live-boarding-pass',
    name: 'Boarding pass: CGK to you',
    lens: 'Wildcards',
    note: 'A tiny boarding pass sits before “Jakarta”, rocking a little: paper with a sunset band, a tear line and a barcode. Hover the word or the ticket (or focus it, or tap) and that same ticket flies up and grows into the whole pass, from CGK to the city your postmark names, with Jakarta’s local time and how far ahead of you it is. Leaving shrinks it home.',
    changed:
      'The ticket is now visible at rest as a small coloured icon leading the word, and hovering “Jakarta” zooms into it: the icon itself grows into the pass and shrinks back. The tear-off stub and its “reset stub” button are gone, to keep it to that one idea.',
    needs:
      'Relies on the visitor’s stamp place, which bots, data centres and first-time visitors before their first stamp don’t have, so it falls back to “YOU”. Seat 1A is a joke, not a fact.',
    credits: 'Code-drawn; Departure Mono (OFL); Scritto.',
    Demo: BoardingPassDemo,
  },
  {
    id: 'live-inline-avatar',
    name: 'Poke Imo too much',
    lens: 'Wildcards',
    note: 'An easter egg on the homepage’s avatar, shown here on a stand-in for it, so there is nothing to see at rest. Poke the photo and it wobbles, a little more each time. Poke it five times in a row and two hands grab it, lunge out of the page at you and are gone, in two thirds of a second. Enter or Space pokes too. With reduced motion the hands only fade in around the photo and out again.',
    changed:
      'It was Imo’s face set in the sentence, asleep or awake. Now it is the easter egg from the note: spam the avatar and the hands jump out, grow past the screen and vanish. More pokes while they are out do nothing, so they can’t pile up.',
    needs:
      'The hands image came from Pinterest; its licence is unknown, so swap it for one Imo owns before this ships. (The lab also holds a cut-out copy of it, hands-cutout.webp, with the white background removed so it works on dark pages; replace both.) Five pokes, each within 0.7 s of the last, is my guess at “spams”.',
    credits: 'Imo’s avatar from the homepage; hands photo of unknown origin (see above).',
    Demo: AvatarDemo,
  },
]
