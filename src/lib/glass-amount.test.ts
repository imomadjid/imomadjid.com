import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { tokenValue } from '#/doohickeys/pseudo-glass/snippet'
import {
  glassAmountFill,
  glassAmountFrost,
  glassAmounts,
  glassAmountTokens,
  isDefaultFill,
} from '#/lib/glass-amount'

const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8')
/** A token as one line, without the stylesheet's padding inside its parentheses. */
const token = (name: string) => tokenValue(css, name).replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')
const alphas = (fill: string) =>
  [...fill.matchAll(/\/ ([\d.]+)\)/g)].map((match) => Number(match[1]))

void test('the tint amount fills are the model over the default fills', () => {
  for (const { name, value } of glassAmountTokens(css)) {
    assert.equal(token(name), value, `${name} is stale: run bun tools/glass-tints/amount.ts`)
  }
})

void test('at 50% the fill is the default, and dark keeps it below', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const fill = token(`--glass-fill-${scheme}`)
    assert.equal(glassAmountFill(fill, scheme, 50), fill)
  }
  assert.ok(isDefaultFill('dark', 0) && isDefaultFill('dark', 25))
  assert.ok(!isDefaultFill('light', 0) && !isDefaultFill('light', 25))
})

void test('more tint is more opaque', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const fill = token(`--glass-fill-${scheme}`)
    const steps = [0, 25, 50, 60, 75, 90, 100].map((amount) =>
      alphas(glassAmountFill(fill, scheme, amount)),
    )
    for (let at = 1; at < steps.length; at++) {
      steps[at].forEach((alpha, stop) =>
        assert.ok(alpha >= steps[at - 1][stop], `${scheme} stop ${stop} at step ${at}`),
      )
    }
  }
})

void test('the frost tokens are the model', () => {
  assert.equal(token('--glass-frost'), glassAmountFrost[50].frost)
  assert.equal(Number(token('--glass-knee-share-dark')), glassAmountFrost[50].kneeShare)
  for (const amount of glassAmounts) {
    const { frost, kneeShare } = glassAmountFrost[amount]
    if (frost !== glassAmountFrost[50].frost) assert.equal(token(`--glass-frost-${amount}`), frost)
    if (kneeShare !== glassAmountFrost[50].kneeShare) {
      assert.equal(Number(token(`--glass-knee-share-dark-${amount}`)), kneeShare)
    }
  }
})
