---
paths:
  - "src/routes/_home.tsx"
  - "src/lib/gallery-gpu.ts"
  - "src/lib/gallery-images.ts"
  - "src/lib/photo-mips*"
  - "src/lib/flight-mesh.ts"
  - "src/components/blind-wand*"
  - "src/lib/sound.ts"
  - "src/styles.css"
---

# Main-thread costs

What the page does to keep its main thread free, found by profiling at 4x CPU. Keep these when changing the files they name.

- Main-thread costs the page avoids (profiled at 4x CPU in headless Chrome): `Home` in `src/routes/_home.tsx` doesn't follow the open doohickey's id; only `Contents` and `OpenDoohickey` do (`useOpenId`), since a parent that did rendered the whole page again on every open, step and close. the Gallery's renderers upload photos by drawing them into a 2D canvas (`uploadMips` in `src/lib/gallery-gpu.ts`), and Chrome decodes an `<img>` again on the main thread for that, decoded or not, so they draw from bitmaps decoded off it (`decodedImage` keeps up to 48 MB of them, most recently used, keyed by the absolute address an `<img>`'s `src` and `currentSrc` report; `drawable` in `src/lib/gallery-images.ts`). An `<img>` picked from a `srcset` by width reports a natural size scaled by its density while Chrome's `drawImage` reads its file's pixels, so draw it through `drawable`, which returns the scale. The mip chain itself is drawn in a worker (`src/lib/photo-mips.ts`, `photo-mips-worker.ts`) with the same 2D canvas filtering, so its pixels match the main thread's; a renderer that can wait calls `prepareMips` with its texture's plan (`wholePhotoPlan`, `squeezedPlan`, `middleSquarePlans`) and `uploadMips` then only copies the levels, drawing them itself when none are ready. Hovering or touching a featured photo prepares its flight's mips (both copies, as a quick click flies the 640 px one), the lightbox prepares the sharp photo before `sharpen` and its neighbours for a close after a step, live glass prepares each photo before it shows it (its first frame waits), and See more's hover prepares the photos its open flies, uploading one a frame (`Flight.prepareCells`). `stepDelayed` in `src/lib/flight-mesh.ts` inlines the spring integration with no closures, in the same order of operations, since a flight steps thousands of values a frame and the first frames run before the JIT optimises them. The blind wand repaints only when the scene light it reads changes (`sameScene`; the renderer publishes it every frame) and writes nothing into its SVG while scrolled away, though it still publishes its pose; its attribute writes skip unchanged values (`put`). The `--recede-*` properties are registered non-inheriting in `src/styles.css`, since an inherited one set on a `[data-recede]` wrapper restyles the whole page below About. While a doohickey is open over the page, the Sunlit renderer and the column's endless animations stop (`src/lib/page-cover.ts`), since the open view hides them. In Chromium, `startSounds` creates and closes an `AudioContext` at idle 2.5 s after load: the first one blocks the main thread about 200 ms, which otherwise lands on the first tap.
- The Gallery and the postmark footer hydrate only within 1200 px of the viewport (`NearSection`, `src/components/near-section.tsx`), which keeps about 110 KB of script out of the load. Nothing may make their parents render again before then (`.claude/rules/homepage.md` says why).
