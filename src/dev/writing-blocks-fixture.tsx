import type { ReactNode } from 'react'

import { CodeBlock } from '#/components/code-block'
import { GlassCompare } from '#/doohickeys/pseudo-glass/glass-compare'
import { highlightedSnippet } from '#/doohickeys/pseudo-glass/highlighted'
import { cn } from '#/lib/utils'

import { ABSlowMo } from './writing-blocks/ab-slow-mo'
import { AnnotatedCapture } from './writing-blocks/annotated-capture'
import { CurvePlot } from './writing-blocks/curve-plot'
import { Debugger } from './writing-blocks/debugger'
import { ExplodedAnatomy } from './writing-blocks/exploded-anatomy'
import { PlaceholderTag, SampleLink } from './writing-blocks/kit'
import { OneSlider } from './writing-blocks/one-slider'
import { StepThrough } from './writing-blocks/step-through'
import { Aside, DataTable, PullQuote, ScrubNumber, Sources } from './writing-blocks/text-pieces'

// Every kind of block a doohickey's essay could use, each with a proposed rule, for Imo to pick
// from before the rules go into src/doohickeys/writing-style.md. Laid out in the open doohickey's
// text column with its type (`DoohickeyText`, src/doohickeys/cover.tsx): paragraphs 16 px apart,
// figures 20 px, each figure with 24 px more room above and below, as `GlassCompare` has it.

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

const verdictClass = {
  Keep: 'bg-green-500/12 text-green-700 dark:text-green-300',
  Maybe: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Cut: 'bg-red-500/12 text-red-700 dark:text-red-300',
} satisfies Record<Verdict, string>

const badge = 'rounded-full px-2 text-[0.6875rem] leading-5 font-semibold'

/** A block's label: what it is, whether it exists, and what it does in each case. */
function Entry({ spec, children }: { spec: Spec; children: ReactNode }) {
  const rows: [string, ReactNode][] = [
    ['For', spec.for],
    ['Wrong when', spec.wrong],
    ['Reduced motion', spec.reduced],
    ['Touch', spec.touch],
    ['As a still', spec.still],
  ]
  return (
    <section className="mt-20 first:mt-10" aria-label={spec.name}>
      <div className="rounded-2xl border border-dashed border-black/12 p-4 text-sm leading-normal dark:border-white/14">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-base font-semibold text-neutral-900 dark:text-neutral-100">
            {spec.name}
          </h3>
          <span
            className={cn(
              badge,
              spec.exists
                ? 'bg-blue-500/12 text-blue-700 dark:text-blue-300'
                : 'bg-black/6 text-neutral-600 dark:bg-white/8 dark:text-neutral-300',
            )}
          >
            {spec.exists ? 'Exists' : 'Proposed'}
          </span>
          <span className={cn(badge, verdictClass[spec.verdict])}>{spec.verdict}</span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {rows.map(([term, detail]) => (
            <div key={term} className="contents">
              <dt className="text-xs leading-5 font-semibold whitespace-nowrap text-neutral-500">
                {term}
              </dt>
              <dd>{detail}</dd>
            </div>
          ))}
          {spec.after && (
            <div className="contents">
              <dt className="text-xs leading-5 font-semibold text-neutral-500">After</dt>
              <dd className="flex flex-wrap gap-x-3">
                {spec.after.map((link) => (
                  <SampleLink key={link.href} href={link.href}>
                    {link.label}
                  </SampleLink>
                ))}
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-3 border-t border-black/8 pt-3 text-neutral-900 dark:border-white/10 dark:text-neutral-100">
          <span className="font-semibold">Proposed rule. </span>
          {spec.rule}
        </p>
      </div>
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

function Group({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="mt-24">
      <h2 className="border-b border-black/8 pb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-white/10">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-normal text-neutral-500">{intro}</p>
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
    'The paragraph before a figure does a caption’s job, in Imo’s words. Tags inside the stage say which half is which; the figure’s aria-label says it for screen readers.',
  ],
  [
    'Controls under the figure, in one row.',
    'Centred 12 px under the stage: 28 px pills in a faint track, 12 px semibold, as the Photo and Solid toggle is. Choices are one segmented control; Play and Replay one pill each, with a 14 px Tabler icon. Nothing sits on the subject but a handle you drag. Each press plays cuelume’s select, subtle.',
  ],
  [
    'Two colours.',
    'The subject in the text’s ink; what’s hidden (outlines, springs, targets, trails, pins) in iOS’s system blue. Nothing else is coloured.',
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
    wrong: 'More than four options, or a continuous value: that’s a slider.',
    reduced: 'The highlight jumps.',
    touch: 'Each option is a 28 px tall tap.',
    still: 'Shows the state the figure opens in.',
    rule: 'The one control style for choices: two to four options, as wide as each other, one highlight sliding between them, centred under the figure. This page’s Segmented generalises BackdropToggle.',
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
      'Each half’s end state with dashed outlines where it was a few moments in, so the origin shows.',
    rule: 'Both halves run on one clock, so they start together; label them A and B with what differs. Speeds are 1x, ½x and ¼x, slowing the spring itself, not dropping frames.',
    after: [
      { href: 'https://emilkowal.ski/ui/origin-aware-animations', label: 'Emil Kowalski' },
      { href: 'https://benji.org/family-values', label: 'Benji Taylor' },
    ],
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
    still: 'The end state with its layers on: start and end outlines, the target.',
    rule: 'Starts with its layers on, at the end. One switch for the layers, a playhead, Play. A readout of time and value under the subject, from the code.',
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
      'Its first moment, with all the moments numbered under it. Better: start on the most telling one.',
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
    rule: 'Only for what can’t run in the page. At most three pins, numbered, each with one line under the stage. A recording is muted, plays inline, only on screen.',
    after: [{ href: 'https://rauno.me/craft/interaction-design', label: 'Rauno Freiberg' }],
  },
} satisfies Record<string, Spec>

const tuning = {
  curve: {
    name: 'Curve plot beside a live demo',
    exists: false,
    verdict: 'Keep',
    for: 'Why a motion feels the way it does: the spring’s shape, a dot every 50 ms, its overshoot, next to the thing moving on the same scale.',
    wrong:
      'An easing nobody will compare against another; a plot of something the reader can’t see move.',
    reduced: 'The plot and its trail are the still; Replay still runs the dot.',
    touch: 'Taps only.',
    still: 'The whole curve, its dots, the overshoot printed, the trail on the track.',
    rule: 'Time across, value up, the demo on the plot’s own vertical scale so the two line up. Dots every 50 ms; overshoot printed at its peak, computed. Up to three named springs in a toggle.',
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
    touch: 'The slider’s own drag and keys.',
    still: 'The value Imo picked, with its readout.',
    rule: 'One slider, starting on the value the thing really uses, with its readout in a sentence of plain terms. Better still as the curve plot’s control than a figure of its own.',
    after: [
      {
        href: 'https://www.joshwcomeau.com/animation/a-friendly-introduction-to-spring-physics/',
        label: 'Josh Comeau',
      },
      { href: 'https://ciechanow.ski/cameras-and-lenses/', label: 'Bartosz Ciechanowski' },
    ],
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
    touch: 'Scrolls sideways inside itself on a phone.',
    still: 'It is one.',
    rule: 'Only where the essay’s argument is the comparison. Figures tabular, its data from the code (models.ts), no more than four columns.',
  },
  number: {
    name: 'Scrubbable number',
    exists: false,
    verdict: 'Cut',
    for: 'A number in a sentence you drag to see what follows from it.',
    wrong:
      'Mostly: it’s easy to miss, a second underlined thing next to links, and a slider says the same more plainly.',
    reduced: 'Nothing moves but the numbers.',
    touch: 'Drag sideways; arrow keys step it.',
    still: 'The sentence with the value in use.',
    rule: 'Leave it out; use the slider. If kept, one per essay, styled apart from links.',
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
    touch: 'The number is a tap target, but a small one.',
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

      <section className="mt-12" aria-labelledby="cross-cutting">
        <h2
          id="cross-cutting"
          className="border-b border-black/8 pb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-white/10"
        >
          Proposed rules for every figure
        </h2>
        <ol className="mt-4 grid gap-3 text-sm leading-relaxed">
          {crossCutting.map(([title, body], index) => (
            <li key={title} className="flex gap-3">
              <span className="w-5 shrink-0 text-right font-semibold text-neutral-400 tabular-nums">
                {index + 1}
              </span>
              <span>
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {title}
                </span>{' '}
                {body}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <Group title="In the essay today" intro="What Pseudo Glass already uses, shown as it is.">
        <Entry spec={existing.paragraph}>
          <p className="mt-4">
            <PlaceholderTag />
            Lorem ipsum dolor sit amet, as{' '}
            <SampleLink href="https://developer.apple.com/design/human-interface-guidelines/materials">
              Apple’s guidelines
            </SampleLink>{' '}
            say, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore
            magna aliqua.
          </p>
        </Entry>
        <Entry spec={existing.code}>
          <Block>
            <CodeBlock label="Pseudo glass, CSS" snippet={highlightedSnippet} />
          </Block>
        </Entry>
        <Entry spec={existing.compare}>
          <Block>
            <GlassCompare />
          </Block>
        </Entry>
        <Entry spec={existing.toggle}>
          <p className="mt-4 text-sm leading-normal text-neutral-500">
            The Photo and Solid toggle above is the real one. Every control on this page reuses its
            look.
          </p>
        </Entry>
      </Group>

      <Group title="Comparing" intro="Two versions of the same thing, for the reader to judge.">
        <Entry spec={comparing.ab}>
          <Lorem>
            Lorem ipsum dolor sit amet. Watch where each panel grows from, then slow it down.
          </Lorem>
          <Block>
            <ABSlowMo />
          </Block>
        </Entry>
      </Group>

      <Group
        title="Taking it apart"
        intro="One thing, shown from the inside: its hidden layers, its moments, its parts."
      >
        <Entry spec={takingApart.debugger}>
          <Lorem />
          <Block>
            <Debugger />
          </Block>
        </Entry>
        <Entry spec={takingApart.steps}>
          <Lorem>Lorem ipsum dolor sit amet. Step through the turn one moment at a time.</Lorem>
          <Block>
            <StepThrough />
          </Block>
        </Entry>
        <Entry spec={takingApart.anatomy}>
          <Lorem>Lorem ipsum dolor sit amet. Here is the pill, pulled apart.</Lorem>
          <Block>
            <ExplodedAnatomy />
          </Block>
        </Entry>
        <Entry spec={takingApart.capture}>
          <Lorem>Lorem ipsum dolor sit amet. Three things to notice in the capture.</Lorem>
          <Block>
            <AnnotatedCapture />
          </Block>
        </Entry>
      </Group>

      <Group title="Tuning" intro="How a value shapes a motion, plotted or put on a slider.">
        <Entry spec={tuning.curve}>
          <Lorem>Lorem ipsum dolor sit amet. Each dot is 50 ms apart.</Lorem>
          <Block>
            <CurvePlot />
          </Block>
        </Entry>
        <Entry spec={tuning.slider}>
          <Lorem>Lorem ipsum dolor sit amet. Try a little more bounce.</Lorem>
          <Block>
            <OneSlider />
          </Block>
        </Entry>
      </Group>

      <Group
        title="In the text"
        intro="Small pieces at the level of a sentence, worth deciding on."
      >
        <Entry spec={textLevel.table}>
          <Block>
            <DataTable />
          </Block>
        </Entry>
        <Entry spec={textLevel.number}>
          <div className="mt-4">
            <ScrubNumber />
          </div>
        </Entry>
        <Entry spec={textLevel.sources}>
          <div className="mt-4">
            <Sources />
          </div>
        </Entry>
        <Entry spec={textLevel.quote}>
          <Block>
            <PullQuote />
          </Block>
        </Entry>
        <Entry spec={textLevel.aside}>
          <Block>
            <Aside />
          </Block>
        </Entry>
      </Group>
    </div>
  )
}
