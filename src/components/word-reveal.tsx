import { isValidElement } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'

type WordStyle = CSSProperties & { '--enter-char': number }
type Run = string | ReactElement

/**
 * Lets a paragraph's words come into focus in reading order, as Fey's homepage does: each word
 * (or inline element, such as a LinkButton, kept whole) is an `animate-enter-word` span delayed
 * by how many characters precede it, from the paragraph's own `--enter-index` slot. Plain inline
 * spans, so line breaking is unchanged; screen readers read the text as one run.
 */
export function WordReveal({ children }: { children: Run | Run[] }) {
  let offset = 0
  const word = (content: ReactNode, length: number, text = '') => {
    const style: WordStyle = { '--enter-char': offset }
    // Where it starts in the paragraph, and what it says, names it.
    const key = `${offset}:${text}`
    offset += length
    return (
      <span key={key} className="animate-enter-word" style={style}>
        {content}
      </span>
    )
  }

  // An element is kept whole and counts about a word's length; whitespace stays bare text.
  return [children].flat().flatMap((child) => {
    if (isValidElement(child)) return [word(child, 8)]
    return child
      .split(/(\s+)/)
      .filter((part) => part !== '')
      .map((part) => {
        if (part.trim() !== '') return word(part, part.length, part)
        offset += 1
        return part
      })
  })
}
