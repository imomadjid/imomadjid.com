import { AcademyPill } from '#/components/about/academy/academy-pill'
import { AppleDevice } from '#/components/about/academy/apple-device'
import { RevealCopy } from '#/components/about/shared/copy'
import { InsanelyGreat, SteveJobs } from '#/components/about/type/steve'
import { PillPreviews } from '#/components/about/work/previews'
import { aboutCopy } from '#/lib/about/copy'

import type { AboutPart } from '../about-parts-fixture'

// The academy package: the WWDC25 stickers on the Academy pill and the device between “Apple”
// and “ecosystem”, each in the Academy paragraph, then the paragraph as the homepage sets it
// (with the type package's Steve Jobs and his words).

function Stickers() {
  return (
    <PillPreviews>
      <p className="[--enter-index:3]">
        <RevealCopy
          text={aboutCopy.academy}
          anchors={{ 'the Apple Developer Academy': <AcademyPill /> }}
        />
      </p>
    </PillPreviews>
  )
}

function Device() {
  return (
    <p className="[--enter-index:3]">
      <RevealCopy text={aboutCopy.academy} anchors={{ 'Apple ecosystem': <AppleDevice /> }} />
    </p>
  )
}

function Paragraph() {
  return (
    <PillPreviews>
      <p className="[--enter-index:3]">
        <RevealCopy
          text={aboutCopy.academy}
          anchors={{
            'the Apple Developer Academy': <AcademyPill />,
            'Apple ecosystem': <AppleDevice />,
            'Steve Jobs': <SteveJobs />,
            '“insanely great.”': <InsanelyGreat />,
          }}
        />
      </p>
    </PillPreviews>
  )
}

export const parts: AboutPart[] = [
  {
    id: 'academy-stickers',
    name: 'WWDC25 stickers on the Academy pill',
    note: 'The pill is sketched in by the pen; once it is glass, “hellllllo” slaps on and is written, and Clarus lands after it. Hover the pill to fan them apart; press “hellllllo” to write it again and Clarus to turn her round. The pill’s window opens under it.',
    Demo: Stickers,
  },
  {
    id: 'academy-device',
    name: 'The device between “Apple” and “ecosystem”',
    note: 'An iPhone 18 Pro, an iPhone Duo, an iPad Pro and a MacBook Pro, each with its wallpaper, every 3.5 s in view. Rest the pointer on it to hold it; press or tap it for the next. Under reduced motion it rests on the iPhone and a press changes it at once.',
    Demo: Device,
  },
  {
    id: 'academy-paragraph',
    name: 'The Academy paragraph',
    note: 'As the homepage sets it, with the type package’s Steve Jobs and “insanely great.”',
    Demo: Paragraph,
  },
]
