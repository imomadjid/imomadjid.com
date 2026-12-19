import type { Doohickey, HeroPlace } from '#/doohickeys/list'
import { ComposerScene } from '#/doohickeys/pseudo-glass/composer'
import { ModelPickerScene } from '#/doohickeys/trackpad-first-model-picker/hero'

/**
 * A doohickey's hero, the picture its card, its open card, a direct visit's cover and its social
 * card all show (`sample` in src/doohickeys/list.ts); nothing for one without.
 */
export function DoohickeyHero({
  sample,
  place,
}: {
  sample: Doohickey['sample']
  place: HeroPlace
}) {
  if (sample === 'composer') return <ComposerScene place={place} />
  // A draft's (src/doohickeys/list.ts), which production builds drop.
  if (import.meta.env.DEV_TOOLS && sample === 'model-picker')
    return <ModelPickerScene place={place} />
  return null
}
