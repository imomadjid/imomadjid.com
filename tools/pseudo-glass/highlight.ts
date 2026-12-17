// Highlights the Pseudo Glass doohickey's snippet (src/doohickeys/pseudo-glass/snippet.ts) with Shiki, in Keksi's
// IDX Monospace theme's light and dark (themes/, MIT, from the VS Code extension
// keksiqc.idx-monospace-theme 1.5.0, github.com/keksiqc/monospace-theme), into src/doohickeys/pseudo-glass/snippet.json, so the page ships colours rather than
// a highlighter. Run it after changing the static glass in src/styles.css:
//   bun tools/pseudo-glass/highlight.ts
// src/doohickeys/pseudo-glass/snippet.test.ts fails until it has been.
import { readFileSync, writeFileSync } from 'node:fs'

import { codeToTokens } from 'shiki'

import {
  type HighlightedSnippet,
  pseudoGlassSnippet,
} from '../../src/doohickeys/pseudo-glass/snippet.ts'

const root = new URL('../../', import.meta.url)
const theme = (name: string) =>
  JSON.parse(readFileSync(new URL(`themes/${name}.json`, import.meta.url), 'utf8'))
const code = pseudoGlassSnippet(readFileSync(new URL('src/styles.css', root), 'utf8'))

const { tokens, fg } = await codeToTokens(code.trimEnd(), {
  lang: 'css',
  themes: { light: theme('monospace-light'), dark: theme('monospace-dark') },
  defaultColor: false,
})

// The text's own colour first, as `fg` names it: --shiki-light:#...;--shiki-dark:#...
const own = /--shiki-light:([^;]+);--shiki-dark:([^;]+)/.exec(fg ?? '')
if (!own) throw new Error(`no foreground in ${fg}`)
// The themes write every colour with its alpha, so an opaque one drops its `ff`.
const hex = (color: string) => color.toLowerCase().replace(/^(#[0-9a-f]{6})ff$/, '$1')
const palette: HighlightedSnippet['palette'] = [[hex(own[1]), hex(own[2])]]
const colorOf = (style: Record<string, string> | undefined): number => {
  const light = hex(style?.['--shiki-light'] ?? palette[0][0])
  const dark = hex(style?.['--shiki-dark'] ?? palette[0][1])
  // Whitespace takes the text's colour, so it merges with whatever it sits beside.
  const found = palette.findIndex(([l, d]) => l === light && d === dark)
  if (found !== -1) return found
  palette.push([light, dark])
  return palette.length - 1
}

const lines = tokens.map((line) => {
  const merged: HighlightedSnippet['lines'][number] = []
  for (const token of line) {
    const style = token.htmlStyle
    const color = token.content.trim() === '' ? (merged.at(-1)?.[1] ?? 0) : colorOf(style)
    const last = merged.at(-1)
    if (last && last[1] === color) last[0] += token.content
    else merged.push([token.content, color])
  }
  return merged
})

// One line of JSON per line of code, so a refit's diff reads line by line.
const json = [
  '{',
  `  "palette": ${JSON.stringify(palette)},`,
  '  "lines": [',
  lines.map((line) => `    ${JSON.stringify(line)}`).join(',\n'),
  '  ]',
  '}',
  '',
].join('\n')
writeFileSync(new URL('src/doohickeys/pseudo-glass/snippet.json', root), json)
console.log(`${lines.length} lines, ${palette.length} colours`)
