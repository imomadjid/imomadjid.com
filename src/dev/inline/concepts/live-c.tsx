import type { InlineConcept } from '../kit'
import { AvatarDemo } from '../live/avatar'
import { BoardingPassDemo } from '../live/boarding-pass'

// The "live" batch, part three: wildcards from the visitor's own data.

export const concepts: InlineConcept[] = [
  {
    id: 'live-boarding-pass',
    name: 'Boarding pass: CGK to you',
    lens: 'Wildcards',
    note: 'A tiny boarding pass sits before “Jakarta”, rocking a little: paper with a sunset band, a tear line and a barcode. Hover the word or the ticket (or focus it, or tap) and that same ticket flies up and grows into the whole pass, from CGK to the city your postmark names, with Jakarta’s local time and how far ahead of you it is. Leaving shrinks it home.',
    needs:
      'Relies on the visitor’s stamp place, which bots, data centres and first-time visitors before their first stamp don’t have, so it falls back to “YOU”. Seat 1A is a joke, not a fact.',
    credits: 'Code-drawn; Departure Mono (OFL); Scritto.',
    Demo: BoardingPassDemo,
  },
  {
    id: 'live-inline-avatar',
    name: 'Poke Imo too much',
    lens: 'Wildcards',
    note: 'An easter egg on the homepage’s avatar, shown here on a stand-in for it, so there is nothing to see at rest. Poke the photo and it wobbles, a little more each time. Poke it five times in a row and two hands grab it and lunge out of the page at you, his face with them: the hands fly past, the face comes right up to the screen, holds there half a second and springs back to its place, two seconds in all. Enter or Space pokes too. With reduced motion nothing moves: the hands only fade in around the photo and out again.',
    changed:
      'The face now comes at you too: it leaves its place with the hands, grows to fill the middle of the screen, and goes back. Before, only the hands lunged and the photo stayed small. Pokes while it is out still do nothing.',
    needs:
      'The hands image came from Pinterest; its licence is unknown, so swap it for one Imo owns before this ships. (The lab holds a cut-out copy of it, hands-cutout.webp, with the white background removed so it works on dark pages.) The avatar file is 144 px, so the face is soft up close (it is shown up to 520 px wide): a copy of the photo at about 1000 px would keep it sharp. Five pokes, each within 0.7 s of the last, is my guess at “spams”.',
    credits: 'Imo’s avatar from the homepage; hands photo of unknown origin (see above).',
    Demo: AvatarDemo,
  },
]
