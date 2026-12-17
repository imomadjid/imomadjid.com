import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'

import { transform } from 'lightningcss'

import { highlightedSnippet } from '#/doohickeys/pseudo-glass/highlighted'
import { pseudoGlassSnippet, snippetSize, snippetText } from '#/doohickeys/pseudo-glass/snippet'

const root = new URL('../../../', import.meta.url)
const snippet = pseudoGlassSnippet(readFileSync(new URL('src/styles.css', root), 'utf8'))

void test('the highlighted snippet is the static glass the site draws', () => {
  assert.equal(
    snippetText(highlightedSnippet),
    snippet.trimEnd(),
    'src/styles.css changed: run bun tools/pseudo-glass/highlight.ts',
  )
})

void test('the essay quotes the snippet at its minified size', () => {
  const { code } = transform({
    filename: 'pseudo-glass.css',
    code: Buffer.from(snippet),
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
    'update snippetSize in src/doohickeys/pseudo-glass/snippet.ts, and check the essay still reads right',
  )
})
