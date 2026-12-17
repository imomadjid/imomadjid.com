import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'

import { doohickeys } from '#/lib/doohickeys'

// Each doohickey's page points link previews at its own social card, and search engines at it.
describe('doohickey pages', () => {
  for (const { id } of doohickeys) {
    test(`${id} has its social card`, () => {
      expect(existsSync(`public/og/doohickeys/${id}.jpg`)).toBe(true)
    })
    test(`${id} is in the sitemap`, () => {
      expect(readFileSync('public/sitemap.xml', 'utf8')).toContain(
        `<loc>https://imomadjid.com/doohickeys/${id}</loc>`,
      )
    })
  }
})
