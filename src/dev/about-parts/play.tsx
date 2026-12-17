import { useSyncExternalStore } from 'react'

import { GlimmWave } from '#/components/about/play/glimm-wave'
import { MagnetPhrase } from '#/components/about/play/magnet-phrase'
import { PokeAvatar } from '#/components/about/play/poke-avatar'
import { WowWord } from '#/components/about/play/wow-word'
import { RevealCopy, aboutLeadClass } from '#/components/about/shared/copy'
import { FigmaHow } from '#/components/about/type/figma-how'
import { LastingImpression } from '#/components/about/type/lasting-impression'
import { ProfileAvatar } from '#/components/profile-avatar'
import { aboutCopy } from '#/lib/about/copy'

import type { AboutPart } from '../about-parts-fixture'

// The play package: the poke on the avatar, the fridge magnets on “playing around”, and “wow.”
// in holographic foil with its glimm wave through the paragraph, each in its real paragraph.

const noChange = () => () => {}

function Poke({ sleeping }: { sleeping: boolean }) {
  // Asleep from the first client render, as the homepage learns it after load: the Z's aren't
  // rendered on the server.
  const hydrated = useSyncExternalStore(
    noChange,
    () => true,
    () => false,
  )
  return (
    <>
      {/* The homepage's avatar row, without the wand. */}
      <div className="mb-10 flex items-center">
        <PokeAvatar>
          <ProfileAvatar isSleeping={sleeping && hydrated} />
        </PokeAvatar>
      </div>
      <p className={`${aboutLeadClass} [--enter-index:1]`}>
        <RevealCopy text={aboutCopy.intro} />
      </p>
    </>
  )
}

function Taste() {
  return (
    <GlimmWave>
      <p className="[--enter-index:4]">
        <RevealCopy
          text={aboutCopy.taste}
          anchors={{
            'playing around': <MagnetPhrase />,
            how: <em>how</em>,
            '“wow.”': <WowWord />,
          }}
        />
      </p>
    </GlimmWave>
  )
}

/** With the type package's words, as the homepage sets the paragraph. */
function ComposedTaste() {
  return (
    <GlimmWave>
      <p className="[--enter-index:4]">
        <RevealCopy
          text={aboutCopy.taste}
          anchors={{
            'playing around': <MagnetPhrase />,
            how: <FigmaHow />,
            'lasting impression': <LastingImpression />,
            '“wow.”': <WowWord />,
          }}
        />
      </p>
    </GlimmWave>
  )
}

export const parts: AboutPart[] = [
  {
    id: 'play-poke',
    name: 'The poke',
    note: 'Nothing shows at rest. Click (or press Enter on) the avatar: it wobbles, more each time; five pokes within 0.7 s of each other bring the hands, which grab the photo and lunge at you with the face. Asleep, its Z’s float on while it wobbles.',
    Demo: () => <Poke sleeping={false} />,
  },
  {
    id: 'play-poke-asleep',
    name: 'The poke, asleep',
    Demo: () => <Poke sleeping />,
  },
  {
    id: 'play-taste',
    name: 'Magnets and “wow”',
    note: 'The magnets are stuck on once “playing around” has come into focus, and “wow” pops in after its word. Brush the magnets with the mouse, click one to flick it (all of them: the phrase hops), drag one about the paragraph; tab to them and use Enter, the arrow keys and Escape. Hover “wow” to tilt its foil; press it for the wave.',
    Demo: Taste,
  },
  {
    id: 'play-taste-composed',
    name: 'The Taste paragraph, composed',
    note: 'With Figma’s selection on “how” and the glowing “lasting impression”, inside the wave’s box.',
    Demo: ComposedTaste,
  },
]
