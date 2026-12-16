import type { InlineConcept } from '../kit'
import { docDraftDemo } from '../objects/docdraft'

// The "objects" batch, part two: DocDraft's own object.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-scales',
    name: 'A document that drafts itself',
    lens: '3D objects',
    note: 'A small cream page after “legal situations”, just before the full stop, in DocDraft’s own colours, lying a little askew and never quite flat. Its blue lines write themselves a word at a time, then a signature, then a gold seal lands: it drafts as it comes into view and again every twelve seconds. Hover lifts it off the line; a press, or Enter, drafts it afresh. The chips swap in two of DocDraft’s own painted desk objects instead, a signed document on its navy pad and the fountain pen, which float and lift the same way.',
    changed:
      'Moved off DocDraft’s name, where the pill sits, to the end of the first sentence: it now follows “legal situations”, held on the line with the word and its full stop. The drafting itself is unchanged.',
    needs:
      'The two painted takes are DocDraft’s own artwork, copied from docdraft.ai and not open-licence: confirm you may show them on your site. The drafting page is drawn here and needs nothing.',
    credits: 'Painted document and pen: DocDraft’s artwork, from docdraft.ai.',
    Demo: docDraftDemo,
  },
]
