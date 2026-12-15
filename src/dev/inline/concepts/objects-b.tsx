import type { InlineConcept } from '../kit'
import { meetingTrio } from '../objects/meeting'
import { scalesDemo } from '../objects/scales'

// The "objects" batch, part two: objects that tell the work's story.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-scales',
    name: 'Scales that tip under stress, then settle',
    lens: '3D objects',
    note: 'A die-cut sticker of a balance scale after “legal situations”, gold on indigo with a white rim, stuck on a little askew. It starts tipped and springs level as the paragraph lands (anxious, then calm), then barely sways. Hover it and the sticker lifts, its nearest corner curls and the beam tips toward your pointer; hover “high-stress, anxious” to tip it and “help Americans” to level it. Click to drop a weight on the lighter pan.',
    changed:
      'Now a die-cut sticker with a white rim and soft shadow whose corner peels under the pointer, drawn in colour so it shows at rest; the clay and hairline looks are gone.',
    credits: 'Peel after ui-topia’s sticker-peel, by way of the lab’s stickers helpers.',
    Demo: scalesDemo,
  },
  {
    id: 'objects-meeting-trio',
    name: 'Before, during, after: a meeting in three objects',
    lens: '3D objects',
    note: 'A calendar with a reminder on its corner, a mic with its levels up and a chat bubble mid-reply, after “before”, “during” and “after”. They play as one story, left to right, as the paragraph lands and every eight seconds after. Hover one and it lifts and stays live; hover “meetings” to run the story; click the mic.',
    changed:
      'The pale clay became colour (Fluent’s calendar and mic, a blue bubble) and each detail now shows at rest: the reminder dot, the green levels, the typing dots. The story replays by itself.',
    credits: 'Fluent UI Emoji 3D (MIT); bubble drawn in SVG.',
    Demo: meetingTrio,
  },
]
