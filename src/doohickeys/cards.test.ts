import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import { doohickeys } from '#/doohickeys/list'

// Each doohickey's page points link previews at its own social card, and search engines at it.
for (const { id } of doohickeys) {
  void test(`${id} has its social card`, () => {
    assert.ok(existsSync(`public/og/doohickeys/${id}.jpg`))
  })
  void test(`${id} is in the sitemap`, () => {
    assert.ok(
      readFileSync('public/sitemap.xml', 'utf8').includes(
        `<loc>https://imomadjid.com/doohickeys/${id}</loc>`,
      ),
    )
  })
}
