import type { InlineConcept } from '../kit'
import { cameraPrint } from '../objects/camera'
import { laptopDemo } from '../objects/laptop'
import { meetingTrio } from '../objects/meeting'
import { scalesDemo } from '../objects/scales'

// The "objects" batch, part two: objects that tell the work's story.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-scales',
    name: 'Scales that tip under stress, then settle',
    lens: '3D objects',
    note: 'A clay balance scale after “legal situations” starts tipped and springs level as the paragraph lands: anxious, then calm. Hover it to tip it toward your pointer, hover “high-stress, anxious” to tip it, “help Americans” to level it. Click to drop a weight on the lighter pan. Try the hairline and sticker looks.',
    credits: 'Sticker from Fluent UI Emoji 3D (MIT).',
    Demo: scalesDemo,
  },
  {
    id: 'objects-meeting-trio',
    name: 'Before, during, after: a meeting in three objects',
    lens: '3D objects',
    note: 'A calendar, a mic and a chat bubble in one clay, each with a live detail that plays once as the paragraph lands, left to right: the calendar flashes, the mic’s levels bounce, the bubble types. Hover “meetings” to replay the story, or one object for its own detail; click the mic.',
    credits: '3dicons (CC0); calendar drawn in CSS.',
    Demo: meetingTrio,
  },
  {
    id: 'objects-laptop',
    name: 'A laptop that opens on “design engineer”',
    lens: '3D objects',
    note: 'A CSS 3D laptop after “design engineer” opens as the paragraph lands, onto a miniature of this homepage. Bring the pointer near and it turns toward you; hover and its screen swaps between design (a selection box) and engineering (code). Click to shut and reopen it. Compare the PNGs with the chips.',
    credits: 'Fluent UI Emoji 3D (MIT); 3dicons (CC0).',
    Demo: laptopDemo,
  },
  {
    id: 'objects-camera-print',
    name: 'Camera that prints an instant photo',
    lens: '3D objects',
    note: 'Paragraph four names the X-T30 he shoots on. Hover the camera (or tap it) and an instant print of one of the Gallery’s featured photos slides out of its top, developing as it comes, its film recipe on the chin; each hover prints the next. Click for the flash.',
    needs:
      'Imo’s OK on adding the X-T30 clause to paragraph four (the camera is already named in the Gallery).',
    credits: 'Camera cut-out from the Gallery; clay camera from 3dicons (CC0).',
    Demo: cameraPrint,
  },
]
