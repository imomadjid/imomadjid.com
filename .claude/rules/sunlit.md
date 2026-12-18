---
paths:
  - "src/lib/sunlit-*"
  - "src/lib/ambient-*"
  - "src/lib/device-tilt.ts"
  - "src/lib/tilt-sensor.ts"
  - "src/lib/light-frame.ts"
  - "src/lib/page-cover.ts"
  - "src/components/ambient-light.tsx"
  - "src/components/blind-wand*"
  - "src/components/wand-hint.tsx"
  - "src/shaders/ambient-*"
  - "src/styles.css"
---

# The Sunlit scene

The light through the blinds and leaves that falls on the wall and the page, and the blind wand.

- The Sunlit canvas is fixed to the viewport: the light comes through a window, so it stays put while the page scrolls past. Anything that casts a shadow into it scrolls with the page, so it publishes its geometry in the canvas's frame, not `main`'s, and republishes on scroll. The wand does this in `src/components/blind-wand-engine.ts` (`frameLight`, `follow`) through `wandPose` in `src/lib/sunlit-scene.ts`; the shader reads that pose as is.
- Phone tilt (`src/lib/device-tilt.ts`, with the sensor in `src/lib/tilt-sensor.ts`) turns the room against the sun: tilting a touch-first device rotates the light source about the middle of the wall, so deeper casters' shadows slide farther. The shader and the wand's CPU light (`src/components/blind-wand-light.ts`) both apply `tiltSource`; the renderer publishes the turn as `sceneLight.phoneTilt`. Rolling the phone also turns gravity within the screen, so the blind wand swings to hang plumb: the renderer publishes that angle as `sceneLight.plumb`, and the wand's swing spring pulls toward it instead of straight down the screen. Its shadow follows through `wandPose`. The renderer asks for motion access on load, which Chromium (it has `requestPermission` too) grants at once; Safari on iOS only asks from a tap, so it asks on the first tap on the page itself, not on a link or control. Its settings are `phoneTilt` in `src/lib/ambient-settings.ts`.
- Pointer gusts (`src/lib/sunlit-gust.ts`) swing each canopy about its attachment on a spring and make leaves near the stroke flicker. Don't displace the foliage lookup by an amount that varies across the canopy: that stretches leaf shadows (an earlier gust did, by up to a quarter). Turning a whole branch keeps their shapes, and the flicker changes leaf coverage instead of position. `src/lib/sunlit-geometry.ts` holds CPU copies of the shader's sun and canopy geometry; change both together. Its settings are `breeze` in `src/lib/ambient-settings.ts`.
- With `content.lit` on (the default, in `src/lib/ambient-settings.ts`), the light falls on the page's content as if printed on the wall. The canvas moves above the content (`z-20`, `mix-blend-mode: hard-light`), and the material shader's `overlay` mode encodes the lit wall against the plain surface: below 0.5 multiplies by `2s` (shade), above screens with `2s - 1` (light brighter than the surface), per channel in sRGB, dithered against 8-bit banding. A fixed backdrop under the canvas (`src/components/ambient-light.tsx`) paints the plain wall the shader encodes against, so the wall looks as before. That is the interpolated surface, raised evenly through the sunrise and sunset glow (`src/lib/sunlit-backdrop.ts`, mirroring the shader's glow): hard-light brightens only by screening, which would wash dark text out to the wall's color, so the glow is encoded as shade against a brighter wall, and content outside the beam dims for a moment instead (to about 0.72 at the peak). The backdrop covers the whole canvas because `main` is `isolate`, so its group is the blend backdrop, and its box can end short of the viewport. Only the wand stays above the light (`z-30`): it hangs in front of the wall and lights itself. So nothing between the wand and `main` may form a stacking context: the homepage anchor has no z-index, and `animate-enter` fills `backwards`, not `both`, because a filled animation keeps one. `src/shaders/ambient-surface.test.ts` checks the encoding round trip and that body text keeps its contrast through the glow. To run it, and to see WebGPU in headless Chromium, a machine without a GPU needs Mesa's software Vulkan driver (`mesa-vulkan-drivers`, then `VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json`); headless screenshots still leave the WebGPU canvas out.
- The renderer draws nothing while a doohickey covers the page (`pageCovered` in `src/lib/page-cover.ts`, set by `src/doohickeys/flight.ts` once the open view has landed and cleared as it closes), as it draws nothing while the tab is hidden: the open view hides the wall. The same signal pauses the endless WAAPI and CSS animations in the homepage's column (`[data-sunlit-anchor]`) and plays them again; a JS loop that animates something under the open view can follow it with `onPageCover`.
