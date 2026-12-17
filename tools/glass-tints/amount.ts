// Writes the tint amount fills (src/lib/glass-amount.ts) into src/styles.css from the default
// static glass fills there: --glass-fill-<scheme>-<amount>, each after its scheme's shadow.
// Run it after refitting the glass or the tint amount model, then bun run format:
//   bun tools/glass-tints/amount.ts
// src/lib/glass-amount.test.ts fails until it has been.
import { readFileSync, writeFileSync } from 'node:fs'

import { splitTopLevel } from '../../src/doohickeys/pseudo-glass/snippet.ts'
import { glassAmountTokens } from '../../src/lib/glass-amount.ts'

const path = new URL('../../src/styles.css', import.meta.url)
let css = readFileSync(path, 'utf8')

/** Where a declaration's value ends: its own semicolon, outside any parentheses. */
function valueEnd(from: number): number {
  let depth = 0
  for (let at = from; at < css.length; at++) {
    if (css[at] === '(') depth++
    else if (css[at] === ')') depth--
    else if (css[at] === ';' && depth === 0) return at
  }
  throw new Error('unterminated declaration')
}

/** A gradient laid out a stop a line, as the stylesheet's own fills are. */
function layout(value: string): string {
  const gradient = /^linear-gradient\((.*)\)$/.exec(value)
  if (!gradient) return value
  return `linear-gradient(\n${splitTopLevel(gradient[1])
    .map((stop) => `    ${stop}`)
    .join(',\n')}\n  )`
}

for (const { name, value } of glassAmountTokens(css)) {
  const existing = css.search(new RegExp(`${name}\\s*:`))
  if (existing !== -1) {
    const from = css.indexOf(':', existing) + 1
    css = `${css.slice(0, from)} ${layout(value)}${css.slice(valueEnd(from))}`
    continue
  }
  // A new token goes after its scheme's shadow, or after the last tint amount written there.
  const scheme = /--glass-fill-(light|dark)-/.exec(name)?.[1]
  const anchors = [
    ...css.matchAll(new RegExp(`--glass-(shadow-${scheme}|fill-${scheme}-\\d+)\\s*:`, 'g')),
  ]
  const anchor = anchors.at(-1)
  if (!anchor || anchor.index === undefined) throw new Error(`no --glass-shadow-${scheme}`)
  const end = valueEnd(css.indexOf(':', anchor.index) + 1) + 1
  css = `${css.slice(0, end)}\n  ${name}: ${layout(value)};${css.slice(end)}`
}
writeFileSync(path, css)
console.log(
  'wrote',
  glassAmountTokens(css)
    .map(({ name }) => name)
    .join(', '),
)
