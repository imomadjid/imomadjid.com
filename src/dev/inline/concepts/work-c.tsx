import type { InlineConcept } from '../kit'
import { ApplePoke } from '../work/apple-poke'
import { BrandFlood } from '../work/brand-flood'
import { KeyholeDemo } from '../work/keyhole'
import { PenSketchPill } from '../work/pen-sketch'
import { PressTintWow } from '../work/press-tint'

// The "work" batch, part three: colour, pokes, a keyhole, a pen and a button that says wow.

export const concepts: InlineConcept[] = [
  {
    id: 'work-brand-flood',
    name: 'Brand-tinted pills that flood on hover',
    lens: 'Colour & material',
    note: 'Hover (or tab to) DocDraft or Meeting.ai: its brand colour floods out of the logo as a circle and the label turns white as it passes; leave and it drains back into the logo. The Academy takes no fill: a hairline ring in Apple’s six classic stripes sweeps once around its rim.',
    Demo: BrandFlood,
  },
  {
    id: 'work-apple-poke',
    name: 'Poke the Apple, one more thing',
    lens: 'Motion',
    note: 'Poke the Apple logo in the Academy pill (click it, long-press on touch, or focus it and press Enter): it wobbles a little harder each time. The fifth poke spins it right round and “one more thing…” writes itself in after the paragraph, for the rest of the session. Clicking the name still opens the link.',
    credits: 'Caveat (OFL).',
    Demo: ApplePoke,
  },
  {
    id: 'work-keyhole',
    name: 'A keyhole into a doohickey',
    lens: 'Wildcards',
    note: 'A glass slot opens in the sentence as the paragraph lands, a keyhole onto the first doohickey: you see a sliver of its button. Hover and the slot widens, pushing the line apart, and the button becomes real: press it. The tiny ↗ opens the doohickey; on touch, a tap does.',
    needs:
      'The doohickeys are still placeholders (Untitled), so the keyhole only shows the sample button for now.',
    Demo: KeyholeDemo,
  },
  {
    id: 'work-pen-sketch-pill',
    name: 'Pen sketch that becomes the pill',
    lens: 'Hand-drawn',
    note: 'Each pill arrives as a quick pen wireframe of itself, in the signature’s ink: a wobbly outline in two passes, a scribbled circle for the logo, a zig-zag for the name. Then the real glass pill comes into focus underneath as the sketch erases: from sketch to shipped. Rest the pointer on a pill and the sketch ghosts back over it, like tracing paper.',
    Demo: PenSketchPill,
  },
  {
    id: 'work-press-tint-wow',
    name: 'Press-to-tint “wow” glass button',
    lens: 'Colour & material',
    note: 'The paragraph’s last word is a real tinted glass button. It warms up from plain glass to the Sunlit beam’s amber as the paragraph lands. Press it: each press turns it to the next colour (rose, violet, sky, emerald, lime, orange, pink) with a toggle click, and “wow” rolls over. Every eighth press throws a little burst of confetti in the colours.',
    Demo: PressTintWow,
  },
]
