import { GlimmScope } from 'glimm/react'
import type { GlimmScopeHandle } from 'glimm/react'
import type { CSSProperties, Ref } from 'react'

export { supportsHtmlInCanvas as drawsHtml } from 'glimm/react'

// glimm's scope, loaded only once a wave is wanted (see ./glimm-wave.tsx). It is laid over the
// paragraph's box and holds nothing of its own: where the browser draws HTML into a canvas, the
// paragraph is moved into its page for the wave and back out after; elsewhere its band sweeps
// over the paragraph where it stands.
//
// glimm's band always enters at an edge of its box and crosses it; a point only sets which way it
// runs and where its curve centres. So the box's foot sits just under the last line, the band
// rises from it with its curve centred on the word, and the curve is deep: the band's middle
// comes up through the word first and its arms spread out along the lines after it, as a ring
// growing out of the word would.

export type WaveScopeProps = {
  ref: Ref<GlimmScopeHandle>
  /** Whether the paragraph is moved into the scope's page, so the wave bends its text. */
  page: boolean
  dark: boolean
  style: CSSProperties
}

export default function WaveScope({ ref, page, dark, style }: WaveScopeProps) {
  return (
    <GlimmScope
      ref={ref}
      direction="btt"
      curve={2.4}
      sweepMs={3200}
      fade={[0.2, 0.66]}
      gatherMs={420}
      palette="spectrum"
      brightness={dark ? 0.85 : 1.15}
      pageEffect={page}
      style={style}
    >
      {null}
    </GlimmScope>
  )
}
