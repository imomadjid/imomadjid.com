import { isValidElement, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'

import { cn } from '#/lib/utils'

type Run = string | ReactElement
type LineStyle = CSSProperties & { '--enter-line': number }

/** `--enter-line-step` and the line's fade in src/styles.css (`animate-enter-line`). */
export const enterLineStep = 70
const lineFade = 600

/** A word's key: where it sits in the paragraph, and what it says. */
const wordKey = (word: Run, index: number) => `${index}:${isValidElement(word) ? 'element' : word}`

/** A paragraph's words in order, an inline element (a link) kept whole as one. */
function wordsOf(runs: readonly Run[]): Run[] {
  return runs.flatMap((run): Run[] =>
    isValidElement(run) ? [run] : run.split(/\s+/).filter((word) => word !== ''),
  )
}

/**
 * Brings a paragraph in a line at a time, in reading order, each line fading up (opacity only, so
 * the browser animates it off the main thread) a beat after the one before. Per word, as the About
 * section's intro does (WordReveal), a long paragraph animated about a hundred spans at once,
 * each its own layer, which roughly doubled the page's rendering work while it ran.
 *
 * Lines are where the browser breaks them, so it lays the words out once, hidden, and measures
 * where each line starts (one layout, before the first paint); then it sets each line as a block
 * of its own, which breaks exactly there, and fades them in. Once the last has landed it hands the
 * paragraph back as plain text, so it rewraps if the column's width changes. It sets how many lines
 * it found as `--lead-lines` on the closest `[data-enter-blocks]` around it, so what comes in after
 * it can wait out its last line in CSS (found from the DOM: a ref the parent passed isn't attached
 * yet when this measures, as a child's layout effect runs first). `start` is when the first line starts, in ms, matching the paragraph's `--enter-index`
 * slot.
 */
export function LineReveal({ children, start }: { children: readonly Run[]; start: number }) {
  const words = useMemo(() => wordsOf(children), [children])
  const measure = useRef<HTMLSpanElement>(null)
  const [lines, setLines] = useState<number[][] | null>(null)
  const [done, setDone] = useState(false)

  useLayoutEffect(() => {
    const root = measure.current
    if (!root || lines) return
    const grouped: number[][] = []
    let top = Number.NaN
    for (const [index, word] of [...root.querySelectorAll<HTMLElement>('[data-word]')].entries()) {
      // A new line starts where a word sits lower than the one before it.
      if (!(Math.abs(word.offsetTop - top) < 2)) grouped.push([])
      top = word.offsetTop
      grouped.at(-1)?.push(index)
    }
    setLines(grouped)
    root
      .closest<HTMLElement>('[data-enter-blocks]')
      ?.style.setProperty('--lead-lines', String(grouped.length))
  }, [lines])

  useLayoutEffect(() => {
    if (!lines) return
    const timer = setTimeout(
      () => setDone(true),
      start + (lines.length - 1) * enterLineStep + lineFade + 100,
    )
    return () => clearTimeout(timer)
  }, [lines, start])

  if (done) return <>{children}</>
  if (!lines)
    return (
      <span ref={measure} className="invisible">
        {words.map((word, index) => (
          <span key={wordKey(word, index)} data-word>
            {word}{' '}
          </span>
        ))}
      </span>
    )
  return lines.map((line, row) => {
    const style: LineStyle = { '--enter-line': row }
    return (
      // A line is named by where its first word sits in the paragraph.
      <span key={line[0]} className={cn('block animate-enter-line')} style={style}>
        {line.map((index) => (
          <span key={wordKey(words[index], index)}>{words[index]} </span>
        ))}
      </span>
    )
  })
}
