import { doohickeyById } from '#/doohickeys/list'
import { SocialCard } from '#/doohickeys/social-card'

import { useTuningQuery } from './scene-tuning'

/**
 * A doohickey's social card: ?id= picks the doohickey (Pseudo Glass by default);
 * `PAGE=/dev/og-doohickey?id=<id> bun tools/og/shoot.ts public/og/doohickeys/<id>.jpg` captures it.
 */
export function OgDoohickeyFixture() {
  return <SocialCard doohickey={doohickeyById(useTuningQuery().get('id') ?? 'pseudo-glass')} />
}
