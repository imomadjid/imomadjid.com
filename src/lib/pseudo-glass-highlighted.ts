import type { HighlightedSnippet } from '#/lib/pseudo-glass'
import json from '#/lib/pseudo-glass-snippet.json'

/** The Pseudo Glass snippet, highlighted (tools/pseudo-glass/highlight.ts writes the JSON). */
export const highlightedSnippet =
  // SAFETY: tools/pseudo-glass/highlight.ts writes this shape, and pseudo-glass.test.ts reads every
  // line of it back as the snippet's text.
  json as HighlightedSnippet
