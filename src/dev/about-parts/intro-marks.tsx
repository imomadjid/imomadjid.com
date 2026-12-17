import { FastWord } from '#/components/about/intro-marks/fast-word'
import { LogoName } from '#/components/about/intro-marks/logo-name'
import { MessyBomb } from '#/components/about/intro-marks/messy-bomb'
import { WavingHey } from '#/components/about/intro-marks/waving-hey'
import { RevealCopy, aboutLeadClass } from '#/components/about/shared/copy'
import { aboutCopy } from '#/lib/about/copy'
import { cn } from '#/lib/utils'

import type { AboutPart } from '../about-parts-fixture'

// The intro's first marks as the homepage sets them: the wave on “Hey”, the logo becoming “Imo”,
// “fast-paced” running and the sticker-bomb on “messy”. The anchors keep the punctuation that
// follows a word on its line (“Hey,”, “Imo.”, “fast-paced,”).

function Intro() {
  return (
    <p className={cn(aboutLeadClass, 'isolate [--enter-index:1]')}>
      <RevealCopy
        text={aboutCopy.intro}
        anchors={{
          'Hey,': <WavingHey />,
          'Imo.': <LogoName />,
          'fast-paced,': <FastWord />,
          messy: <MessyBomb />,
        }}
      />
    </p>
  )
}

export const parts: AboutPart[] = [
  {
    id: 'intro-marks-intro',
    name: 'Intro marks',
    note: 'Each mark starts once its word is in focus: the hand waves, the logo turns into “Imo”, “fast-paced” dashes and the stickers slap on by “messy”. Hover the hand (a lean), “Imo” (holds the logo), “fast-paced” (moving the pointer leans it) and “messy” (the bomb; click to keep it). Press the hand to wave, “Imo” to turn it, “fast-paced” for a burst. Tab through: each is a button.',
    Demo: Intro,
  },
]
