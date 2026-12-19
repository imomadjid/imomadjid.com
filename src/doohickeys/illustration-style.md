# Drawing a doohickey's hero

Each doohickey's card holds a hero: a small drawing of the thing it's about, in a real setting. The same drawing sits in the homepage's card, flies into the open card, paints a direct visit's cover and makes the doohickey's social card, so it has to read at every size.

These rules came out of the Pseudo Glass hero. They aren't about glass: whatever a doohickey shows (a component, an interaction, a material), draw it the same way.

## The subject, and everything else

- **Draw one subject for real.** The element the doohickey is about is the real thing, rendered with the doohickey's own code (Pseudo Glass's hero uses the `pseudo-glass` surface itself, not a picture of it). Nothing else in the drawing is.
- **Everything else is context, in faint outlines.** The device, the rest of the interface and its content are drawn as 1 px outlines in a faint neutral (`neutral-300`, `neutral-700` in dark), and their text in a slightly stronger faint grey (`neutral-400`, `neutral-500` in dark), like a blueprint. Context only has to make the subject recognisable; it never competes with it.
- **Keep the subject clear.** Context doesn't overlap the subject unless the real interface does. In the real Messages, bubbles end above the composer, so in the hero nothing passes under the glass.
- **Don't overdo it.** One small, familiar scene, not a busy screen. If a detail doesn't help the subject read, leave it out.

## A real scene at its real proportions

- **Pick a real interface people know,** where the subject actually appears (Messages' composer for glass). Look at real screenshots or the real app, not design mockups.
- **Measure it.** Take its geometry from the real thing, in its own units (points for iOS): from a simulator capture where possible, otherwise from a sharp screenshot. Keep the numbers in one file (`pseudo-glass/composer-scene.ts`) with where each came from.
- **Keep its proportions.** Crop the scene, don't rearrange it: no header pulled down next to the composer to fill space.
- **Use real content.** Real text at the real font size, not grey pills, and real symbols.
- **Set all text in Allo,** the site's font, as the page around it is: inherit it, never set a `font-family` (no `system-ui`, no SF Pro) and never squeeze or stretch it to another font's width (`textLength`). Where a shape is as wide as its text, as a bubble is, measure the text in Allo and size the shape to it.
- **Copy the details people notice,** such as a bubble's tail, traced from the real outline.

## Framing in the card

- **Size it in container units** (`--pt`, one point of the drawing in `cqw`), so one drawing fits the card, the open card, the cover and the social card.
- **Padding:** the scene spans 76% of its box's width, 12% clear on either side. Below it, 12% of the width in the open card and 17% in the homepage's card, which stands it a little higher. A short box shrinks the whole scene rather than cropping the subject.
- **Anchor the subject to an edge and let the context run off the other.** The composer sits near the foot; the conversation runs on up off the top of the card, so a taller box simply shows more of it.
- **Fade the context where it meets the box's edge.** A mask on the outline layer only (never on the subject) fades from the box's top edge, or from the drawing's own top where a tall box shows all of it, so nothing ends in a hard cut.
- **Theme-aware:** check it in light and dark. The outlines and grey text have a dark pair; the subject follows its own theme.

## In motion and in the page

- **It flies as one shared element** (`data-doohickey-shared`) from the card into the open card. Only the card and the cover clip it: clipping it in the open view cut it off mid-flight.
- **In the card it's only a picture:** `aria-hidden`, nothing focusable, since the card is a link. Describe it in the doohickey's `cardAlt` in `list.ts`.
- **Small motion only where the real thing moves,** and none with reduced motion (the caret blinks; nothing else does). A card may also play its subject's own interaction by itself while it's on screen, with no cursor, as the Model Picker's does (`model-picker/demo.ts`); it stops the moment the doohickey opens, so what flies is at rest.
- **Stacking:** a subject with a `-z-10` layer (as Button's glass is) needs an `isolate` parent, or the layer drops behind the whole page and the context shows through it sharp.

## Worked example: Pseudo Glass

The bottom of an iPhone 18 Pro in Messages typing "it's just CSS" (`pseudo-glass/composer.tsx`, `sample: 'composer'` in `list.ts`). Only what iOS 27 draws in Liquid Glass is pseudo glass: the add button, the text field and its send button, tinted iOS's system blue. The phone and the conversation are outlines.

Its geometry, in points, measured in the iOS 27.2 simulator's Messages at 3x (a UI test sent two messages in an existing conversation):

- The composer: a 40 pt add button and field, 12 pt apart, a 38 x 26 pt send button 7 pt in, 28 pt in from the screen's sides and bottom with the keyboard down.
- The bubbles: 40 pt tall, 16 pt in, 4 pt apart in a run and 12 between senders, as wide as their text in Allo at 17 pt plus 13.9 pt a side.
- Their tail, traced into `tailOutline`: it droops under the corner, its tip 8.4 pt in and 6.7 pt down.
- "Delivered": 11 pt semibold, its baseline 16.3 pt under the bubble, ending 37.3 pt in, left of the tail.

The scene is 432 x 516 pt and its lowest 280 pt always show; the conversation runs up off the top (eight bubbles). The chat lines are placeholder wording, not Imo's.
