import type { ReactElement, ReactNode } from 'react'

import { CodeBlock } from '#/components/code-block'
import { DetentFigure } from '#/doohickeys/model-picker/detent-figure'
import { DrumFigure } from '#/doohickeys/model-picker/drum-figure'
import { TallyCount } from '#/doohickeys/model-picker/tally-count'
import { WidthFigure } from '#/doohickeys/model-picker/width-figure'
import { GlassCompare } from '#/doohickeys/pseudo-glass/glass-compare'
import { GlassLayersFigure } from '#/doohickeys/pseudo-glass/glass-layers-figure'
import { highlightedSnippet } from '#/doohickeys/pseudo-glass/highlighted'
import { snippetSize } from '#/doohickeys/pseudo-glass/snippet'

// What each open doohickey says under its card, by id (src/doohickeys/list.ts), in Imo's words.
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

/**
 * Words that depend on how the reader points: `fine` with a mouse or trackpad, `coarse` with a
 * finger. Both are in the prerendered page, and the primary pointer's media query shows one, so
 * neither flashes on load; the one hidden is out of the accessibility tree too.
 */
function ByPointer({ fine, coarse }: { fine: string; coarse: string }) {
  return (
    <>
      <span className="pointer-coarse:hidden">{fine}</span>
      <span className="hidden pointer-coarse:inline">{coarse}</span>
    </>
  )
}

const pseudoGlass: readonly WritingBlock[] = [
  paragraph(
    <TextLink href="https://developer.apple.com/design/human-interface-guidelines/materials">
      Apple’s guidelines
    </TextLink>,
    ' say Liquid Glass is for controls and navigation, not content. Content moving underneath is what gives it depth, but the only kind Apple says is really meant for a busy background is the clear variant. The Phone app’s keypad, for example, is just a grid of glass buttons sitting on a plain background. So a glass button on a flat, static surface is fair game. And with WebGL shaders and SVG filters, the web has become a wellspring of people trying to imitate and recreate Liquid Glass in the browser.',
  ),
  paragraph(
    'My approach here is purposely different, in that it rejects using any dependencies or libraries to create the Liquid Glass effect. The design follows iOS 27’s Liquid Glass rather than iOS 26’s, which is noticeably different when you compare them. 27’s is more reminiscent of the old Aqua interface. I fitted every gradient and shadow against screenshots from the iOS 27 simulator, on light and dark backgrounds, and did the same for the frost over a photo. But using only CSS leaves an important part of Liquid Glass unanswered: how do the lensing, highlights that move with the light, chromatic aberration and all the other goodies work? Well, that’s why it’s called pseudo glass.',
  ),
  paragraph(
    'Drag across the photo below to compare, iOS 27 on one side and pseudo glass on the other.',
  ),
  { kind: 'figure', id: 'glass-compare', node: <GlassCompare /> },
  paragraph(
    'Remember the Phone app’s keypad? Well, this works the same way. It looks its best on a flat, static, solid background with no content moving underneath. Switch the comparison to Solid and the two halves are nearly identical. Over the photo it frosts what’s behind it like iOS does, but nothing bends. My thinking was, why do we need a full-blown, interactive library just for an element that only uses Liquid Glass for how it looks standing still?',
  ),
  paragraph(
    'This implementation is drastically smaller than a popular Liquid Glass ',
    <TextLink href="https://x.com/bilalgursen777/status/2129351528339087486">library</TextLink>,
    `. That one draws every control as a refracting lens in WebGL2, and its engine file alone is about 181 KB of source. Pseudo glass is about ${snippetSize.sourceKb} KB of source for light and dark mode together, which is ${snippetSize.kb} KB minified and around ${snippetSize.gzipKb} KB gzipped. There’s no JavaScript and no canvas, just a backdrop-filter for the frost, so there’s barely anything for the browser to do. The tradeoff is that you lose all the actual light and glass features of the real thing.`,
  ),
  paragraph('Pulled apart, it’s only four layers:'),
  { kind: 'figure', id: 'pseudo-glass-layers', node: <GlassLayersFigure /> },
  paragraph('Here’s the CSS, so you can apply it to any element with the pseudo-glass class:'),
  {
    kind: 'figure',
    id: 'pseudo-glass-utility',
    node: <CodeBlock label="Pseudo glass, CSS" snippet={highlightedSnippet} />,
  },
]

const modelPicker: readonly WritingBlock[] = [
  paragraph(
    'Most model pickers work with dropdowns and sliders. Some are heavy with descriptions, so laypeople can understand what each model can do and what it costs. But for advanced users, who more often than not already know these details, it doesn’t make sense to tuck the choice away behind a surface that takes several clicks just to change a model or its effort.',
  ),
  paragraph(
    'This one goes the other way. It’s an experiment in what a picker could be for people who already know what they want, where speed and how it feels come first.',
  ),
  paragraph(
    'I wanted it to come off a lot “lighter”, with really large text when it’s open, in contrast to the usual text- and information-dense pickers. Each setting is picked with a satisfying scroll and tick of its wheel, which bends like a real drum and morphs to fit each name. ',
    <ByPointer
      fine="Hover over the picker above and scroll any of its wheels to try it."
      coarse="Tap the picker above and swipe any of its wheels to try it."
    />,
  ),
  { kind: 'figure', id: 'model-picker-drum', node: <DrumFigure /> },
  paragraph(
    'A lot of the work went into the small details. As a wheel’s width changes, the popover grows around the wheel you’re turning, so it never slides out from under your ',
    <ByPointer fine="cursor" coarse="finger" />,
    '.',
  ),
  { kind: 'figure', id: 'model-picker-width', node: <WidthFigure /> },
  paragraph(
    <ByPointer
      fine="Hovering a wheel shows the rows above and below it, faded and lensed through the glass, which hints that it scrolls and shows when there’s nothing left."
      coarse="Turning a wheel shows the rows above and below it, faded and lensed through the glass, which shows when there’s nothing left."
    />,
    ' And past the first or last row, the wheel doesn’t stretch. The whole popover gives a little bounce instead.',
  ),
  paragraph(
    'Each wheel holds on its row until you push past it, then snaps onto the next, like a combination lock.',
  ),
  { kind: 'figure', id: 'model-picker-detent', node: <DetentFigure /> },
  paragraph(
    'Turning slowly updates the wheels after it at every row, but a quick flick waits until it settles, so they don’t churn through every row on the way. And switching labs takes you back to the last model you picked there.',
  ),
  paragraph(
    <ByPointer fine="It’s completely click-free" coarse="It opens with a single tap" />,
    ', while still keeping each control clearly separate. My implementation here purposely sacrifices intuitiveness at first in favor of usability in the long run. Once you’ve got the hang of it, changing a model or its thinking effort is a mere flick away.',
  ),
  paragraph(
    'Between everyone who’s tried it, its wheels have ticked on to a new row ',
    <TallyCount of="total" />,
    ' times so far: ',
    <TallyCount of="lab" />,
    ' on the lab, ',
    <TallyCount of="model" />,
    ' on the model and ',
    <TallyCount of="effort" />,
    ' on the effort.',
  ),
]

/** What a doohickey says, by its id; none for the ones with nothing written yet. */
export const writing: ReadonlyMap<string, readonly WritingBlock[]> = new Map([
  ['pseudo-glass', pseudoGlass],
  ['model-picker', modelPicker],
])
