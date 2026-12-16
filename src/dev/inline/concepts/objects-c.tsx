import type { InlineConcept } from '../kit'
import { webMobileMorph } from '../objects/morph'

// The "objects" batch, part three: the device that keeps changing, in the Apple ecosystem.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-web-mobile-morph',
    name: 'Web-to-mobile morph glyph',
    lens: 'Work & proof',
    note: 'One small device in the Academy sentence, between “Apple” and “ecosystem”, that keeps changing: an iPhone 18 Pro in Burgundy, a closed iPhone Duo, an iPad Pro, then a MacBook Pro with its Dynamic Island, every three and a half seconds, each showing its own default wallpaper. Every part (frame, bezel, screen, cutout, hinge, base) is the same rounded box reshaped on a spring, so it is one object changing, not four pictures swapping. Hover the device to hold and lift it; click it, or press Enter on it, to step on. The Symbols chip draws the same four as line symbols in the manner of SF Symbols, morphing the same way.',
    changed:
      'Moved from “web and mobile” in the Meeting.ai sentence, which is plain again, to the Academy sentence: “the Apple [device] ecosystem”, kept on one line with both words. Hovering “web” or “mobile” went with it, as neither word is in this sentence.',
    needs:
      'Your note said between “Apple” and “environment”; this reads that as “the Apple ecosystem” (the sentence’s “environment” comes later, after “mentors”): say if you meant elsewhere. Frames, bezels and cutouts are drawn about twice life size, the least that shows at text size. The MacBook Pro wallpaper matches Apple’s marketing but came by way of iClarified, not an Apple download. The symbols are hand-drawn look-alikes, not SF Symbols, and the foldable one is our own design: no official one was found.',
    credits: 'Wallpapers © Apple, used small as screen fills (wallpapers/NOTICE.txt).',
    Demo: webMobileMorph,
  },
]
