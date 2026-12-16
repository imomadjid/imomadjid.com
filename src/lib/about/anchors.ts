import type { ReactElement } from 'react'

/** A run of copy as WordReveal takes it: text it splits into words, or an element it keeps whole. */
export type CopyRun = string | ReactElement

/**
 * `text` with each of `anchors`' phrases replaced by its element, in the order they are listed,
 * each looked for after the one before it: listing “design” and then “design engineer.” finds the
 * first “design” and the last. The runs go to WordReveal, which splits the text between the
 * anchors into words and keeps each anchor whole, so the paragraph still comes in word by word.
 *
 * A phrase that isn't there throws, so copy and anchors that drift apart fail the prerender rather
 * than lose a treatment. Put punctuation that must stay on the anchor's line in its phrase
 * (`'situations.'`): WordReveal sets a comma after an element as a word of its own.
 */
export function anchored(text: string, anchors: Record<string, ReactElement>): CopyRun[] {
  const runs: CopyRun[] = []
  let rest = text
  for (const [phrase, element] of Object.entries(anchors)) {
    const at = rest.indexOf(phrase)
    if (at === -1) throw new Error(`About copy: “${phrase}” isn't in “${rest}”`)
    if (at > 0) runs.push(rest.slice(0, at))
    runs.push(element)
    rest = rest.slice(at + phrase.length)
  }
  if (rest) runs.push(rest)
  return runs
}
