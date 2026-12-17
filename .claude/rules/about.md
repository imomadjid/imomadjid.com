---
paths:
  - "src/components/about/**"
  - "src/lib/about/**"
  - "src/dev/inline/**"
  - "public/inline-lab/**"
  - "src/routes/credits.tsx"
---

# The About section

The intro's copy and the treatments that replace its phrases.

- The About paragraphs' copy is `aboutCopy` (`src/lib/about/copy.ts`); each treatment replaces a phrase of it (`anchored`, `RevealCopy`), one package to a folder in `src/components/about/` with its pure logic in `src/lib/about/` and its own sheet, which `about.css` imports into the site's sheet. `AboutParagraphs` sets them all; its code stays out of the first load (`about-loader.ts`): the server renders it whole, the page hydrates it through `lazy` once its chunk is in, and the homepage's route loader loads it for the server and client-side visits. `/dev/about-parts` shows each package on both walls; `/dev/inline` is the lab they came from, and `public/inline-lab/` ships only with the dev tools (the `dev-tools` plugin drops it from production builds). Third-party credits for the About section and the rest of the site are on `/credits` (`src/routes/credits.tsx`), which nothing on the homepage links to; add one there with any new font, data or image.
