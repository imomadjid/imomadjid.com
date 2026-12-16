import { Fragment, createElement, isValidElement, useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'

import { SampleButton } from '#/components/doohickey-sample'
import { writing } from '#/components/doohickey-writing'
import type { WritingBlock } from '#/components/doohickey-writing'
import { WordReveal } from '#/components/word-reveal'
import { type Doohickey, cardFill, doohickeyById, madeLabel } from '#/lib/doohickeys'
import { figuresClass } from '#/lib/figures'
import { cn } from '#/lib/utils'

/**
 * The open card as a visit straight to /doohickeys/<id> first paints it, from the server's HTML,
 * before the open view's code has loaded: the page's colour over the whole page, the open card's
 * card at its place with what it holds, and its name (the contents above it are the homepage's
 * own, already in their doohickey rows). Without it the homepage showed first and the
 * open card popped in over it. Its boxes mirror `wideRect` in src/lib/doohickey-flight.ts (the
 * homepage's column, 34rem at most, 24 px in from the sides and centred; 24 px down, 48 px from
 * 640 px, below the 56 px swipe strip on a touch screen; half the screen tall), so
 * the view takes over from it without a jump; the view hides it as it mounts (`setRoot`), and it
 * stays hidden for the rest of the visit.
 */
export function DoohickeyCover({ id }: { id: string }) {
  const doohickey = doohickeyById(id)
  return (
    <div data-doohickey-cover aria-hidden="true" inert className="fixed inset-0 z-40 bg-surface-1">
      <div className="absolute inset-x-0 top-6 bottom-0 flex flex-col sm:top-12 pointer-coarse:top-14 sm:pointer-coarse:top-14">
        <div
          className={`mx-auto flex h-[50dvh] w-[min(100%_-_3rem,34rem)] shrink-0 items-center justify-center rounded-2xl ${cardFill}`}
        >
          {doohickey?.sample === 'button' && <SampleButton inCard />}
        </div>
        <DoohickeyText id={id} name={doohickey?.name} made={doohickey?.made} />
      </div>
    </div>
  )
}

/** An entrance slot, as the About section's paragraphs take theirs (`--enter-index`). */
const slot = (index: number): CSSProperties & { '--enter-index': number } => ({
  '--enter-index': index,
})

/** `--enter-step` and `--enter-char-step` in src/styles.css, which the timing below counts in. */
const enterStep = 150
const enterCharStep = 0.8

/** The lead comes into focus as the card nears its size: the second slot, 0.3 s into the
 *  open's 0.5 s spring. Our own tuning. */
const leadAt = 2 * enterStep

/** How many characters a paragraph's word reveal counts, as WordReveal does: an inline element
 *  counts as a word of 8. */
const revealLength = (runs: Extract<WritingBlock, { kind: 'paragraph' }>['runs']) =>
  runs.reduce<number>((sum, run) => sum + (isValidElement(run) ? 8 : run.length), 0)

/**
 * When each block comes in on an open, as a slot (`--enter-index`, which may be fractional). Only
 * the lead, the first block, comes in word by word: two paragraphs revealing at once read as two
 * waves rather than reading order. The rest come in whole, from when the lead's last word starts
 * (from halfway through its sweep, the next paragraph showed before the lead's last line), a beat
 * (120 ms, our own) apart, so the eye has one place to be.
 */
function entranceSlots(blocks: readonly WritingBlock[]): number[] {
  const lead = blocks[0]
  const sweep = lead?.kind === 'paragraph' ? revealLength(lead.runs) * enterCharStep : 0
  const after = leadAt + sweep
  return blocks.map((_, index) =>
    index === 0 ? leadAt / enterStep : (after + (index - 1) * 120) / enterStep,
  )
}

/** A paragraph's runs as they are: passed as separate children, they need no keys. */
const inline = (runs: Extract<WritingBlock, { kind: 'paragraph' }>['runs']) =>
  createElement(Fragment, null, ...runs)

/** A block's name: a code block's id, or a paragraph's own words. */
const blockKey = (block: WritingBlock) =>
  block.kind === 'figure'
    ? block.id
    : block.runs.map((run) => (isValidElement(run) ? '' : run)).join('')

/** Lorem ipsum for the doohickeys with nothing written yet. */
const placeholder: readonly WritingBlock[] = [
  {
    kind: 'paragraph',
    runs: [
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
    ],
  },
  {
    kind: 'paragraph',
    runs: [
      'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
    ],
  },
]

/**
 * The open doohickey's name and what it says (src/components/doohickey-writing.tsx), under the open card in the homepage's column (34rem
 * wide, centred, in from the screen's sides as the page is), set as the homepage's intro is. The
 * name is the card's caption grown (a shared element, `title`): it flies from under the card, so
 * its box is as wide as its text and as tall for its size as the caption's (`text-sm`'s 20/14),
 * and scaling one into the other keeps the letters' shape. Across from it, when it was made, set as
 * the Gallery's camera label is (all caps, semibold, tabular slashed figures), fading in with the
 * rest of the open card (`data-doohickey-fade`). With `enter`, the paragraphs come in as
 * the About section's do, word by word out of a soft blur (`WordReveal`), and a code block out
 * of the blur whole, a slot apart from the mount, so the first starts as the card nears its size; without it (the cover, and the view on a
 * direct visit, which takes over from the cover) they are simply there. Closing, they go back into
 * the blur as the card leaves (`data-doohickey-leave`, doohickey-flight.ts).
 */
export function DoohickeyText({
  id,
  name,
  made,
  titleId,
  enter = false,
}: {
  id: string
  name?: string
  made?: Doohickey['made']
  titleId?: string
  enter?: boolean
}) {
  const blocks = writing.get(id) ?? placeholder
  const slots = entranceSlots(blocks)
  const blocksRef = useRef<HTMLDivElement>(null)

  // What starts below the fold doesn't play its entrance out of sight: a quick scroll would land
  // on it mid-blur, which reads as still loading. An observer's first report says what is on
  // screen without forcing a layout mid-flight; until it comes, every block is still waiting out
  // its delay, so one let off its entrance shows only where no one sees it.
  useEffect(() => {
    const container = blocksRef.current
    if (!enter || !container) return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries)
        if (!entry.isIntersecting) entry.target.setAttribute('data-enter-skip', '')
      observer.disconnect()
    })
    for (const block of container.querySelectorAll('[data-enter-block]')) observer.observe(block)
    return () => observer.disconnect()
  }, [enter, id])

  return (
    <div className="mx-auto w-[min(100%_-_3rem,34rem)] pt-8 pb-32 text-base leading-[1.8] text-neutral-600 transition-colors duration-300 motion-reduce:transition-none lg:pb-16 dark:text-neutral-400">
      <div className="flex items-baseline justify-between gap-6">
        <h2
          id={titleId}
          data-doohickey-shared="title"
          className="w-fit leading-[calc(20/14)] font-medium text-neutral-900 transition-colors duration-300 motion-reduce:transition-none dark:text-neutral-100"
        >
          {name}
        </h2>
        {made && (
          <p
            data-doohickey-fade
            className={cn(
              'text-xs font-semibold text-neutral-500 transition-colors duration-300 motion-reduce:transition-none',
              figuresClass,
            )}
          >
            {madeLabel(made)}
          </p>
        )}
      </div>
      <div ref={blocksRef} data-doohickey-leave>
        {blocks.map((block, index) =>
          block.kind === 'figure' ? (
            <div
              key={blockKey(block)}
              data-enter-block
              className={cn('mt-5', enter && 'animate-enter-figure')}
              style={slot(slots[index])}
            >
              {block.node}
            </div>
          ) : (
            <p
              key={blockKey(block)}
              data-enter-block
              className={cn('mt-4', enter && index > 0 && 'animate-enter')}
              style={slot(slots[index])}
            >
              {enter && index === 0 ? <WordReveal>{block.runs}</WordReveal> : inline(block.runs)}
            </p>
          ),
        )}
      </div>
    </div>
  )
}
