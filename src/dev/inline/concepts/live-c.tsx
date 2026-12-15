import type { InlineConcept } from '../kit'
import { AvatarDemo } from '../live/avatar'
import { BoardingPassDemo } from '../live/boarding-pass'
import { ReceiptDemo } from '../live/receipt'
import { StampDemo } from '../live/stamp'

// The "live" batch, part three: wildcards from the visitor's own data.

export const concepts: InlineConcept[] = [
  {
    id: 'live-postmark-stamp',
    name: 'Jakarta, franked',
    lens: 'Wildcards',
    note: 'A tiny postage stamp of Jakarta, pressed onto the page as the paragraph lands, like the postmark pile at the homepage’s foot. Hover to cancel it with today’s Jakarta date; click to lift it and read a note about your own stamp. On touch, tap once to cancel, again for the note.',
    credits:
      'DKI Jakarta outline © OpenStreetMap contributors (ODbL); Departure Mono (OFL); Caveat (OFL).',
    Demo: StampDemo,
  },
  {
    id: 'live-boarding-pass',
    name: 'Boarding pass: CGK to you',
    lens: 'Wildcards',
    note: 'Hover (or focus, or long-press) “Jakarta” for a little boarding pass from CGK to the city your postmark names, with Jakarta’s local time and how far ahead it is. Click the stub to tear it off: it stays tucked after the word as a ticket for the rest of the session.',
    needs:
      'Relies on the visitor’s stamp place, which bots, data centres and first-time visitors before their first stamp don’t have, so it falls back to “TO YOU”.',
    credits: 'Departure Mono (OFL); Scritto.',
    Demo: BoardingPassDemo,
  },
  {
    id: 'live-inline-avatar',
    name: 'Imo, asleep in the sentence',
    lens: 'Wildcards',
    note: '“Hey, I’m [face] Imo”, the photo cut out of the text like a badge. Poke it: it wobbles a little more each time (poke five times while he’s awake). With “preview asleep” (or his real Sleep Focus) it breathes and lets out tiny Z’s, an aside gives his time, and each poke sends an extra Z.',
    credits: 'Imo’s avatar from the homepage; Caveat (OFL).',
    Demo: AvatarDemo,
  },
  {
    id: 'live-receipt',
    name: 'A receipt for your visit',
    lens: 'Wildcards',
    note: 'Click “wow.” and a strip of thermal paper feeds out under it, line by line with a printer’s tick, itemising your visit: the time in Jakarta, your visitor number and city, time on page, wows clicked. Drag it down to tear it off and it falls into the margin, curled, for the session; click elsewhere first and it rolls back up.',
    needs:
      'On the homepage, lines for wand turns, photos opened and Z’s seen would need small session event hooks.',
    credits: 'VG5000 (OFL); Departure Mono (OFL).',
    Demo: ReceiptDemo,
  },
]
