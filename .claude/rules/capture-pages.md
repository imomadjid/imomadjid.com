---
paths:
  - "src/dev/og-fixture.tsx"
  - "src/dev/og-doohickey-fixture.tsx"
  - "src/doohickeys/social-card*"
  - "src/dev/story-fixture.tsx"
  - "src/dev/model-picker-video*"
  - "src/dev/scene-tuning.ts"
  - "tools/og/**"
  - "tools/story/**"
  - "tools/model-picker-video/**"
---

# Capture pages

The pages that render the social cards and the story video, and the tools that capture them.

- The social card `public/og.jpg` is `/dev/og` (`src/dev/og-fixture.tsx`): the Sunlit wall lit from the right, its slats and leaves tapering off into plain wall to the left, with a faded logo in the middle. `bun tools/og/shoot.ts` captures it from the running dev server in Chrome at 1200 x 630, aiming the beam with the pointer; the leaves move, so rerun it for another frame. Query overrides (`?logo=72&foliage.scale=0.7`, read by `src/dev/scene-tuning.ts`) tune it without editing the fixture.
- Each doohickey's page has its own link preview (`head` in `src/routes/_home/doohickeys.$id.tsx`): its name, `description` and `cardAlt` from `src/doohickeys/list.ts`, its own URL and canonical (the homepage's canonical is on its index route, since the layout's head applies under a doohickey too), and its social card `public/og/doohickeys/<id>.jpg`. The card is `/dev/og-doohickey?id=<id>` (`src/doohickeys/social-card.tsx`, also at `/card/<id>` in production), laid out as the open page is (its card with its hero on top, its name under it, the logo across from the name) in the Sunlit light without the blinds or leaves. With nothing to cast a shadow that light is only a warm tint, so the fixture draws it as a multiply gradient measured off the shader's capture (`sunlight`), not with the scene: it needs no WebGPU, and any Chromium captures it, headless too, with `PAGE='/dev/og-doohickey?id=<id>' bun tools/og/shoot.ts public/og/doohickeys/<id>.jpg` (`CHROME=<path>` off a Mac). The Model Picker's JPEG is only a fallback: the site photographs a current one itself (`src/doohickeys/model-picker/lineup/card.ts`). Add a new doohickey's page to `public/sitemap.xml`; `src/doohickeys/cards.test.ts` fails without its card or its sitemap entry.
- `/dev/story` (`src/dev/story-fixture.tsx`) is the Sunlit wall alone for a portrait story video, its leaves and slats scaled down for a tall screen. `bun tools/story/record.ts <out.mp4>` records it at 1080 x 1920 and 60 fps through ffmpeg, from day into a sunset to night (it switches the page to dark), taking over the page's `requestAnimationFrame` to step its clock one frame per screenshot, so the video plays at full rate however slow the capture is (about 0.3 s a frame). The same query overrides apply, plus `?sunset=` for the sunset's length.
- `/dev/model-picker-video` (`src/dev/model-picker-video-fixture.tsx`) is the Model Picker's demo for X: one choreographed loop (`src/dev/model-picker-video.ts`, about 14.8 s) of a drawn macOS pointer opening the real picker, turning its wheels through `PickerWheels.drive` as the homepage card's demo does, and leaving it closed on the pick it started on. The page fires its own pointer events at what's under the drawn pointer, so the hover opens and closes the picker, shows a wheel's neighbours and keeps the wheel under the pointer for real; `ModelPickerScene`'s `wheelsRef` hands it the wheels. It loops in the browser. `bun tools/model-picker-video/record.ts <out.mp4>` records one loop at 1080 x 1080 and 60 fps (the 540 px stage at 2x), stepping `performance.now` and `requestAnimationFrame` a frame at a time, so every run makes the same frames and the frame after the last is the first again (`SEAM=<dir>` writes both to compare). It needs no WebGPU, so headless Chromium records it; `THEME=dark` for the dark one, `?pt=` (via `QUERY`) for the point size.
