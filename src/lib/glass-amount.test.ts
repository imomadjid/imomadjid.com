import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { glassAmountFill, glassAmountTokens } from '#/lib/glass-amount'
import { tokenValue } from '#/lib/pseudo-glass'

const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8')
/** A token as one line, without the stylesheet's padding inside its parentheses. */
const token = (name: string) => tokenValue(css, name).replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')

void test('the tint amount fills are the model over the default fills', () => {
  for (const { name, value } of glassAmountTokens(css)) {
    assert.equal(token(name), value, `${name} is stale: run bun tools/glass-tints/amount.ts`)
  }
})

void test('up to the 50% default the fill is the default fill', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const fill = token(`--glass-fill-${scheme}`)
    for (const amount of [0, 25, 50]) assert.equal(glassAmountFill(fill, scheme, amount), fill)
  }
})

void test('more tint is more opaque', () => {
  const alphas = (fill: string) =>
    [...fill.matchAll(/\/ ([\d.]+)\)/g)].map((match) => Number(match[1]))
  for (const scheme of ['light', 'dark'] as const) {
    const fill = token(`--glass-fill-${scheme}`)
    const steps = [50, 60, 75, 90, 100].map((amount) =>
      alphas(glassAmountFill(fill, scheme, amount)),
    )
    for (let at = 1; at < steps.length; at++) {
      steps[at].forEach((alpha, stop) =>
        assert.ok(alpha >= steps[at - 1][stop], `${scheme} stop ${stop}`),
      )
    }
  }
})
