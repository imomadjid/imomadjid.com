import { Logo } from '#/components/logo'
import { DoohickeyHero } from '#/doohickeys/hero'
import { cardFill, doohickeyById } from '#/doohickeys/list'

import { useTuningQuery } from './scene-tuning'

// The Sunlit wall's warm beam from the right, as the card used to render it with the scene's
// shader (the blinds opened past their spacing, no rails or leaves, the beam aimed at 0.9, 0.4).
// With nothing left to cast a shadow, all the light did was tint what it fell on: it lowers blue
// to 0.936 and green to 0.984 toward the right, along lines tilted 7 degrees off upright, and
// leaves red alone, so a multiply gradient is the same light, measured off the shader's capture.
// It needs no WebGPU, so the card can be shot anywhere headless Chromium runs.
const sunlight = `linear-gradient(83.2deg, ${[
  'rgb(255 255 255) 323px',
  'rgb(255 255 254) 373px',
  'rgb(255 255 253) 472px',
  'rgb(255 254.2 251.7) 571px',
  'rgb(255 253.7 249.9) 671px',
  'rgb(255 253 247.9) 770px',
  'rgb(255 252.2 245.1) 869px',
  'rgb(255 251.7 242.5) 969px',
  'rgb(255 251.3 240.5) 1018px',
  'rgb(255 251 239.2) 1068px',
  'rgb(255 250.9 238.9) 1118px',
].join(', ')})`

/**
 * A doohickey's social card, laid out as its open page is: its card with its hero on top, its name
 * under it and the logo across from the name, in the Sunlit wall's light at 1200 x 630. ?id= picks
 * the doohickey (Pseudo Glass by default); `PAGE=/dev/og-doohickey?id=<id> bun tools/og/shoot.ts
 * public/og/doohickeys/<id>.jpg` captures it.
 */
export function OgDoohickeyFixture() {
  const query = useTuningQuery()
  const doohickey = doohickeyById(query.get('id') ?? 'pseudo-glass')
  return (
    <main data-og className="fixed inset-0 isolate z-50 overflow-hidden bg-surface-1">
      <div data-og-layout className="absolute top-0 left-0 h-[630px] w-[1200px]">
        <div
          className={`absolute top-10 left-1/2 h-[440px] w-[760px] -translate-x-1/2 rounded-[32px] ${cardFill}`}
        >
          <DoohickeyHero sample={doohickey?.sample} place="cover" />
        </div>
        <div className="absolute top-[508px] left-1/2 flex w-[760px] -translate-x-1/2 items-center justify-between">
          <span className="text-[44px] leading-[1.1] font-medium text-neutral-900">
            {doohickey?.name}
          </span>
          <Logo aria-label="Imo Madjid" className="h-6 text-neutral-500" />
        </div>
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 h-[630px] w-[1200px] mix-blend-multiply"
        style={{ backgroundImage: sunlight }}
      />
    </main>
  )
}
