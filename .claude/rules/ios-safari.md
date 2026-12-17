---
paths:
  - "src/lib/light-frame.ts"
  - "src/lib/dialog-layer.ts"
  - "src/lib/media-query.ts"
  - "src/components/gallery-overlay.tsx"
  - "src/components/gallery-lightbox.tsx"
  - "src/components/gallery-flight-stage.tsx"
  - "src/components/ambient-light.tsx"
---

# iOS Safari layers

How iOS Safari 26+ clips fixed and sticky layers and bands its bars, and how the page works around it.

- iOS Safari 26+ clips `position: fixed` and `position: sticky` layers to the viewport between its status bar and toolbar (a sticky layer overscanned past each end is cut at the bars too; checked in the simulator with a marker at its top), and `viewport-fit=cover` doesn't change that: only the page's flow draws under the bars. It also collapses its toolbar only when the document scrolls, never a scrolling layer over it. The Sunlit layers stick on touch screens, overscanned 5rem past each end; `src/lib/light-frame.ts` maps the scene back onto the viewport-sized frame. Safari also fills the area under a bar with an opaque, unblurred band where the middle of that edge hits a fixed or sticky layer about the viewport's size or a dimming layer (a translucent background with no children); with a backdrop-filter the band takes the page's colour (WebKit's `fixedContainerEdges`). So on touch screens the See more overlay lies in the page's flow and the page scrolls it (`useOverlayScrollsPage`, from `useMediaQuery` in `src/lib/media-query.ts`; `holdPage` in `src/lib/dialog-layer.ts` pins `main` at its scroll until the overlay has gone), which lets the photos run under both bars and the toolbar collapse; it portals into a `contents` layer at the top of the body, and its dialog is `modal="trap-focus"` there, since a scroll lock would stop it. The backdrops (`dialogCoverClass`) are fixed and reach 5rem past each end of the viewport, too tall to count (a fixed layer that tall is clipped at the bars as a sticky one is, so sticking buys nothing). The backdrop's colour and blur sit in a child (`GalleryBackdropFill`), so it isn't a dimming layer. Safari bands the bars over a blurred backdrop in the page's colour, so on touch screens that child also lays a strip of the page's colour along each edge, fading into the blur, and the band joins it without a seam. The open photo's popup stays fixed and viewport-sized on purpose: its band covers the toolbar, where the clipped backdrop would leave the page showing unblurred. Keep the flight canvas `invisible` between flights: it covers the viewport, and Safari hit-tests through `pointer-events: none`. The iOS Simulator has no WebGPU adapter, so check layer extents there and the shader in the browser pane at a mobile size; Simulator Safari reaches the Mac's `localhost` directly (`xcrun simctl openurl <device> http://localhost:3000/`).
