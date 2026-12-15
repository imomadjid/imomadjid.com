import type { InlineConcept } from '../kit'
import { AppIcon } from '../work/app-icon'
import { BrowserPreview } from '../work/browser-preview'
import { CareerLine } from '../work/career-line'
import { DraftSigns } from '../work/draft-signs'
import { LanyardBadge } from '../work/lanyard'

// The "work" batch, part one: company pills that open onto proof of the work.

export const concepts: InlineConcept[] = [
  {
    id: 'work-browser-preview',
    name: 'Pill grows a browser-window preview',
    lens: 'Work & proof',
    note: 'Hover (or tab to) a company pill: a small glass browser window grows out of it, with the address, a screenshot slot, a line from the copy and the role. Slide to the next pill and the same window moves over. On touch, tap a pill to open it and tap the address to visit.',
    needs:
      'Real product screenshots for DocDraft, Meeting.ai and the Academy (placeholders for now); Imo’s OK on the one-line descriptions, lifted from his own copy.',
    credits: 'Departure Mono (OFL).',
    Demo: BrowserPreview,
  },
  {
    id: 'work-app-icon',
    name: 'Logo hops out as an app icon',
    lens: 'Work & proof',
    note: 'Each logo pops into its pill as the paragraph lands. Hover a pill: the logo lifts out as a glossy squircle app icon and jiggles once, and the name slides over to close the gap. Click it to open the company the way iOS opens an app (the site opens in a new tab; come back and it shrinks home).',
    Demo: AppIcon,
  },
  {
    id: 'work-career-line',
    name: '“Before that” draws the career line',
    lens: 'Hand-drawn',
    note: 'As the paragraph lands, a pen hairline loops from Meeting.ai out through the margin and back to DocDraft, with “then” and “now” written beside its ends. Hover “Before that,” to redraw it in a heavier stroke; hover either pill to thicken its end.',
    credits: 'Caveat (OFL).',
    Demo: CareerLine,
  },
  {
    id: 'work-lanyard',
    name: 'Employee badge on a lanyard',
    lens: 'Work & proof',
    note: 'Hover DocDraft or Meeting.ai: an ID badge drops from the pill on a lanyard and swings until still. Sweep the pointer across it to flick it; click it for a tap. DocDraft’s says NOW, Meeting.ai’s FORMER. On touch, tap a pill to drop it and tap away to reel it in.',
    credits: 'Departure Mono (OFL).',
    Demo: LanyardBadge,
  },
  {
    id: 'work-draft-signs',
    name: 'A draft that signs itself',
    lens: 'Work & proof',
    note: 'A tiny document follows the DocDraft pill; its corner flips once as the paragraph lands. Hover it: it lifts into a sheet above the text, its lines fill in and Imo’s own signature (the one at the foot of the homepage) writes itself on the dotted line, dated today in Jakarta. Click the sheet to visit DocDraft.',
    credits: 'Departure Mono (OFL).',
    Demo: DraftSigns,
  },
]
