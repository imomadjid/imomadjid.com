# Design

How the site looks and moves. `AGENTS.md` says where things live in the code; this file says what
values to reach for and why.

## Motion

The site moves the way iOS and macOS do. The values below are Apple's own, as Raphael Salaja read
them out of SpringBoard, SpringBoardHome and UIKitCore (iOS 27.0 Simulator), SpringBoard's
settings objects, and recordings sampled at 120 Hz, then checked against SwiftUI's `Spring` on
macOS 27.0.1 ([The Apple Doesn't Fall Far From the Tree](https://www.raphaelsalaja.com/work/apple),
4 November 2026). Reach for these before inventing a curve, and say in a comment when a value is
our own guess or tuning rather than Apple's.

### Springs, not durations

Anything that moves on its own uses a spring. A spring is a **response** (seconds: roughly how long
the move takes) and a **damping ratio** (1 settles without overshoot; below 1 overshoots). SwiftUI's
**bounce** is the same ratio turned round:

```ts
// bounce 0 is a damping ratio of 1, 0.3 is 0.7, and -0.3 is 1 / 0.7 (overdamped).
const dampingRatio = bounce >= 0 ? 1 - bounce : 1 / (1 + bounce)

// What a physics solver needs, at a mass of 1:
const stiffness = ((2 * Math.PI) / response) ** 2
const damping = (4 * Math.PI * dampingRatio) / response
```

UIKit and SwiftUI share this conversion (it matched all 12 springs sampled from SwiftUI to ten
decimal places). Springs keep their velocity when they are retargeted, so an interrupted move turns
round from where it is instead of restarting: prefer a spring wherever a gesture or a second click
can arrive mid-flight.

**Our convention.** `spring(response, bounce)` in `src/lib/transition.ts` takes Apple's response
and bounce, and the site's own solvers read it that way (`springOf` and `cssSpring` in
`src/lib/flight-springs.ts`, used by the Gallery's flights, the page recede and the readout).
**Motion does not**: its `visualDuration` is the response divided by 1.2 (Motion 15 builds its
stiffness from `2π / (visualDuration × 1.2)`), though its `bounce` maps to the damping ratio exactly
as Apple's does. So a `spring(0.5)` handed straight to `motion/react` runs at a 0.6 s response. Hand
Motion a spring through `toMotion` in `src/lib/transition.ts`, which divides the response by 1.2.

### Apple's springs

| Name                                   | Response | Damping ratio | Where Apple uses it                                    |
| -------------------------------------- | -------- | ------------- | ------------------------------------------------------ |
| SwiftUI `.smooth`, `.spring`           | 0.5 s    | 1             | The default. Rises without overshoot.                  |
| SwiftUI `.snappy`                      | 0.5 s    | 0.85          | Overshoots by under 1%.                                |
| SwiftUI `.bouncy`                      | 0.5 s    | 0.7           | Overshoots by about 5%.                                |
| SwiftUI `.interactiveSpring`           | 0.15 s   | 0.85          | Following a finger.                                    |
| `UISpringTimingParameters()`           | 0.344 s  | 1             | Sheets. (Mass 3, stiffness 1000, damping 500.)         |
| App open: the card                     | 0.24 s   | 1             | `genieFullScreenCenterRowZoomUpSettings`.              |
| App close: the card                    | 0.336 s  | 1             | `iconZoomDownSettings`.                                |
| Home Screen shrinking and growing back | 0.7 s    | 0.88          | Behind an opening and closing app, to a scale of 0.88. |

Pitfalls:

- **0.55 s at 0.825 is not "Apple's default".** It is the default of the older
  `spring(response:dampingFraction:)`, not what `.spring` is now (0.5 s at 1).
- **Core Animation never overdamps.** A `CASpringAnimation` whose ratio works out above 1 moves as
  a spring of ratio exactly 1 at the response its mass and stiffness give. Don't reach for an
  overdamped spring to look "more Apple".
- **UIKit's `usingSpringWithDamping:` takes a duration, not a response**: it solves for the
  stiffness that lands within 0.075% of the end at that duration (0.1% at a ratio of 1). A 0.5 s
  animation at 0.8 is a stiffness of 323.59; at 1, 341.02.

### Curves

Where Apple doesn't spring, it uses Core Animation's four timing curves, which are CSS's keywords:

| Core Animation  | Cubic Bézier         | CSS           |
| --------------- | -------------------- | ------------- |
| `default`       | (0.25, 0.1, 0.25, 1) | `ease`        |
| `easeIn`        | (0.42, 0, 1, 1)      | `ease-in`     |
| `easeOut`       | (0, 0, 0.58, 1)      | `ease-out`    |
| `easeInEaseOut` | (0.42, 0, 0.58, 1)   | `ease-in-out` |

`UIView.animate(withDuration:)` with no options, and SwiftUI's `.easeInOut`, are `easeInEaseOut`
over 0.35 s. Keep curves for what has no momentum to carry (a fade, a colour, a one-shot reveal);
anything that can be interrupted or follows a gesture springs.

A spring can also run in CSS as a sampled `linear()` easing (`cssSpring`), which plays it back
faithfully but can't carry its speed into a new target when it's interrupted. Use it for moves
that aren't retargeted.

### Opening out of something, and back

How SpringBoard opens an app from its icon, and the model for anything that opens out of the thing
that was pressed (the Gallery's photos and See more grid fly this way):

- **Scale and crop, never resize.** The full-size app is scaled down to the icon's width and
  cropped to its height, so it is never squashed and never laid out again mid-flight. Scale, crop
  and centre ride one spring: 0.24 s at 1 opening, 0.336 s at 1 closing.
- **What's behind recedes.** The Home Screen shrinks to 0.88 on a slower 0.7 s spring at 0.88, and
  grows back on the same spring as the app closes.
- **The frame bends.** The card is drawn through a 3 x 3 mesh, each vertex on its own spring.
  SpringBoard turns the icon's height on screen into a `genieAmount` from −1 (top) to 1 (bottom),
  scaled by 0.75 above the middle, and spreads the rows' responses either side of the card's spring
  by up to half of it. The row farthest from the icon is fastest on the way out and slowest on the
  way back: a stretch out of the icon, and a funnel back into it. (Safari in the Dock, at 0.84,
  opens on 0.139, 0.282 and 0.341 s and closes on 0.478, 0.277 and 0.194 s; Settings, near the
  middle, hardly bends.) On an iPhone the sideways amount is always 0, so the bend is only
  vertical.
- **The mesh is a surface, not straight lines.** Core Animation draws the vertices as a cubic
  B-spline surface, edges reflected so the outline still runs through the corners: an edge vertex
  pulled out by 0.15 draws the edge out to 0.1.
- **Corners have their own spring.** Not the icon's radius scaled, and not an interpolation from
  icon (16.64 pt) to screen (62 pt). The radius springs in the layer's unscaled space towards half
  the window's shorter side (201 pt), then the same spring is retargeted: to the screen's 62 pt
  opening (10 ms after the card starts), or to the icon's radius over the card's starting scale
  (104.5 pt, so it lands as exactly the icon's corners) closing (0.12 s in). Interpolating instead
  is up to 16 pt off on an open and 37 pt on a close.
- **A crossfade hides the swap.** A copy of the icon fades into the app over its first 0.15 s, and
  back over the last fifth of the way in. These two are Salaja's guesses, not measured.

### How the site applies it

- Springs that land a thing in place have no bounce, as Apple's open and close do. Bounce is for
  what is thrown or released: a spring with bounce reads as a zoom or a wobble on an outline or a
  frame (the Gallery's `navigate.frame` is bounce-free for that reason).
- Apple's close is not quicker than its open: the card zooms down on 0.336 s against 0.24 s up,
  and the Home Screen grows back on the same 0.7 s spring it shrank on. Where the site closes
  quicker (the Gallery's `expand.close`, `recede.close`), that is our own choice: say so beside the
  value.
- What follows a pointer 1 : 1 doesn't spring while held; on release it springs on from the
  pointer's speed (`.smooth`, carrying velocity), or `.interactiveSpring` where it trails a finger.
- With reduced motion, moves jump or crossfade; nothing slides, scales or bounces.
- The Gallery's timing lives in `src/lib/gallery-settings.ts` and says where each value is Apple's
  and where it is tuned by eye. Keep those comments honest when a value changes.

## Glass

The site's controls and cards are glass after iOS 26's Liquid Glass, in three kinds. All of it is
fitted to captures from iOS, not drawn by eye: change a value by refitting, not by nudging it.

### Static glass

A CSS surface: the `glass-surface` utility (`src/theme.css`) stacks its layers, and `shadow-glass`
adds the rim light, edge crescents and drop shadow. Both draw from tokens in `src/styles.css`.

- **Light** is a white fill, near opaque at the top and bottom rim and half see-through in the
  body (`--glass-fill-light`), fitted to iOS 26 captures at 3x on white and on `#f2f1f6`. One
  backdrop can't tell the fill's colour from its opacity, so refit against both.
- **Dark** adds light, as iOS does (out ≈ 0.95 × backdrop + a constant): a white fill at about 13%
  alpha (`--glass-fill-dark`), fitted on `#1c1c1e` and black. Keep it a white alpha fill;
  `mix-blend-mode: plus-lighter` breaks under the buttons' `isolate`.
- The theme follows the Sunlit scene's tone (`data-scene-tone`), not only the `.dark` class, so
  glass turns with the text at sunset.
- **Pressed**, the surface pulls in 1 px per side: 180 ms on `cubic-bezier(0.23, 1, 0.32, 1)` out,
  80 ms in, with the hover and press overlays (`bg-hover`, `bg-active`) on an 80 ms `ease`
  (`src/lib/glass.ts`).

Where it appears: the homepage's link buttons (`LinkButton`), any `Button` or `IconButton` with
`glass="static"` (the lightbox's arrows), and the Doohickeys cards.

### Tinted glass

`tint-*` colours a glass `Button` as SwiftUI's `.tint()` does: an opaque tint under a soft-light
edge shine, fitted to the iOS 27 simulator (`tools/glass-tints`). Use a palette step, never an
opacity modifier, since a translucent tint reads as disabled. The label turns white below
oklch L 0.75. Dark tinted glass drops the rim light and outer ring.

### Live glass

`glass="live"` refracts, frosts and tones what is actually behind the control on WebGPU
(`src/lib/live-glass.ts`), fitted to iOS 27 (`tools/glass-live`): a frost at two scales, a bevel
that folds content in from the middle at the rim and leaves the middle unbent, and tone tables
that carry the rim light and hairline. It needs a source listing what is behind it, so it is used
only where that is known: the Gallery overlay's close button, over the photos. Without WebGPU,
under reduced transparency or on failure, it draws static glass. It presses as static glass does,
by scaling its canvas.

### Large surfaces

The fits come from buttons. Over a large area, dark glass's added light reads as a grey panel
rather than glass (iOS's own untinted `.regular` does too: 49 levels on the `#171717` page at the
cards' size). So the Doohickeys cards and the open card's frame (`glass-card`) are, in dark, iOS 27's
`.regular.tint(.black.opacity(0.5))`, fitted to the simulator at their size
(`tools/glass-doohickey`): a black shade over the fill and under the rim light, as iOS lays its tint
(`--glass-card-shade-dark`, 54%, for a body of 25 levels on the page's 23, iOS's), a faint sheen
inside the top and bottom rims, and no side rim, which a straight edge doesn't have in iOS
(`--glass-card-shadow-dark`). The card reads by its rims, a level or two over the wall. Of the
variants captured, 30% black stayed a grey panel (34) and 70% read as a hole (15); `.clear` is
brighter still. Light glass needs nothing. The shade is a registered, non-inheriting property, so
glass inside a card (the sample button) keeps its own look.

### Glass in the light

Glass that stands on the page (the Doohickeys cards) stands off the Sunlit wall, so the light falls
on it as on an object in the room, not as on print. The CSS still draws the glass; the light's
material shader adds how the room's light meets it, from the cards' rects
(`src/components/use-glass-panes.ts`):

- Its front is lit from where its ray to the sun lands on the wall, so the pattern on it is shifted
  toward the sun by its depth (28 px off the wall): where a slat crosses its edge, it breaks. That
  break is what reads as floating; 14 px read as frosted more than lifted, and was set aside.
- Its front stays crisp, as a frosted window shows sharp shadows on its own face, softened a
  little by light scattered inside it, over the wall behind it seen through its frost, blurred.
  That wall lies in the card's own shadow, except for a strip along the edges facing the sun.
- Its rounded edge (a quarter circle 3 px wide, as the glass's edge shine draws it) turns toward and
  away from the sun: the side facing it is a little brighter, the far side falls into shade, and
  where the edge mirrors the sun to the viewer, at glass's 4% reflectance, it glints. The glint is a
  speck on the corner facing the sun, a straight edge only mirroring a sun straight out from it.
- Its shadow falls away from the sun with a soft edge and a soft glow inside: the light it lets
  through, spread by its frost, which spills a little past the edge. It shows only where the sun
  falls. At 28 px off the wall the real sun would draw that edge crisp (a px or two), harder than
  the leaves' and slats', which the scene softens on purpose; a crisp edge read as harsh, so it is
  softened to at least 16 px either side (`shadowEdge`), as theirs are.
- How much it lets through and how much of its look is its own face follow the CSS glass: light
  glass is half white over the wall (lets through half, half its own face); dark glass is a thin
  white fill under a 54% black shade (lets through 40%, nearly all its own face, 0.95).

These were checked against a ray-traced reference of the same scene: the light pass rerun with its
receiver raised to the cards' fronts and the cards as occluders, and a supersampled sun mirrored off
the edge. The shader's light on the cards and their shadows lands within about 1% of it on average,
and the glint's energy within a few percent, on the same pixels. The shadow's soft edge departs
from it on purpose, along the outline only.

Large live glass isn't used for this: live glass bends only the photos and flat colour it's told
are behind it, can't see the light, and takes a canvas per element. Values are in `glass` in
`src/lib/ambient-settings.ts`.
