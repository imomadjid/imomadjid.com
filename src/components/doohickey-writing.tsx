import type { ReactElement, ReactNode } from 'react'

import { CodeBlock } from '#/components/code-block'
import { GlassCompare } from '#/components/glass-compare'
import { snippetSize } from '#/lib/pseudo-glass'
import { highlightedSnippet } from '#/lib/pseudo-glass-highlighted'

// What each open doohickey says under its card, by id (src/lib/doohickeys.ts), in Imo's words.
// A paragraph is runs of text and inline links, which `WordReveal` brings in word by word, a link
// whole; a figure (a code block, an illustration) comes in as one piece.

type Run = string | ReactElement

export type WritingBlock =
  | { kind: 'paragraph'; runs: Run[] }
  | { kind: 'figure'; id: string; node: ReactNode }

/** A link out of the site, underlined in the text it sits in. */
function TextLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-neutral-900 underline decoration-neutral-300 decoration-1 underline-offset-[0.2em] transition-[color,text-decoration-color] duration-180 hover:decoration-current motion-reduce:transition-none dark:text-neutral-100 dark:decoration-neutral-600"
    >
      {children}
    </a>
  )
}

const paragraph = (...runs: Run[]): WritingBlock => ({ kind: 'paragraph', runs })

const pseudoGlass: readonly WritingBlock[] = [
  paragraph(
    <TextLink href="https://developer.apple.com/design/human-interface-guidelines/materials">
      Apple’s guidelines
    </TextLink>,
    ' say Liquid Glass is for controls and navigation, not content. Content scrolling underneath is what gives it a sense of depth, but the only glass Apple says actually needs a busy background behind it is the clear variant. The Phone app’s keypad, for example, is just a grid of glass buttons sitting on a plain background. So a glass button on a flat, static surface is fair game. And with WebGL shaders and SVG filters, the web has become a wellspring of people trying to imitate and recreate Liquid Glass in the browser.',
  ),
  paragraph(
    'My approach here is purposely different, in that it rejects using any dependencies or libraries to create the Liquid Glass effect. The design follows iOS 27’s Liquid Glass rather than iOS 26’s: side by side they’re noticeably different, and 27’s is more reminiscent of the old Aqua interface. Every gradient stop and shadow here was fitted row by row against iOS 27 simulator captures, on light and dark backgrounds, and the frost against the same glass over a photo. But using only CSS leaves an important part of Liquid Glass unanswered: how do the lensing, highlights that move with the light, chromatic aberration and all the other goodies work? Well, that’s why it’s called pseudo glass. Drag across the photo below: iOS 27 on one side, pseudo glass on the other.',
  ),
  { kind: 'figure', id: 'glass-compare', node: <GlassCompare /> },
  paragraph(
    'Remember the Phone app’s keypad? Just like it, this is at its best on a flat, static, solid background with no content moving underneath. Switch the comparison to Solid and the two halves are nearly identical; over a photo it frosts what’s behind it the way iOS does, but nothing bends. My thinking was: why do we need a full-blown, interactive library for an element that only uses Liquid Glass for how it looks standing still?',
  ),
  paragraph(
    'This implementation is drastically smaller than a popular Liquid Glass ',
    <TextLink href="https://x.com/bilalgursen777/status/2129351528339087486">library</TextLink>,
    `. That one draws every control as a refracting lens in WebGL2, and its engine file alone is about 181 KB of source. Pseudo glass is about ${snippetSize.sourceKb} KB of source for light and dark mode together (${snippetSize.kb} KB minified, around ${snippetSize.gzipKb} KB gzipped): no JavaScript and no canvas, just a backdrop-filter for the frost. The tradeoff is that you lose all the actual light and glass features of the real thing.`,
  ),
  paragraph(
    'Here’s a snippet of the CSS, so you can apply it to any element as a Tailwind utility class:',
  ),
  {
    kind: 'figure',
    id: 'pseudo-glass-utility',
    node: <CodeBlock label="Pseudo glass utility, Tailwind CSS" snippet={highlightedSnippet} />,
  },
]

/** What a doohickey says, by its id; none for the ones with nothing written yet. */
export const writing: ReadonlyMap<string, readonly WritingBlock[]> = new Map([
  ['pseudo-glass', pseudoGlass],
])
