import { Jakarta } from '#/components/about/jakarta/jakarta'
import { RevealCopy, aboutLeadClass } from '#/components/about/shared/copy'
import { aboutCopy } from '#/lib/about/copy'
import { cn } from '#/lib/utils'

import type { AboutPart } from '../about-parts-fixture'

function Intro() {
  return (
    <p className={cn(aboutLeadClass, 'isolate [--enter-index:1]')}>
      <RevealCopy text={aboutCopy.intro} anchors={{ Jakarta: <Jakarta /> }} />
    </p>
  )
}

export const parts: AboutPart[] = [
  {
    id: 'jakarta-globe-weather',
    name: 'Jakarta: the globe and its weather',
    note: 'Once “Jakarta” has come into focus its weather comes in (from /api/weather) with its sky, and the globe’s renderer loads at the next idle moment, swaying either side of the city. Hover or focus the globe for Jakarta’s time; press it to dive into the map (drag, wheel, arrows, + and −; Escape or a press closes it). Hover, focus or tap the word for the weather.',
    Demo: Intro,
  },
]
