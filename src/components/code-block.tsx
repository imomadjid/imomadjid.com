import { IconCheck, IconCopy } from '@tabler/icons-react'
import { play } from 'cuelume'
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

import { IconButton } from '#/components/ui/icon-button'
import { cardFill } from '#/lib/doohickeys'
import { figuresClass } from '#/lib/figures'
import { type HighlightedSnippet, snippetText } from '#/lib/pseudo-glass'
import { cn } from '#/lib/utils'

type TokenStyle = CSSProperties & { '--code-light': string; '--code-dark': string }

/**
 * A block of code highlighted ahead of time (tools/pseudo-glass/highlight.ts writes the colours
 * with Shiki), so the page ships colours rather than a highlighter: each token carries its light
 * and dark theme's colour, and the theme picks one. It sits in the doohickey cards' faint fill,
 * scrolls sideways where a line outruns it, and copies its text with a button in its corner.
 */
export function CodeBlock({ label, snippet }: { label: string; snippet: HighlightedSnippet }) {
  const [copied, setCopied] = useState(false)

  // The check stands for a moment, then the copy icon comes back.
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${snippetText(snippet)}\n`)
      play('success', { emphasis: 'subtle' })
      setCopied(true)
    } catch {
      // A browser that refuses the clipboard leaves the text to select by hand.
    }
  }

  const [ownLight, ownDark] = snippet.palette[0]
  const own: TokenStyle = { '--code-light': ownLight, '--code-dark': ownDark }

  return (
    <figure className={cn('relative rounded-2xl', cardFill)}>
      <figcaption className="flex h-11 items-center justify-between pr-1.5 pl-4">
        <span
          className={cn(
            'text-xs font-semibold text-neutral-500 uppercase transition-colors duration-300 motion-reduce:transition-none',
            figuresClass,
          )}
        >
          CSS
        </span>
        <span className="sr-only">{label}</span>
        <IconButton aria-label={copied ? 'Copied' : 'Copy the CSS'} onClick={() => void copy()}>
          {copied ? <IconCheck size={18} stroke={1.75} /> : <IconCopy size={18} stroke={1.75} />}
        </IconButton>
      </figcaption>
      <pre
        style={own}
        className="overflow-x-auto rounded-b-2xl px-4 pb-4 font-mono text-[0.8125rem] leading-5 text-(--code-light) dark:text-(--code-dark) [&_span]:text-(--code-light) dark:[&_span]:text-(--code-dark)"
      >
        <code>
          {snippet.lines.map((line, row) => (
            // The lines never reorder, so their place names them.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={row} className="block">
              {line.map(([text, color], at) => {
                if (color === 0) return text
                const [light, dark] = snippet.palette[color]
                const style: TokenStyle = { '--code-light': light, '--code-dark': dark }
                return (
                  // oxlint-disable-next-line react/no-array-index-key
                  <span key={at} style={style}>
                    {text}
                  </span>
                )
              })}
              {line.length === 0 && '\n'}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  )
}
