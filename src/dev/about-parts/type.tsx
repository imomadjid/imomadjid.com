import { RevealCopy, aboutLeadClass } from '#/components/about/shared/copy'
import { DesignEngineer } from '#/components/about/type/design-engineer'
import { Discipline } from '#/components/about/type/discipline'
import { FigmaHow } from '#/components/about/type/figma-how'
import { LastingImpression } from '#/components/about/type/lasting-impression'
import { InsanelyGreat, SteveJobs } from '#/components/about/type/steve'
import { aboutCopy } from '#/lib/about/copy'
import { cn } from '#/lib/utils'

import type { AboutPart } from '../about-parts-fixture'

function Intro() {
  return (
    <p className={cn(aboutLeadClass, 'isolate [--enter-index:1]')}>
      <RevealCopy
        text={aboutCopy.intro}
        anchors={{
          design: <Discipline name="design" />,
          engineering: <Discipline name="engineering" />,
          product: <Discipline name="product" />,
          'design engineer.': <DesignEngineer />,
        }}
      />
    </p>
  )
}

function Academy() {
  return (
    <p className="[--enter-index:3]">
      <RevealCopy
        text={aboutCopy.academy}
        anchors={{ 'Steve Jobs': <SteveJobs />, '“insanely great.”': <InsanelyGreat /> }}
      />
    </p>
  )
}

function Taste() {
  return (
    <p className="[--enter-index:4]">
      <RevealCopy
        text={aboutCopy.taste}
        anchors={{ how: <FigmaHow />, 'lasting impression': <LastingImpression /> }}
      />
    </p>
  )
}

export const parts: AboutPart[] = [
  {
    id: 'type-trio',
    name: 'The disciplines and the hearts',
    note: 'Design, engineering and product in Newsreader, Geist Mono and Allo at 640, each led by its rose mark, which pops on as the word comes into focus and lifts on hover. “design engineer.” in Geist Serif, its dots turning into beating hearts; hover swells them, a press turns them back into dots.',
    Demo: Intro,
  },
  {
    id: 'type-steve',
    name: 'Steve Jobs, in Apple’s old serif',
    note: 'The glasses drop onto the line, the name pulls tight and the six colours draw in. Hover pushes the glasses up the nose and thickens the colours.',
    Demo: Academy,
  },
  {
    id: 'type-taste',
    name: 'Figma’s selection on “how”, and the glowing impression',
    note: 'Hover or focus “how” for its tab and toolbar; press it or use the arrow keys for another face. “lasting impression” charges on the light wall and glows on the dark; hover it for the charge, press it to switch the theme.',
    Demo: Taste,
  },
]
