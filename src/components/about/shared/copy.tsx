import type { ReactElement } from 'react'

import { WordReveal } from '#/components/word-reveal'
import { anchored } from '#/lib/about/anchors'
import { tw } from '#/lib/tw'

/** The About paragraphs' column: the homepage's size, leading, rhythm and muted colour. */
export const aboutBodyClass = tw(
  'space-y-8 text-base leading-[1.8] text-neutral-600 transition-colors duration-300 motion-reduce:transition-none dark:text-neutral-400',
)

/** The first paragraph, darker than the rest. Its `--enter-index` slot is its own to set. */
export const aboutLeadClass = tw(
  'text-neutral-900 transition-colors duration-300 motion-reduce:transition-none dark:text-neutral-100',
)

/**
 * A paragraph's copy with each of `anchors`' phrases replaced by its treatment (`anchored`, in
 * src/lib/about/anchors.ts, says how phrases are found), coming in word by word through
 * WordReveal from the enclosing paragraph's `--enter-index` slot. Each anchor is kept whole and
 * comes into focus as one word of about eight characters; its own entrance waits for that
 * (`useInFocus`).
 */
export function RevealCopy({
  text,
  anchors = {},
}: {
  text: string
  anchors?: Record<string, ReactElement>
}) {
  return <WordReveal>{anchored(text, anchors)}</WordReveal>
}

/** A paragraph of `RevealCopy`, its `className` carrying its `--enter-index` slot. */
export function RevealParagraph({
  className,
  text,
  anchors,
}: {
  className: string
  text: string
  anchors: Record<string, ReactElement>
}) {
  return (
    <p className={className}>
      <RevealCopy text={text} anchors={anchors} />
    </p>
  )
}
