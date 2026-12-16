import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'

import { transform } from 'lightningcss'

import { pseudoGlassSnippet, snippetSize, snippetText } from '#/lib/pseudo-glass'
import { highlightedSnippet } from '#/lib/pseudo-glass-highlighted'

const root = new URL('../../', import.meta.url)
const snippet = pseudoGlassSnippet(readFileSync(new URL('src/styles.css', root), 'utf8'))

void test('the highlighted snippet is the static glass the site draws', () => {
  assert.equal(
    snippetText(highlightedSnippet),
    snippet.trimEnd(),
    'src/styles.css changed: run bun tools/pseudo-glass/highlight.ts',
  )
})

void test('the essay quotes the snippet at its minified size', () => {
  // As plain CSS: the utility as a class, its dark variant as a nested rule.
  const plain = snippet
    .replace('@utility pseudo-glass', '.pseudo-glass')
    .replace('@variant dark', '.dark &')
  const { code } = transform({
    filename: 'pseudo-glass.css',
    code: Buffer.from(plain),
    minify: true,
  })
  const kb = (bytes: number) => (bytes / 1000).toFixed(1)
  assert.deepEqual(
    {
      sourceKb: kb(Buffer.byteLength(snippet)),
      kb: kb(code.length),
      gzipKb: kb(gzipSync(code).length),
    },
    snippetSize,
    'update snippetSize in src/lib/pseudo-glass.ts, and check the essay still reads right',
  )
})
