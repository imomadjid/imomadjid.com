import { useMemo } from 'react'
import type { ReactNode } from 'react'

import { AmbientLight } from '#/components/ambient-light'
import { ComposerScene } from '#/components/doohickey-composer'
import { Logo } from '#/components/logo'
import { defaultAmbientSettings } from '#/lib/ambient-settings'
import type { AmbientSettings } from '#/lib/ambient-settings'
import { cardFill, doohickeyById, madeLabel } from '#/lib/doohickeys'

import { tunedSettings, useTuningQuery } from './scene-tuning'

// The homepage card's light (`src/dev/og-fixture.tsx`), lit from the right, without its shadows:
// the blinds wide open with no rails and no leaves, so only the sunlight's warm beam is left.
const cardSettings: AmbientSettings = {
  ...defaultAmbientSettings,
  light: {
    ...defaultAmbientSettings.light,
    intensity: 1,
    softness: 0.35,
    progressiveSoftness: 3,
    beamWidth: 0.3,
  },
  blinds: { ...defaultAmbientSettings.blinds, opening: 1, railWidth: 0 },
  foliage: { ...defaultAmbientSettings.foliage, density: 0 },
}

const variants = ['split', 'page', 'bleed', 'closeup'] as const
type Variant = (typeof variants)[number]

/** The doohickey's name and when it was made, set as the open card's name row is. */
function Byline({ id, size }: { id: string; size: number }) {
  const doohickey = doohickeyById(id)
  if (!doohickey) return null
  return (
    <div className="flex items-baseline gap-4">
      <span className="font-medium text-neutral-900" style={{ fontSize: size, lineHeight: 1.1 }}>
        {doohickey.name}
      </span>
      <span className="font-semibold text-neutral-500" style={{ fontSize: size * 0.36 }}>
        {madeLabel(doohickey.made)}
      </span>
    </div>
  )
}

/** The site's mark and name, small, as a card's signature. */
function Signature({ size = 22 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2.5 text-neutral-500" style={{ fontSize: size * 0.8 }}>
      <Logo aria-hidden="true" style={{ height: size }} />
      <span className="font-medium">imomadjid.com</span>
    </div>
  )
}

/** A doohickey's card, its faint fill over the wall, holding its hero. */
function Card({ className, children }: { className: string; children?: ReactNode }) {
  return <div className={`absolute rounded-[32px] ${cardFill} ${className}`}>{children}</div>
}

const layouts = {
  // The hero's card on the right, the name large on the left.
  split: (id) => (
    <>
      <div className="absolute top-14 left-16">
        <Signature />
      </div>
      <div className="absolute bottom-16 left-16">
        <Byline id={id} size={76} />
      </div>
      <Card className="top-10 right-10 bottom-10 w-[470px]">
        <ComposerScene place="cover" />
      </Card>
    </>
  ),
  // The open card as the page shows it: the card on top, the name row under it.
  page: (id) => (
    <>
      <Card className="top-10 left-1/2 h-[440px] w-[760px] -translate-x-1/2">
        <ComposerScene place="cover" />
      </Card>
      <div className="absolute top-[508px] left-1/2 flex w-[760px] -translate-x-1/2 items-center justify-between">
        <Byline id={id} size={44} />
        <Signature />
      </div>
    </>
  ),
  // No card: the phone straight on the wall, large and cropped by the foot.
  bleed: (id) => (
    <>
      <div className="absolute top-14 left-16 flex flex-col gap-3">
        <Byline id={id} size={56} />
        <Signature />
      </div>
      <div
        className="absolute -bottom-24 left-[440px] h-[760px] w-[760px]"
        style={{ maskImage: 'linear-gradient(to bottom, transparent 12%, black 45%)' }}
      >
        <ComposerScene place="cover" />
      </div>
    </>
  ),
  // Closer still: the composer's glass across the card, the conversation fading above it.
  closeup: (id) => (
    <>
      <div className="absolute top-14 left-16 flex flex-col gap-3">
        <Byline id={id} size={56} />
        <Signature />
      </div>
      <div
        className="absolute -bottom-[150px] left-1/2 h-[1100px] w-[1560px] -translate-x-1/2"
        style={{ maskImage: 'linear-gradient(to bottom, transparent 40%, black 60%)' }}
      >
        <ComposerScene place="cover" />
      </div>
    </>
  ),
} satisfies Record<Variant, (id: string) => ReactNode>

/**
 * Drafts of a doohickey's social card: ?variant= (split, page, bleed, closeup) lays its hero and
 * name out on the Sunlit wall at 1200 x 630, ?id= picks the doohickey (Pseudo Glass by default).
 * `tools/og/shoot.ts` captures it as it does /dev/og.
 */
export function OgDoohickeyFixture() {
  const query = useTuningQuery()
  const settings = useMemo(() => tunedSettings(cardSettings, query), [query])
  const variant = variants.find((name) => name === query.get('variant')) ?? 'split'
  const id = query.get('id') ?? 'pseudo-glass'
  return (
    <main data-og className="fixed inset-0 isolate z-50 overflow-hidden">
      <AmbientLight settings={settings} />
      <div data-og-layout className="absolute top-0 left-0 h-[630px] w-[1200px]">
        {layouts[variant](id)}
      </div>
    </main>
  )
}
