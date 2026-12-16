import type { InlineConcept } from '../kit'
import { AvatarDemo } from '../live/avatar'

// The "live" batch, part three: a wildcard on the avatar.

export const concepts: InlineConcept[] = [
  {
    id: 'live-inline-avatar',
    name: 'Poke Imo too much',
    lens: 'Wildcards',
    note: 'An easter egg on the homepage’s avatar, shown here on a stand-in for it, so there is nothing to see at rest. Poke the photo and it wobbles, a little more each time. Poke it five times in a row and two hands grab it and lunge out of the page at you, carrying his face with them: it grows on exactly the hands’ curve, never stops, and fades out as they fly past, two thirds of a second in all. The photo itself never leaves the row. Enter or Space pokes too. With reduced motion nothing moves: the hands only fade in around the photo and out again.',
    changed:
      'The face now grows on the hands’ own keyframes and curve instead of its own spring, with no hold up close, and fades out on its way at you instead of flying back; the photo stays in the row throughout.',
    needs:
      'The hands image came from Pinterest; its licence is unknown, so swap it for one Imo owns before this ships. (The lab holds a cut-out copy of it, hands-cutout.webp, with the white background removed so it works on dark pages.) The avatar file is 144 px, so the face is soft as it comes at you: a copy of the photo at about 1000 px would keep it sharp. Five pokes, each within 0.7 s of the last, is my guess at “spams”.',
    credits: 'Imo’s avatar from the homepage; hands photo of unknown origin (see above).',
    Demo: AvatarDemo,
  },
]
