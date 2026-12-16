import type { InlineConcept } from '../kit'
import { BrowserPreview } from '../work/browser-preview'

// The "work" batch, part one: company pills that open onto proof of the work.

export const concepts: InlineConcept[] = [
  {
    id: 'work-browser-preview',
    name: 'Pill opens a browser window that follows the cursor',
    lens: 'Work & proof',
    note: 'The pills are the homepage’s own, with nothing added at rest. Rest the pointer on one and a small Safari window of the company’s site opens by the cursor, drawn after macOS 27: glassy traffic lights, no toolbar divider, and an address field that shows the host alone, centred on the window, with Safari’s share, new-tab and tab-overview buttons on the right answering the three lights. A host too long for the field fades out at its end. Move across the pill and the window follows the cursor on a spring with a little give, leaning into the move. Tab to a pill, or tap one on a touch screen, and the window stands above the pill instead; a second tap follows the link.',
    changed:
      'The address field now sits in the middle of the window, balanced by Safari’s share, new-tab and tab-overview buttons on the right, and a long host fades out at its end instead of ending in an ellipsis. The Academy’s window shows a capture of the BINUS Academy site’s top instead of a blank page.',
    needs:
      'Whether the homepage’s Academy pill should link to the BINUS site too (it links to developer.apple.com/academies). The three pages are captures from 16 December 2026, stand-ins until Imo picks his own; the BINUS site has no dark theme, so its page stays light in dark mode.',
    Demo: BrowserPreview,
  },
]
