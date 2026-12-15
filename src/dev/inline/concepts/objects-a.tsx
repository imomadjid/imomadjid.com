import type { InlineConcept } from '../kit'
import { sunMoonCoin } from '../objects/coin'
import { globeDemo } from '../objects/globe'
import { roomLitPin } from '../objects/lit'
import { notoLottie } from '../objects/lottie'
import { waveDemo } from '../objects/wave'

// The "objects" batch, part one: Jakarta's pin, globe and coin, and the hello.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-room-lit-pin',
    name: 'Room-lit clay pin',
    lens: '3D objects',
    note: 'A matte clay pin before “Jakarta”, lit by the room: drag the sun dial and its shadow and highlight follow. It drops onto its shadow as the paragraph lands; hover lifts it (watch the shadow), press squashes it. “light everything” lights more objects the same way.',
    needs:
      'In production, real Sunlit shadows for inline objects need a shadow-only flag on glassPanes (src/shaders/ambient-surface.wgsl, src/lib/sunlit-scene.ts), sharing the four pane slots with the Doohickeys cards.',
    credits: '3dicons (CC0); Fluent UI Emoji 3D (MIT).',
    Demo: roomLitPin,
  },
  {
    id: 'objects-globe',
    name: 'Globe with Jakarta’s real day and night',
    lens: '3D objects',
    note: 'A tiny globe after “Jakarta”, Java facing you, its terminator where the sun really is now (city lights at night). It turns into place as the paragraph lands; hover spins it once and shows Jakarta’s time, drag it by hand and let go to watch it spring home.',
    credits: 'Land from Natural Earth (public domain).',
    Demo: globeDemo,
  },
  {
    id: 'objects-sun-moon-coin',
    name: 'Sun and moon coin that knows if Imo’s asleep',
    lens: '3D objects',
    note: 'A clay coin after “Jakarta”: sun by day there, moon by night, and a moon with a “z” while Sleep Focus is on (try “preview asleep”). Hover tilts it toward you; click flips it with a line about Jakarta’s hour, and it flips back by itself. “sticker” peels and slaps die-cut stickers instead.',
    credits: '3dicons (CC0); stickers from Fluent UI Emoji 3D (MIT).',
    Demo: sunMoonCoin,
  },
  {
    id: 'objects-wave-hand',
    name: 'Wrist-pivot wave on “Hey”',
    lens: '3D objects',
    note: 'A glossy Fluent hand between “Hey” and the comma waves once from the wrist as the paragraph lands. Hover for a shorter wave, click to wave again. “Noto animated” swaps in Noto’s animated hand on hover instead.',
    credits: 'Fluent UI Emoji 3D (MIT); animated emoji by Google Noto Emoji, CC BY 4.0.',
    Demo: waveDemo,
  },
  {
    id: 'objects-noto-lottie',
    name: 'Noto animated emoji, played as you reach them',
    lens: '3D objects',
    note: 'Three Noto emoji that sit still like ordinary emoji, then each play once, in reading order, as the paragraphs scroll into view. Hover or click one to play it again. Lottie loads only once they’re in view.',
    needs:
      'A CC BY 4.0 credit line if shipped; the globe animation is 196 KB, so it must stay lazy.',
    credits: 'Animated emoji by Google Noto Emoji, CC BY 4.0; lottie-web (MIT).',
    Demo: notoLottie,
  },
]
