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

The site's controls are glass after iOS 27's Liquid Glass, in three kinds. All of it is
fitted to captures from iOS, not drawn by eye: change a value by refitting, not by nudging it.

### Static glass

A CSS surface: the `glass-surface` utility (`src/theme.css`) draws it in its `::before` and
`::after`, the surface itself keeping only its hover and press colour. `::after` frosts what's
behind and stacks the fill layers and the shadow (the hairline, rim light, edge crescents and drop
shadow) over the frost; in dark, `::before` first pulls the backdrop's brights down past a knee.
All of it draws from tokens in `src/styles.css`. Both themes are fitted to iOS 27 simulator captures of untinted `.regular`
glass at 3x (`tools/glass-tints`, its `plain` swatch, scored by `plainfit.py`).

- **Light** is a white fill, opaque in a thin top and bottom shine and about 60% opaque in the
  body, with a lighter grey band a fifth of the way down (`--glass-fill-light`), fitted on white
  and on `#f2f1f6`. One backdrop can't tell the fill's colour from its opacity, so refit against
  both. Its hairline sits outside the shape, darker on the sides, as iOS 27 draws it.
- **Dark** adds light, as iOS does (out ≈ 0.965 × backdrop + a constant): a white fill at about
  13% alpha (`--glass-fill-dark`), fitted on `#1c1c1e` and black and weighted toward the site's
  `#171717` wall. Keep it a white alpha fill; `mix-blend-mode: plus-lighter` breaks under the
  buttons' `isolate`.
- **The frost** (`--glass-frost`, `blur(12px) saturate(2)` in both themes) and, in dark, the
  **knee** (`--glass-knee-dark`: the backdrop clipped at 80 by two `brightness()` steps, at 40% under the frost; Safari
  merges neighbouring brightness steps without clamping, so a `blur(0.5px)` between them, hidden
  by the frost, makes it clamp) are fitted to the Photos captures over the Tokyo
  street (`tools/glass-compare`) and to the tint amount captures over three bands of the same
  photo, together with the light fill's opacity: inside the glass, away from the symbols, mean
  error 11.2 to 4.1 levels in light and 29.7 to 5.5 in dark on the phone stage, and 11.0 to 3.7
  and 24.2 to 4.7 on the desktop stage. iOS's dark glass follows its backdrop nearly 1:1 below about 80 and at under
  half the slope above; filters only scale, so the knee is a layer of its own. On a flat wall both
  change nothing (blur leaves a flat colour as it is, and the site's dark wall is under the knee),
  so the flat fits above hold. With nothing behind them, inside a filtered or fading ancestor (an
  entrance), both come out clear rather than grey. The two layers are pseudo-elements, not
  `z-index: -1` siblings, because most surfaces are `-z-10` and so their own stacking context, and
  a child's `backdrop-filter` can't see its parent's: the frost has to be the layer the fill sits
  on.
- **Tint amount** follows iOS 27's Tint Amount slider (Settings, Appearance, Liquid Glass), from
  Clear at 0% to Tinted at 100%; the fills and frost above are its 50% default. Over content the
  slider mostly moves the frost, from `blur(1px)` at 0% to `blur(15px)` at 100% (the photo's
  detail left inside the glass falls by about 20 times), and light glass's body lets more through
  the clearer it is, which only content or `#808080` shows: a near-white fill looks the same over
  white at any opacity. Above 50% iOS lays the scheme's base under the glass and, in dark, dims
  its added light midway, and at 100% dark's knee drops to 20%. `glass-0`, `glass-25`,
  `glass-75` and `glass-100` swap in the fill (`--glass-fill-<scheme>-<amount>`, written by
  `tools/glass-tints/amount.ts` from `src/lib/glass-amount.ts`) and the frost
  (`--glass-frost-<amount>`). Fitted to captures at each level over white, `#f2f1f6`, `#808080`,
  `#1c1c1e` and black and over three bands of the Tokyo photo (`tools/glass-tints`, the photo
  backdrops and a no-glass mode added to a scratch copy of its fixture): within 1.2 levels on the
  light flats and 2 on the dark ones at every level, and over the photo within 7.7 (light) and
  8.6 (dark) at 0%, falling to 1.3 and 3.2 at 100%. At 0% what remains is mostly the rim's
  lensing, which a filter can't bend.
- The theme follows the Sunlit scene's tone (`data-scene-tone`), not only the `.dark` class, so
  glass turns with the text at sunset.
- **Pressed**, the surface pulls in 1 px per side: 180 ms on `cubic-bezier(0.23, 1, 0.32, 1)` out,
  80 ms in, with the hover and press overlays (`bg-hover`, `bg-active`) on an 80 ms `ease`
  (`src/lib/glass.ts`).

Where it appears: the homepage's link buttons (`LinkButton`), any `Button` or `IconButton` with
`glass="static"` (the lightbox's arrows), and the controls in the first doohickey's hero, a
phone's message composer (`ComposerScene`), whose send button is tinted glass.

### Tinted glass

`tint-*` colours a glass `Button` as SwiftUI's `.tint()` does: a tint under a soft-light edge
shine, fitted to the iOS 27 simulator (`tools/glass-tints`). Use a palette step, never an
opacity modifier, since a translucent tint reads as disabled. The label turns white below
oklch L 0.75. Dark tinted glass drops the rim light and outer ring.

Over content, light tinted glass in iOS 27 lets about a tenth of the frosted backdrop through,
so a photo behind darkens it where the photo is dark. The tint is laid at 90% over the frost
alone (the fill steps aside), its colour pulled down so it still comes out as the fitted tint
over white (`--glass-tint-seen`, `--glass-tint-show`). A tint with a channel near or below
black (green-500 is outside sRGB) can't be pulled down, so it stays opaque. Against
`.regular.tint` captures over the Tokyo photo, blue-500 and red-500 moved from 7 to 18 levels
off to 2 to 4, blue-600 to 4 to 7; flat walls stay within about 1. Dark tints stay opaque: iOS
brightens them over a bright photo by a tenth of the difference and clips at white, which an
alpha blend can't do without going wrong over the dark wall, so they sit 4 to 15 levels off
over a photo.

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
rather than glass (iOS's own untinted `.regular` does too: 49 levels on the `#171717` page at a
352 pt square). So large glass (`glass-card`, used in the `/dev/inline` lab) is, in dark, iOS 27's
`.regular.tint(.black.opacity(0.5))`, fitted to the simulator at that size
(`tools/glass-doohickey`): a black shade over the fill and under the rim light, as iOS lays its tint
(`--glass-card-shade-dark`, 54%, for a body of 25 levels on the page's 23, iOS's), a faint sheen
inside the top and bottom rims, and no side rim, which a straight edge doesn't have in iOS
(`--glass-card-shadow-dark`). It reads by its rims, a level or two over the wall. Of the variants
captured, 30% black stayed a grey panel (34) and 70% read as a hole (15); `.clear` is brighter
still. Light glass needs nothing. The shade is a registered, non-inheriting property, so glass
inside a card keeps its own look.

### Not glass: content

Apple keeps Liquid Glass for controls and navigation, not content ("Don't use Liquid Glass in the
content layer", in the HIG's Materials page). So the Doohickeys cards, the open card's frame and its
server-painted cover are a faint fill on the wall (`cardFill` in `src/doohickeys/list.ts`: 4% black,
4% white in dark), which the Sunlit light falls on as on the wall, and only the controls on them
are glass. They were glass once, lit by the light's shader as panes standing 28 px off the wall
and checked against a ray-traced reference; that is in the history (`acc629d` to `3c7935a`) if a
glass object on the wall is ever wanted again.

## Icons

### Two sets

The site draws its icons from two sets, and picks by the icon, not by where it sits.

- **Tabler** (`@tabler/icons-react`) for the simple ones: a single line or two that already read
  at a glance, such as arrows, chevrons, close, an external link or a menu. Splitting them into
  two tones would only thin them. Size them to the 18 px grid wherever they sit beside a duo
  icon.
- **Fill Duo** (the `duotone-icons` skill, from
  [imomadjid/duotone-icons](https://github.com/imomadjid/duotone-icons)) for the richer ones,
  where there is a body to fill and a detail to set on it: the theme toggle's monitor, sun and
  moon, and the code block's copy (two sheets) and copied (a check on a round body). The body is
  filled at 40%, the details are solid on top, on an 18 px grid. Draw them with the skill, lint
  and preview them with its scripts, and keep them next to their component on the shared wrapper
  in `src/components/duo-icon.tsx`.

Don't mix the two in one control: both icons a control swaps between come from the same set.

### Weight: an icon matches its label

An icon beside a label draws its strokes as thick as the label's stems, so the two read as one
weight. A stroke is measured on screen, not in the icon's units: Tabler draws on a 24 grid, so
its `strokeWidth` renders at `strokeWidth × size / 24` px, and FF's Button and Tabs pass their
own (1.5, a 1 px line at 16 px), which is right only beside a light label.

Allo's stems, measured at 13 px (they scale with the size):

| Weight        | Stem at 13 px | Stem in em | Tabler `strokeWidth` at 16 px |
| ------------- | ------------- | ---------- | ----------------------------- |
| 400, regular  | 1.14 px       | 0.087      | 1.75                          |
| 500, medium   | 1.38 px       | 0.106      | 2                             |
| 600, semibold | 1.64 px       | 0.126      | 2.5                           |
| 700, bold     | 1.89 px       | 0.146      | 2.75                          |

So `strokeWidth = 24 × stem in em × font size / icon size`, rounded to the nearest quarter. The
figures' buttons (`Pill` in `src/doohickeys/figures/kit.tsx`) set 13 px semibold labels beside
16 px icons, at 2.5. Hold it on hover as well: FF thickens an icon under the pointer, but a label
doesn't get bolder, so an icon that does would outweigh it. A Fill Duo icon's solid details
follow the same rule where they are strokes; its filled body has no stroke to match.

### Swapping icons in place

When a control's icon stands for its state and the state changes (the theme toggle's three
themes, the copy button's copy and copied), the icons share one cell and swap in place, so the
change reads as a distinct morph rather than a cut:

- The one going shrinks to a quarter, blurs to 4 px and fades out; the one coming grows from a
  quarter out of the same blur and fades in. They cross in the middle.
- 300 ms on `cubic-bezier(0.22, 1, 0.36, 1)`, an expo-style ease-out, so the new icon arrives
  quickly and settles. A curve, not a spring: a state swap has no momentum to carry, and a
  second press only swaps again. This is our own tuning, not Apple's.
- With reduced motion they only crossfade, over 120 ms; nothing scales or blurs.
- It swaps the same way back (the copy button returns to copy after 1.6 s).

`iconSwap` and `iconShown` in `src/lib/icon-swap.ts` hold it: stack every icon in an 18 px cell
with `iconSwap`, and give the one on show `iconShown`. The theme toggle sets it from the
document's theme attribute rather than React state, so the server's HTML already shows the right
icon.
