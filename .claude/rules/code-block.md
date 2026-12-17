---
paths:
  - "src/components/code-block*"
  - "src/components/rolling-value.tsx"
  - "src/doohickeys/pseudo-glass/snippet*"
  - "src/doohickeys/pseudo-glass/highlighted.ts"
  - "tools/pseudo-glass/**"
---

# The code block

The Pseudo Glass essay's code block and the snippet it shows.

- The Pseudo Glass doohickey's code block (`CodeBlock`, `src/components/code-block.tsx`) starts collapsed to its first twelve lines, masked to fade out towards its foot, and a Show more button under it opens it to its full height on `.smooth` (one Motion value drives its height, letting go to `auto` once open, and the mask's foot) and closes it again, its label rolling over to Show less and back glyph by glyph on Scritto (`RollingValue`, `src/components/rolling-value.tsx`, which the Gallery's readout shares: both labels stacked unseen, so the button keeps its width). Its controls sit 6 px in from its edges and its corners are concentric with the 32 px copy button's (22 px). Its header sticks to the top of the page as the block scrolls past, on an opaque copy of the card's fill over the wall (`cardOnWall`), and its toggle sticks to the foot, above the doohickey's Back button below `lg`, floating on static glass while the block is open, the glass following how far open the block is (`glassOver`) so it holds through a collapse and settles flat only as the block lands. Its lines wrap rather than scroll sideways, each continuation hanging two characters past its line's own indentation (`hangingIndent`). The copy button's icons are Fill Duo (`CopyDuoIcon`, `CopiedDuoIcon` in `src/components/code-block-icons.tsx`) and swap in place as the theme toggle's do (`iconSwap`). It shows the static glass as one plain CSS class, `pseudo-glass`, with dark mode in a `prefers-color-scheme` media query, its frost in `::after` and dark knee in `::before` as the site draws them, built from the `--glass-frost`, `--glass-knee-*-dark`, `--glass-fill-*` and `--glass-shadow-*` tokens in `src/styles.css` (`pseudoGlassSnippet` in `src/doohickeys/pseudo-glass/snippet.ts`). It is highlighted ahead of time, not in the browser: `bun tools/pseudo-glass/highlight.ts` runs Shiki (the light and dark of Keksi's IDX Monospace VS Code theme, MIT, kept in `tools/pseudo-glass/themes/` with its licence) into `src/doohickeys/pseudo-glass/snippet.json`, a palette and its tokens by line, and each token takes its theme's colour. `pseudo-glass.test.ts` fails when the stylesheet and the JSON disagree, so rerun the tool after refitting the glass, and when the essay's size (`snippetSize`: KB minified with Lightning CSS, and gzipped) no longer matches the snippet's.
