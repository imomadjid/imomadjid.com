// The Pseudo Glass doohickey's snippet: the site's own static glass (src/styles.css), written out
// as one plain CSS class a reader can paste, with dark mode following the system. It is built from the stylesheet, so it can't drift
// from what the site draws: tools/pseudo-glass/highlight.ts highlights it into
// pseudo-glass-snippet.json, and pseudo-glass.test.ts fails when the two disagree.

/** The tokens the snippet is made of, as src/styles.css names them. */
const tokens = {
  frost: '--glass-frost',
  knee: '--glass-knee-dark',
  kneeShare: '--glass-knee-share-dark',
  fillLight: '--glass-fill-light',
  shadowLight: '--glass-shadow-light',
  fillDark: '--glass-fill-dark',
  shadowDark: '--glass-shadow-dark',
} as const

/** A custom property's value in a stylesheet: what follows its name, up to its own semicolon. */
export function tokenValue(css: string, name: string): string {
  const start = css.search(new RegExp(`${name}\\s*:`))
  if (start === -1) throw new Error(`${name} is not in the stylesheet`)
  const from = css.indexOf(':', start) + 1
  let depth = 0
  for (let at = from; at < css.length; at++) {
    const char = css[at]
    if (char === '(') depth++
    else if (char === ')') depth--
    else if (char === ';' && depth === 0) return css.slice(from, at).replace(/\s+/g, ' ').trim()
  }
  throw new Error(`${name} has no end`)
}

/** Splits a value at its top-level commas: a gradient's stops, a shadow's layers. */
export function splitTopLevel(value: string): string[] {
  const parts: string[] = []
  let depth = 0
  let from = 0
  for (let at = 0; at < value.length; at++) {
    const char = value[at]
    if (char === '(') depth++
    else if (char === ')') depth--
    else if (char === ',' && depth === 0) {
      parts.push(value.slice(from, at).trim())
      from = at + 1
    }
  }
  parts.push(value.slice(from).trim())
  return parts
}

/** A declaration laid out a stop or layer a line, as Prettier lays out long ones. */
function declaration(property: string, value: string, indent: string): string {
  const gradient = /^linear-gradient\((.*)\)$/.exec(value)
  if (gradient) {
    const stops = splitTopLevel(gradient[1]).map((stop) => `${indent}  ${stop}`)
    return `${indent}${property}: linear-gradient(\n${stops.join(',\n')}\n${indent});`
  }
  const layers = splitTopLevel(value).map((layer) => `${indent}  ${layer}`)
  return `${indent}${property}:\n${layers.join(',\n')};`
}

/** The snippet as the essay shows it, from the site's stylesheet. */
export function pseudoGlassSnippet(stylesCss: string): string {
  const value = (name: string) => tokenValue(stylesCss, name)
  return [
    '/* Static Liquid Glass, fitted to iOS 27.',
    '   Give it a shape, such as border-radius: 9999px. */',
    '.pseudo-glass {',
    '  position: relative;',
    '  isolation: isolate;',
    '}',
    '',
    '/* Behind the content: the frost, then the fill. */',
    '.pseudo-glass::before,',
    '.pseudo-glass::after {',
    "  content: '';",
    '  position: absolute;',
    '  inset: 0;',
    '  z-index: -1;',
    '  border-radius: inherit;',
    '  pointer-events: none;',
    '}',
    '',
    '.pseudo-glass::after {',
    `  -webkit-backdrop-filter: ${value(tokens.frost)};`,
    `  backdrop-filter: ${value(tokens.frost)};`,
    declaration('background-image', value(tokens.fillLight), '  '),
    declaration('box-shadow', value(tokens.shadowLight), '  '),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '  /* Brights pulled down past a knee, under the frost. */',
    '  .pseudo-glass::before {',
    `    -webkit-backdrop-filter: ${value(tokens.knee)};`,
    `    backdrop-filter: ${value(tokens.knee)};`,
    `    opacity: ${value(tokens.kneeShare)};`,
    '  }',
    '',
    '  .pseudo-glass::after {',
    declaration('background-image', value(tokens.fillDark), '    '),
    declaration('box-shadow', value(tokens.shadowDark), '    '),
    '  }',
    '}',
    '',
  ].join('\n')
}

/**
 * What the snippet weighs as written (`sourceKb`), and once a CSS minifier has been over it
 * (Lightning CSS), in KB to a tenth, and gzipped. The essay quotes it; pseudo-glass.test.ts measures
 * it again from the stylesheet.
 */
export const snippetSize = { sourceKb: '3.5', kb: '1.7', gzipKb: '0.7' }

/** A highlighted token: its text and its colour, by index into the snippet's palette. */
export type SnippetToken = [text: string, color: number]

/** The highlighted snippet, as tools/pseudo-glass/highlight.ts writes it. */
export type HighlightedSnippet = {
  /** Each colour as [light theme, dark theme]; the first is the text's own. */
  palette: [light: string, dark: string][]
  lines: SnippetToken[][]
}

/** The plain text of a highlighted snippet. */
export function snippetText(snippet: HighlightedSnippet): string {
  return snippet.lines.map((line) => line.map(([text]) => text).join('')).join('\n')
}
