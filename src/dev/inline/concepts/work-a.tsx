import type { InlineConcept } from '../kit'
import { BrowserPreview } from '../work/browser-preview'

// The "work" batch, part one: company pills that open onto proof of the work.

export const concepts: InlineConcept[] = [
  {
    id: 'work-browser-preview',
    name: 'Pill grows a browser-window preview',
    lens: 'Work & proof',
    note: 'Each pill carries a tiny browser window of the company’s site, three lights over a page that scrolls slowly by. Hover (or tab to) a pill and that window grows into a real one: the address, which is the link, over the page. Slide to the next pill and the same window moves over. On touch, tap a pill to open it and tap the address to visit.',
    changed:
      'The captions under the preview are gone: it is only the address and the page now. The window is also on the pill at rest, small, with its page scrolling, and the big one grows out of it.',
    needs:
      'Imo’s own screenshots: the three pages shown are captures of the public homepages (docdraft.ai, meeting.ai, developer.apple.com/academies) taken on 15 December 2026 as stand-ins.',
    credits: 'Departure Mono (OFL).',
    Demo: BrowserPreview,
  },
]
