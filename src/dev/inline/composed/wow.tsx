import { play } from 'cuelume'
import { useState } from 'react'
import type { RefObject } from 'react'

import { wakeSound } from '#/lib/sound'

import { IridescentWord } from '../concepts/ink-c'
import type { WaveHandle } from '../ink/glimm-box'

/**
 * “wow”, popped, in holographic foil (ink-wow-pop), as the word alone. The concept's own
 * component holds its whole paragraph; the word is the concept's. `wave` is the
 * GlimmBox round the paragraph the word is in, which its wave spreads through.
 */
export function WowWord({ wave }: { wave: RefObject<WaveHandle | null> }) {
  // When it mounted: the box remounts the word as it nears the screen, and only a word mounted
  // before the pop is due pops in.
  const [born] = useState(() => performance.now())
  return (
    <IridescentWord
      born={born}
      onPress={(element) => {
        wakeSound()
        // One wave at a time: the box turns a press away while one is out.
        if (wave.current?.play(element)) play('success')
      }}
    />
  )
}
