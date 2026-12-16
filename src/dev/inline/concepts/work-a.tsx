import type { InlineConcept } from '../kit'
import { BrowserPreview } from '../work/browser-preview'

// The "work" batch, part one: company pills that open onto proof of the work.

export const concepts: InlineConcept[] = [
  {
    id: 'work-browser-preview',
    name: 'Pill opens a browser window that follows the cursor',
    lens: 'Work & proof',
    note: 'The pills are the homepage’s own, with nothing added at rest. Rest the pointer on one and a small Safari window of the company’s site opens by the cursor, drawn after macOS 27: glassy traffic lights, no toolbar divider, and an address field that shows the host alone. Move across the pill and the window follows the cursor on a spring with a little give, leaning into the move. Tab to a pill, or tap one on a touch screen, and the window stands above the pill instead; a second tap follows the link.',
    changed:
      'The little windows inside the pills are gone: the window shows only on hover, focus or tap, and it now follows the cursor with a slight elasticity. It is redrawn after macOS 27’s Safari with the host alone in the address field, the DocDraft and Meeting.ai pages are fresh stills of each page’s top (Meeting.ai’s dark page in dark mode), and the Academy pill points at the BINUS site.',
    needs:
      'A screenshot of developeracademy.apps.binus.ac.id: the site asks visitors to confirm they are human, so it was not captured, and its window shows the bones of a blank page for now. Whether the homepage’s Academy pill should link there too (it links to developer.apple.com/academies). The DocDraft and Meeting.ai pages are captures from 16 December 2026, stand-ins until Imo picks his own.',
    Demo: BrowserPreview,
  },
]
