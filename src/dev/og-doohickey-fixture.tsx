import { useMemo } from 'react'

import { AmbientLight } from '#/components/ambient-light'
import { Logo } from '#/components/logo'
import { cardFill, doohickeyById } from '#/doohickeys/list'
import { ComposerScene } from '#/doohickeys/pseudo-glass/composer'
import { defaultAmbientSettings } from '#/lib/ambient-settings'
import type { AmbientSettings } from '#/lib/ambient-settings'

import { tunedSettings, useTuningQuery } from './scene-tuning'

// The homepage card's light (`src/dev/og-fixture.tsx`), lit from the right, without its shadows:
// the blinds opened past their spacing (at 1 the slats' soft edges still meet) with no rails, and
// no leaves, so only the sunlight's warm beam is left.
const cardSettings: AmbientSettings = {
  ...defaultAmbientSettings,
  light: {
    ...defaultAmbientSettings.light,
    intensity: 1,
    softness: 0.35,
    progressiveSoftness: 3,
    beamWidth: 0.3,
  },
  blinds: { ...defaultAmbientSettings.blinds, opening: 1.5, railWidth: 0 },
  foliage: { ...defaultAmbientSettings.foliage, density: 0 },
}

/**
 * A doohickey's social card, laid out as its open page is: its card with its hero on top, its name
 * under it and the logo across from the name, in the Sunlit wall's light at 1200 x 630. ?id= picks
 * the doohickey (Pseudo Glass by default); `PAGE=/dev/og-doohickey?id=<id> bun tools/og/shoot.ts
 * public/og/doohickeys/<id>.jpg` captures it.
 */
export function OgDoohickeyFixture() {
  const query = useTuningQuery()
  const settings = useMemo(() => tunedSettings(cardSettings, query), [query])
  const doohickey = doohickeyById(query.get('id') ?? 'pseudo-glass')
  return (
    <main data-og className="fixed inset-0 isolate z-50 overflow-hidden">
      <AmbientLight settings={settings} />
      <div data-og-layout className="absolute top-0 left-0 h-[630px] w-[1200px]">
        <div
          className={`absolute top-10 left-1/2 h-[440px] w-[760px] -translate-x-1/2 rounded-[32px] ${cardFill}`}
        >
          {doohickey?.sample === 'composer' && <ComposerScene place="cover" />}
        </div>
        <div className="absolute top-[508px] left-1/2 flex w-[760px] -translate-x-1/2 items-center justify-between">
          <span className="text-[44px] leading-[1.1] font-medium text-neutral-900">
            {doohickey?.name}
          </span>
          <Logo aria-label="Imo Madjid" className="h-6 text-neutral-500" />
        </div>
      </div>
    </main>
  )
}
