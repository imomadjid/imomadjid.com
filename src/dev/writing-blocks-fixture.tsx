import type { ReactNode } from 'react'

import { CodeBlock } from '#/components/code-block'
import { PlaceholderTag, SampleLink } from '#/doohickeys/figures/kit'
import { GlassCompare } from '#/doohickeys/pseudo-glass/glass-compare'
import { highlightedSnippet } from '#/doohickeys/pseudo-glass/highlighted'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { ABSlowMo } from './writing-blocks/ab-slow-mo'
import { AnnotatedCapture } from './writing-blocks/annotated-capture'
import { CurvePlot } from './writing-blocks/curve-plot'
import { Debugger } from './writing-blocks/debugger'
import { DragTheThing } from './writing-blocks/drag-the-thing'
import { ExplodedAnatomy } from './writing-blocks/exploded-anatomy'
import { MatchByEye } from './writing-blocks/match-by-eye'
import { OneSlider } from './writing-blocks/one-slider'
import { ResizeColumn } from './writing-blocks/resize-column'
import { StepThrough } from './writing-blocks/step-through'
import { Aside, DataTable, PullQuote, ScrubNumber, Sources } from './writing-blocks/text-pieces'

// Every kind of block a doohickey's essay could use, each with a proposed rule, for Imo to pick
// from before the rules go into src/doohickeys/writing-style.md. Laid out in the open doohickey's
// text column with its type (`DoohickeyText`, src/doohickeys/cover.tsx): paragraphs 16 px apart,
// figures 20 px, each figure with 24 px more room above and below, as `GlassCompare` has it.

const cuvii = { href: 'https://cuvii.dev/notes/typography/', label: 'Cuvii' } as const

type Verdict = 'Keep' | 'Maybe' | 'Cut'

type Spec = {
  name: string
  exists: boolean
  verdict: Verdict
  for: ReactNode
  wrong: ReactNode
  reduced: ReactNode
  touch: ReactNode
  still: ReactNode
  rule: ReactNode
  after?: readonly { href: string; label: string }[]
}

/** The verdicts, each a tint of its own colour: green to keep, amber for maybe, red to cut. */
const verdictClass = {
  Keep: 'bg-green-500/12 text-green-800 dark:bg-green-400/14 dark:text-green-300',
  Maybe: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/14 dark:text-amber-300',
  Cut: 'bg-red-500/10 text-red-700 dark:bg-red-400/14 dark:text-red-300',
} satisfies Record<Verdict, string>

const chip = tw(
  'inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs leading-none font-semibold',
)

function VerdictChip({ verdict }: { verdict: Verdict }) {
  return <span className={cn(chip, verdictClass[verdict])}>{verdict}</span>
}

/** Whether the block is already in the essay: a quiet outline, so the verdict carries the colour. */
function StatusChip({ exists }: { exists: boolean }) {
  return (
    <span
      className={cn(
        chip,
        'font-medium ring-1 ring-inset',
        exists
          ? 'text-blue-700 ring-blue-500/30 dark:text-blue-300 dark:ring-blue-400/35'
          : 'text-neutral-500 ring-black/10 dark:text-neutral-400 dark:ring-white/14',
      )}
    >
      {exists ? 'Exists' : 'Proposed'}
    </span>
  )
}

/** A small grey label over a block of the page: the index's groups, a card's rule, a demo. */
const eyebrow = tw('text-xs leading-5 font-medium text-neutral-500 dark:text-neutral-400')

/**
 * A block's label: what it is, whether it exists, and what it does in each case, as a card on the
 * page's wall, then the block as the essay would place it. Below `sm` each term sits over its
 * detail, so the details keep the card's whole width.
 */
function Entry({
  id,
  number,
  spec,
  children,
}: {
  id: string
  number: number
  spec: Spec
  children: ReactNode
}) {
  const rows: [string, ReactNode][] = [
    ['For', spec.for],
    ['Wrong when', spec.wrong],
    ['Reduced motion', spec.reduced],
    ['Touch', spec.touch],
    ['As a still', spec.still],
  ]
  return (
    <section id={id} className="mt-24 scroll-mt-16 first-of-type:mt-10" aria-label={spec.name}>
      <div className="overflow-hidden rounded-2xl bg-white text-sm leading-[1.6] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04)] dark:bg-white/4 dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]">
        <div className="flex flex-col gap-2 px-5 pt-4 sm:flex-row sm:items-center sm:gap-3">
          <h3 className="flex min-w-0 items-baseline gap-2.5 text-base leading-6 font-semibold text-neutral-900 dark:text-neutral-100">
            <span className="text-sm font-medium text-neutral-400 tabular-nums dark:text-neutral-500">
              {String(number).padStart(2, '0')}
            </span>
            {spec.name}
          </h3>
          <div className="flex gap-1.5 sm:ml-auto">
            <StatusChip exists={spec.exists} />
            <VerdictChip verdict={spec.verdict} />
          </div>
        </div>
        <dl className="mt-4 grid gap-y-3 px-5 pb-4 sm:grid-cols-[7.25rem_1fr] sm:gap-x-4 sm:gap-y-2">
          {rows.map(([term, detail]) => (
            <div key={term} className="grid gap-0.5 sm:contents">
              <dt className={cn(eyebrow, 'sm:pt-px')}>{term}</dt>
              <dd className="text-neutral-700 dark:text-neutral-300">{detail}</dd>
            </div>
          ))}
          {spec.after && (
            <div className="grid gap-0.5 sm:contents">
              <dt className={cn(eyebrow, 'sm:pt-px')}>After</dt>
              <dd className="flex flex-wrap gap-x-4">
                {spec.after.map((link) => (
                  <SampleLink key={link.href} href={link.href}>
                    {link.label}
                  </SampleLink>
                ))}
              </dd>
            </div>
          )}
        </dl>
        <div className="border-t border-black/6 bg-black/[0.025] px-5 pt-3 pb-4 dark:border-white/8 dark:bg-white/3">
          <p className={eyebrow}>Proposed rule</p>
          <p className="mt-0.5 text-[0.9375rem] text-neutral-900 dark:text-neutral-100">
            {spec.rule}
          </p>
        </div>
      </div>
      <p
        className={cn(
          eyebrow,
          'mt-8 flex items-center gap-3 text-neutral-400 dark:text-neutral-500',
        )}
      >
        As the essay would set it
        <span aria-hidden="true" className="h-px flex-1 bg-black/6 dark:bg-white/8" />
      </p>
      {children}
    </section>
  )
}

/** A paragraph of placeholder text, as the essay sets its paragraphs. */
function Lorem({ children }: { children?: ReactNode }) {
  return (
    <p className="mt-4">
      <PlaceholderTag />
      {children ??
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Look at how the box lands below.'}
    </p>
  )
}

/** A block as the essay places a figure: 20 px under what's before it. */
function Block({ children }: { children: ReactNode }) {
  return <div className="mt-5">{children}</div>
}

/** A group of blocks: its name as a heading, what the blocks in it share, then each block. */
function Group({
  id,
  title,
  intro,
  children,
}: {
  id: string
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <div id={id} className="mt-32 scroll-mt-16">
      <h2 className="text-xl leading-snug font-medium text-neutral-900 dark:text-neutral-100">
        {title}
      </h2>
      <p className="mt-1 text-neutral-500">{intro}</p>
      {children}
    </div>
  )
}

const crossCutting: readonly [string, ReactNode][] = [
  [
    'One idea per figure.',
    'A figure shows one thing, and the paragraph before it says what to look at. A second idea is a second figure, with a paragraph between them. Never two figures back to back.',
  ],
  [
    'The real thing first, then its parts.',
    'Where the essay takes something apart, show it working first (the card, a live demo), then the figure that pulls it apart, slows it or plots it.',
  ],
  [
    'Every figure reads as a still.',
    'At rest a figure shows its finished state with the motion drawn in (ghost outlines, a trail of dots, the curve, the labels), so it reads without a touch and in a screenshot. Interaction adds to it; it never unlocks it.',
  ],
  [
    'Spacing as GlassCompare has it.',
    'A figure sits 20 px under the text, as every block does, plus 24 px of its own above and below. Its stage is the card’s faint fill, rounded 16 px, the column’s full width. No frame inside a frame.',
  ],
  [
    'No captions.',
    'The paragraph before a figure does a caption’s job, in Imo’s words. Tags inside the stage say which half is which; the figure’s aria-label says it for screen readers. The one exception is words that change with the figure, such as a step’s name and sentence, set centred 12 px under its controls.',
  ],
  [
    'Controls under the figure, in one row.',
    'Centred 12 px under the stage, each control 36 px tall so the row reads as one set, in the Photo and Solid toggle’s faint track and 12 px semibold. Choices are one segmented control, its 28 px options inside the track; a button with words is a pill, one with only an icon (Play, previous, next) a circle, never an oblong, its 16 px Tabler icon optically centred. Nothing sits on the subject but a handle you drag. Each press plays cuelume’s select, subtle.',
  ],
  [
    'Two colours.',
    'The subject in the text’s ink; what’s hidden (outlines, springs, targets, trails, pins) in iOS’s system blue. Nothing else is coloured.',
  ],
  [
    'Nothing see-through over content without frost.',
    'A tag, pin or badge that sits over the drawing is either solid or frosts what’s under it (a 10 px backdrop blur, as the comparison’s tags do), so shapes never show through it as overlapping outlines. Never fade one by opacity alone.',
  ],
  [
    'Plays once, then waits.',
    'A figure plays once the first time it comes on screen, after its entrance, then waits for Replay. No endless loops in the essay; the card above is the one thing that plays by itself.',
  ],
  [
    'Reduced motion.',
    'Followed live. Nothing plays by itself; a figure rests on its still. Pressing Play or Replay still plays, since the reader asked; switching between states jumps or crossfades.',
  ],
  [
    'Touch.',
    'Every control is a tap. Drags are sideways only and keep the page’s vertical scroll (touch-pan-y). Nothing hides behind a hover: what a hover shows, a tap or focus shows too.',
  ],
  [
    'Only on screen.',
    'A figure animates only while on screen (an IntersectionObserver, no layout reads) and only while playing or dragged. Motion is worked out from time (the spring’s step response), not stepped, so a scrub costs nothing and a paused figure runs no frames.',
  ],
  [
    'Enters with the text.',
    'Figures come in with DoohickeyText’s figure reveal (a 4 px blur over 600 ms) and have no entrance of their own.',
  ],
  [
    'Numbers come from code.',
    'A value printed on a figure (an overshoot, a size, a time) is computed from the same settings the thing uses, never typed in, as the writing guide already asks of the text.',
  ],
  [
    'A budget.',
    'At most three interactive figures in an essay, plus code blocks. If a fourth seems needed, one of the others is doing two jobs.',
  ],
]

const existing = {
  paragraph: {
    name: 'Paragraph with inline link',
    exists: true,
    verdict: 'Keep',
    for: 'Everything said in words: the essay is mostly this.',
    wrong: 'Never; but a run of numbers or steps reads better as a figure.',
    reduced: 'Comes in on the lead’s line reveal or the blocks’ fade, as now.',
    touch: 'Links are tapped as links.',
    still: 'Text.',
    rule: 'Links are underlined text on a phrase of Imo’s, to the source itself, never “here”. No bold or italics for emphasis; the sentence carries it.',
  },
  code: {
    name: 'Code block',
    exists: true,
    verdict: 'Keep',
    for: 'Code the reader will copy, or must read to follow the essay.',
    wrong:
      'Showing how something moves or looks: show it instead. A one-line value belongs in the sentence.',
    reduced: 'Show more opens without its spring.',
    touch: 'Copy and Show more are taps; the header and toggle stick as you scroll.',
    still: 'Its first twelve lines, fading out.',
    rule: 'Only code meant to be copied or read closely, highlighted ahead of time, its size checked by a test. At most one per essay.',
  },
  compare: {
    name: 'Drag to compare',
    exists: true,
    verdict: 'Keep',
    for: 'Two renderings of the same thing, to judge how close they are.',
    wrong: 'Two things that move differently: a drag can’t show motion. Use the A/B below.',
    reduced: 'The backdrop crossfades at once.',
    touch: 'Drag the line; the page still scrolls vertically.',
    still: 'Half and half, each half tagged.',
    rule: 'For two stills of the same scene, laid out the same, so only the thing compared differs. Tags on each half; no caption.',
  },
  toggle: {
    name: 'Segmented toggle under a figure',
    exists: true,
    verdict: 'Keep',
    for: 'Switching a figure between a few named states (backdrop, variant, spring, speed).',
    wrong: 'More than five options, or a continuous value: that’s a slider.',
    reduced: 'The highlight jumps.',
    touch: 'Each option is a 28 px tall tap.',
    still: 'Shows the state the figure opens in.',
    rule: 'The one control style for choices: two to five options (five only for numbered moments, as in the step-through), as wide as each other, one highlight sliding between them, centred under the figure. This page’s Segmented generalises BackdropToggle.',
  },
} satisfies Record<string, Spec>

const comparing = {
  ab: {
    name: 'A/B with slow-mo',
    exists: false,
    verdict: 'Keep',
    for: 'Two versions of one interaction side by side, where the difference is in how they move: a popover growing from its middle or from its pill, a lean with and without momentum.',
    wrong:
      'A difference you can see standing still (use drag to compare), or one version alone (use the debugger).',
    reduced: 'Doesn’t play by itself; rests on its still. Replay still plays, at the speed picked.',
    touch: 'Replay and the speed are taps; the halves stay side by side on a phone.',
    still:
      'Each half’s end state, with its starting outline dashed and lines from the point it grows from (a dot) through to the panel’s corners, so the origin shows.',
    rule: 'Both halves run on one clock, so they start together; label them A and B with what differs. Speeds are 1×, 0.5× and 0.25×, slowing the spring itself, not dropping frames.',
    after: [
      { href: 'https://emilkowal.ski/ui/origin-aware-animations', label: 'Emil Kowalski' },
      { href: 'https://benji.org/family-values', label: 'Benji Taylor' },
    ],
  },
  resize: {
    name: 'Drag the edge',
    exists: false,
    verdict: 'Keep',
    for: 'How a layout answers to its width: the same text or controls set two to four ways in one column, all wrapping again as you drag its edge.',
    wrong:
      'When only one width matters (show that one), or the versions differ whatever the width (use drag to compare).',
    reduced: 'Nothing moves but what you drag.',
    touch: 'Drag the edge sideways; the page still scrolls vertically.',
    still:
      'The column at a width where the versions differ, its width on a dimension line and what differs in blue.',
    rule: 'Real text, wrapped by the browser, never a drawing of it. Every version shares the one edge, each under its name, with what changed between them in blue. Starts at a width that shows the difference and fits a phone; Reset goes back to it.',
    after: [cuvii],
  },
} satisfies Record<string, Spec>

const takingApart = {
  debugger: {
    name: 'Debugger with a playhead',
    exists: false,
    verdict: 'Keep',
    for: 'One motion you need to see inside: where it starts and lands, the spring pulling it, its speed. The drum, the glass’s rim, the lean.',
    wrong:
      'When the motion is simple enough to watch; when the layers would be most of the picture.',
    reduced: 'Doesn’t play by itself; scrubbing and Play still work.',
    touch: 'Drag the playhead sideways; Play and Layers are taps.',
    still:
      'The end state with its layers on: start and end outlines, the target, and a dot where the box was every 50 ms.',
    rule: 'Starts with its layers on, at the end. One switch for the layers, a playhead, Play. A readout of time, progress and speed under the subject, from the code.',
    after: [
      { href: 'https://www.raphaelsalaja.com/work/glass-menu', label: 'Glass menu' },
      { href: 'https://www.raphaelsalaja.com/work/genie', label: 'Genie' },
    ],
  },
  steps: {
    name: 'Step-through moments',
    exists: false,
    verdict: 'Maybe',
    for: 'A gesture that only makes sense as a sequence of named moments: strain, break away, click, settle.',
    wrong:
      'When the moments are just points on one smooth move: put numbered marks on the debugger’s playhead instead.',
    reduced: 'Each step jumps to its state.',
    touch: 'Numbers, previous and next are taps.',
    still:
      'Its most telling moment, the click, with all the moments numbered under it and its name and sentence as the caption, the scroll and the wheel each read out in rows, what changed in blue.',
    rule: 'Three to five moments, each a number and a name of a word or two, with one placeholder-free sentence of what changes. Could merge into the debugger as marks on its timeline.',
  },
  anatomy: {
    name: 'Exploded anatomy',
    exists: false,
    verdict: 'Keep',
    for: 'A component made of stacked layers: the popover’s glass over the drum, the pill’s fill and rim.',
    wrong: 'Layers that differ only in a value (show a slider), or more than five of them.',
    reduced: 'Takes apart and puts together at once; the labels crossfade.',
    touch: 'One tap to put together or take apart.',
    still: 'Apart, labelled, with measurements: the diagram itself.',
    rule: 'Starts apart, layers stacked bottom to top as drawn, each named with its one measurement, all from the code. One button puts it back.',
    after: [
      { href: 'https://www.raphaelsalaja.com/work/command-menu', label: 'Command menu' },
      { href: 'https://www.raphaelsalaja.com/work/notifications', label: 'Notifications' },
    ],
  },
  capture: {
    name: 'Annotated capture',
    exists: false,
    verdict: 'Maybe',
    for: 'Something that can’t run in the page (iOS itself, a trackpad’s feel), shown as a recording or still with numbered “notice how” notes.',
    wrong: 'Anything that can run live: a live demo beats a recording of it.',
    reduced: 'A recording doesn’t autoplay; it shows its poster frame and a Play pill.',
    touch: 'Tap a note to mark its pin.',
    still: 'The poster with its pins; the notes are text under it.',
    rule: 'Only for what can’t run in the page. At most three pins, numbered, each with one short sentence under the stage. A recording is muted, plays inline, only on screen.',
    after: [{ href: 'https://rauno.me/craft/interaction-design', label: 'Rauno Freiberg' }],
  },
} satisfies Record<string, Spec>

const tuning = {
  direct: {
    name: 'Drag the thing itself',
    exists: false,
    verdict: 'Keep',
    for: 'One value you can take hold of on the subject: a corner’s radius, a gap, the space between two letters.',
    wrong:
      'A value with no place on the subject to grab, such as a spring’s bounce (use the slider), or two values at once.',
    reduced: 'Nothing moves but what you drag.',
    touch: 'A 44 px place to grab, dragged sideways; the arrow keys move it too.',
    still: 'The value it starts on, its handle and what the value measures drawn on the subject.',
    rule: 'The handle sits on what it changes and moves as far as the pointer does, never jumping to it. One value, read out under the subject, with Reset under the figure.',
    after: [cuvii],
  },
  curve: {
    name: 'Curve plot beside a live demo',
    exists: false,
    verdict: 'Keep',
    for: 'Why a motion feels the way it does: the spring’s shape, a dot every 50 ms, its overshoot, next to the thing moving on the same scale.',
    wrong:
      'An easing nobody will compare against another; a plot of something the reader can’t see move.',
    reduced: 'The plot and its trail are the still; Replay still runs the dot.',
    touch: 'Taps only.',
    still:
      'The whole curve, its dots, the overshoot marked and printed at its peak where it is 1% or more, time ticked along the foot, the trail on the track.',
    rule: 'Time across, value up, the demo on the plot’s own vertical scale so the two line up. Dots every 50 ms; overshoot printed at its peak, computed (or “no overshoot” when there is none, “no visible overshoot” under 1%); the spring’s name and settings in a legend. Up to three named springs in a toggle.',
    after: [
      { href: 'https://www.raphaelsalaja.com/work/apple', label: 'Raphael Salaja' },
      { href: 'https://www.joshwcomeau.com/animation/css-transitions/', label: 'Josh Comeau' },
    ],
  },
  slider: {
    name: 'One slider, one quantity',
    exists: false,
    verdict: 'Maybe',
    for: 'One value worth feeling out, with what it works out to read out live: a bounce, how far a row takes to scroll.',
    wrong:
      'Several values at once (that’s a tuning panel, not an essay), or one that has a single right answer.',
    reduced: 'The box jumps to where the value puts it.',
    touch: 'The slider’s own drag and keys; the box plays when the drag lets go.',
    still:
      'The value Imo picked, with its readout, and the start, stop and furthest overshoot marked on the line.',
    rule: 'One slider, starting on the value the thing really uses, with its readout in a sentence of plain terms. Better still as the curve plot’s control than a figure of its own.',
    after: [
      {
        href: 'https://www.joshwcomeau.com/animation/a-friendly-introduction-to-spring-physics/',
        label: 'Josh Comeau',
      },
      { href: 'https://ciechanow.ski/cameras-and-lenses/', label: 'Bartosz Ciechanowski' },
    ],
  },
  match: {
    name: 'Match it by eye',
    exists: false,
    verdict: 'Maybe',
    for: 'Showing that the eye and the numbers disagree: something slightly off that the reader sets right, then checks against the answer.',
    wrong: 'When there’s no answer to check against, or the point is plain without trying it.',
    reduced: 'The answer shows at once, as it always does.',
    touch: 'The slider’s own drag; Answer is a tap.',
    still:
      'Only where it starts, off: the answer waits for a press, so the text has to give it too. The one block here that bends the still rule.',
    rule: 'Starts on what the numbers say, not on the answer, and shows no numbers until asked. The answer is worked out in code and drawn over the reader’s, with both values. At most one per essay.',
    after: [cuvii],
  },
} satisfies Record<string, Spec>

const textLevel = {
  table: {
    name: 'Data table',
    exists: false,
    verdict: 'Maybe',
    for: 'Facts that line up in columns: a lineup of models with their tiers and efforts.',
    wrong:
      'Two or three facts (a sentence holds them), or anything the reader should feel rather than look up.',
    reduced: 'Nothing moves.',
    touch:
      'Fits the phone’s column, its last column wrapping; it scrolls sideways, with its edge fading, only if it can’t.',
    still: 'It is one.',
    rule: 'Only where the essay’s argument is the comparison. Figures tabular, its data from the code (models.ts), no more than four columns.',
  },
  number: {
    name: 'Scrubbable number',
    exists: false,
    verdict: 'Cut',
    for: 'A number in a sentence you drag to see what follows from it.',
    wrong:
      'Mostly: it’s easy to miss, a second marked word next to links, and a slider says the same more plainly.',
    reduced: 'Nothing moves but the numbers.',
    touch: 'Drag sideways; arrow keys step it.',
    still: 'The sentence with the value in use.',
    rule: 'Leave it out; use the slider. If kept, one per essay, a coloured word on a faint fill, apart from links.',
    after: [{ href: 'https://worrydream.com/Tangle/', label: 'Tangle' }],
  },
  sources: {
    name: 'Footnotes and sources',
    exists: false,
    verdict: 'Cut',
    for: 'Pointing at where a claim comes from without a link in the sentence.',
    wrong:
      'Here: the essay already links the phrase itself, and a numbered note is an aside in another form.',
    reduced: 'Nothing moves.',
    touch: 'The number is a tap target, small to look at but grown to a finger’s size.',
    still: 'Numbers and a list.',
    rule: 'Link the phrase itself, as now. No footnote numbers; at most a plain list of sources at the foot when there are many.',
  },
  quote: {
    name: 'Pull quote',
    exists: false,
    verdict: 'Cut',
    for: 'Lifting a line out to set it large.',
    wrong: 'In a short essay, it repeats what the reader just read.',
    reduced: 'Nothing moves.',
    touch: 'Nothing to touch.',
    still: 'Text.',
    rule: 'Leave it out.',
  },
  aside: {
    name: 'Aside',
    exists: false,
    verdict: 'Cut',
    for: 'A side note boxed off from the text.',
    wrong:
      'His voice guide already pushes against bracketed asides; a box is the same aside, louder.',
    reduced: 'Nothing moves.',
    touch: 'Nothing to touch.',
    still: 'Text.',
    rule: 'Leave it out. A side note is a sentence of its own, or isn’t needed.',
  },
} satisfies Record<string, Spec>

type GroupDef = {
  id: string
  title: string
  intro: string
  entries: readonly { id: string; spec: Spec; demo: ReactNode }[]
}

/** The page's blocks in order, so the index and the entries come from one list. */
const groups: readonly GroupDef[] = [
  {
    id: 'today',
    title: 'In the essay today',
    intro: 'What Pseudo Glass already uses, shown as it is.',
    entries: [
      {
        id: 'paragraph',
        spec: existing.paragraph,
        demo: (
          <p className="mt-4">
            <PlaceholderTag />
            Lorem ipsum dolor sit amet, as{' '}
            <SampleLink href="https://developer.apple.com/design/human-interface-guidelines/materials">
              Apple’s guidelines
            </SampleLink>{' '}
            say, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore
            magna aliqua.
          </p>
        ),
      },
      {
        id: 'code',
        spec: existing.code,
        demo: (
          <Block>
            <CodeBlock label="Pseudo glass, CSS" snippet={highlightedSnippet} />
          </Block>
        ),
      },
      {
        id: 'compare',
        spec: existing.compare,
        demo: (
          <Block>
            <GlassCompare />
          </Block>
        ),
      },
      {
        id: 'toggle',
        spec: existing.toggle,
        demo: (
          <p className="mt-4 text-neutral-500">
            The Photo and Solid toggle under Drag to compare, just above, is the real one. Every
            control on this page reuses its look.
          </p>
        ),
      },
    ],
  },
  {
    id: 'comparing',
    title: 'Comparing',
    intro: 'Two versions of the same thing, for the reader to judge.',
    entries: [
      {
        id: 'ab',
        spec: comparing.ab,
        demo: (
          <>
            <Lorem>
              Lorem ipsum dolor sit amet. Watch where each panel grows from, then slow it down.
            </Lorem>
            <Block>
              <ABSlowMo />
            </Block>
          </>
        ),
      },
      {
        id: 'resize',
        spec: comparing.resize,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Drag the edge and watch each last line.</Lorem>
            <Block>
              <ResizeColumn />
            </Block>
          </>
        ),
      },
    ],
  },
  {
    id: 'taking-apart',
    title: 'Taking it apart',
    intro: 'One thing, shown from the inside: its hidden layers, its moments, its parts.',
    entries: [
      {
        id: 'debugger',
        spec: takingApart.debugger,
        demo: (
          <>
            <Lorem />
            <Block>
              <Debugger />
            </Block>
          </>
        ),
      },
      {
        id: 'steps',
        spec: takingApart.steps,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Step through the turn one moment at a time.</Lorem>
            <Block>
              <StepThrough />
            </Block>
          </>
        ),
      },
      {
        id: 'anatomy',
        spec: takingApart.anatomy,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Here is the pill, pulled apart.</Lorem>
            <Block>
              <ExplodedAnatomy />
            </Block>
          </>
        ),
      },
      {
        id: 'capture',
        spec: takingApart.capture,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Three things to notice in the capture.</Lorem>
            <Block>
              <AnnotatedCapture />
            </Block>
          </>
        ),
      },
    ],
  },
  {
    id: 'tuning',
    title: 'Tuning',
    intro: 'How a value shapes a motion or a shape: plotted, on a slider or in the reader’s hand.',
    entries: [
      {
        id: 'curve',
        spec: tuning.curve,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Each dot is 50 ms apart.</Lorem>
            <Block>
              <CurvePlot />
            </Block>
          </>
        ),
      },
      {
        id: 'slider',
        spec: tuning.slider,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Try a little more bounce.</Lorem>
            <Block>
              <OneSlider />
            </Block>
          </>
        ),
      },
      {
        id: 'direct',
        spec: tuning.direct,
        demo: (
          <>
            <Lorem>Lorem ipsum dolor sit amet. Drag the dot to round the corners.</Lorem>
            <Block>
              <DragTheThing />
            </Block>
          </>
        ),
      },
      {
        id: 'match',
        spec: tuning.match,
        demo: (
          <>
            <Lorem>
              Lorem ipsum dolor sit amet. Nudge the triangle until it looks centred, then check.
            </Lorem>
            <Block>
              <MatchByEye />
            </Block>
          </>
        ),
      },
    ],
  },
  {
    id: 'in-the-text',
    title: 'In the text',
    intro: 'Small pieces at the level of a sentence, worth deciding on.',
    entries: [
      {
        id: 'table',
        spec: textLevel.table,
        demo: (
          <Block>
            <DataTable />
          </Block>
        ),
      },
      {
        id: 'number',
        spec: textLevel.number,
        demo: (
          <div className="mt-4">
            <ScrubNumber />
          </div>
        ),
      },
      {
        id: 'sources',
        spec: textLevel.sources,
        demo: (
          <div className="mt-4">
            <Sources />
          </div>
        ),
      },
      {
        id: 'quote',
        spec: textLevel.quote,
        demo: (
          <Block>
            <PullQuote />
          </Block>
        ),
      },
      {
        id: 'aside',
        spec: textLevel.aside,
        demo: (
          <Block>
            <Aside />
          </Block>
        ),
      },
    ],
  },
]

/** Each entry's number down the page, counting on across the groups. */
const numbered = groups.map((group, groupIndex) => {
  const before = groups.slice(0, groupIndex).reduce((sum, { entries }) => sum + entries.length, 0)
  return {
    ...group,
    entries: group.entries.map((entry, index) => ({ ...entry, number: before + index + 1 })),
  }
})

const allSpecs = groups.flatMap((group) => group.entries.map((entry) => entry.spec))
const tally = (['Keep', 'Maybe', 'Cut'] as const).map(
  (verdict) => [verdict, allSpecs.filter((spec) => spec.verdict === verdict).length] as const,
)

const sectionHeading = tw(
  'border-b border-black/8 pb-2 text-xs leading-5 font-semibold tracking-wide text-neutral-500 uppercase dark:border-white/10 dark:text-neutral-400',
)

/** Every block on one screen with its verdict, each a link to its entry. */
function Index() {
  return (
    <nav className="mt-12" aria-labelledby="index">
      <div className={cn(sectionHeading, 'flex items-baseline justify-between gap-4')}>
        <h2 id="index">The blocks</h2>
        <p className="font-medium tracking-normal normal-case tabular-nums">
          {allSpecs.length} blocks:{' '}
          {tally.map(([verdict, count], index) => (
            <span key={verdict}>
              {index > 0 && ', '}
              {count} {verdict.toLowerCase()}
            </span>
          ))}
        </p>
      </div>
      {numbered.map((group) => (
        <div key={group.id} className="mt-5">
          <p className={eyebrow}>{group.title}</p>
          <ol className="mt-1">
            {group.entries.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  className="-mx-2 flex min-h-9 items-center gap-3 rounded-lg px-2 text-sm transition-colors duration-180 outline-none hover:bg-black/4 focus-visible:ring-1 focus-visible:ring-focus-ring motion-reduce:transition-none dark:hover:bg-white/5"
                >
                  <span className="w-5 shrink-0 text-xs text-neutral-400 tabular-nums dark:text-neutral-500">
                    {String(entry.number).padStart(2, '0')}
                  </span>
                  <span className="min-w-0 flex-1 text-neutral-900 dark:text-neutral-100">
                    {entry.spec.name}
                  </span>
                  {entry.spec.exists && (
                    <span className="hidden text-xs text-neutral-400 sm:inline dark:text-neutral-500">
                      Exists
                    </span>
                  )}
                  <span className="flex w-14 justify-end">
                    <VerdictChip verdict={entry.spec.verdict} />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  )
}

export function WritingBlocksFixture() {
  return (
    <div className="mx-auto w-[min(100%,34rem)] pb-32 text-base leading-[1.8] text-neutral-600 dark:text-neutral-400">
      <header>
        <h1 className="text-display font-medium text-neutral-900 dark:text-neutral-100">
          Writing blocks
        </h1>
        <p className="mt-2">
          Every kind of block a doohickey’s essay could use, in the open doohickey’s column and
          type, so each reads as it would there. Each has a label: what it’s for, when it’s wrong,
          what it does with reduced motion, on touch and as a still, a proposed rule and a
          recommendation. The demos show each block’s form on a neutral subject; wording marked
          placeholder isn’t Imo’s. Pick which to allow, and the rules go into the writing guide.
        </p>
      </header>

      <Index />

      <section className="mt-16" aria-labelledby="cross-cutting">
        <h2 id="cross-cutting" className={sectionHeading}>
          Proposed rules for every figure
        </h2>
        <ol className="mt-5 grid gap-4 text-sm leading-[1.65]">
          {crossCutting.map(([title, body], index) => (
            <li key={title} className="grid grid-cols-[1.25rem_1fr] gap-x-3">
              <span className="text-right text-neutral-400 tabular-nums dark:text-neutral-500">
                {index + 1}
              </span>
              <p>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {title}
                </span>{' '}
                {body}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {numbered.map((group) => (
        <Group key={group.id} id={group.id} title={group.title} intro={group.intro}>
          {group.entries.map((entry) => (
            <Entry key={entry.id} id={entry.id} number={entry.number} spec={entry.spec}>
              {entry.demo}
            </Entry>
          ))}
        </Group>
      ))}
    </div>
  )
}
