import type { InlineConcept } from '../kit'
import { webMobileMorph } from '../objects/morph'

// The "objects" batch, part three: the device that keeps changing.

export const concepts: InlineConcept[] = [
  {
    id: 'objects-web-mobile-morph',
    name: 'Web-to-mobile morph glyph',
    lens: 'Work & proof',
    note: 'One small device after “web and mobile” that keeps changing: an iPhone 18 Pro in Burgundy, a closed iPhone Duo, an iPad Pro, then a MacBook Pro with its Dynamic Island, every three and a half seconds, each showing its own default wallpaper. Every part (frame, bezel, screen, cutout, hinge, base) is the same rounded box reshaped on a spring, so it is one object changing, not four pictures swapping. Hover “web” for the MacBook or “mobile” for the iPhone; hover the device to hold and lift it; click it, or press Enter on it, to step on. The Symbols chip draws the same four as line symbols in the manner of SF Symbols, morphing the same way.',
    changed:
      'Redrawn to proportions measured off Apple’s product images, each with its real default wallpaper; the MacBook Pro has its Dynamic Island, and a closed iPhone Duo joins the loop. A Symbols chip swaps the drawings for SF-style line symbols.',
    needs:
      'Frames, bezels and cutouts are drawn about twice life size, the least that shows at text size. The MacBook Pro wallpaper matches Apple’s marketing but came by way of iClarified, not an Apple download. The symbols are hand-drawn look-alikes, not SF Symbols, and the foldable one is our own design: no official one was found.',
    credits: 'Wallpapers © Apple, used small as screen fills (wallpapers/NOTICE.txt).',
    Demo: webMobileMorph,
  },
]
