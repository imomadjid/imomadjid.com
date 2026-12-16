import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { IconChevronDown } from '@tabler/icons-react'
import { play } from 'cuelume'
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { CopiedDuoIcon, CopyDuoIcon } from '#/components/code-block-icons'
import { RollingValue } from '#/components/rolling-value'
import { IconButton } from '#/components/ui/icon-button'
import { cardFill } from '#/lib/doohickeys'
import { figuresClass } from '#/lib/figures'
import { iconShown, iconSwap } from '#/lib/icon-swap'
import { type HighlightedSnippet, snippetText } from '#/lib/pseudo-glass'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

type TokenStyle = CSSProperties & { '--code-light': string; '--code-dark': string }

/** How much code shows while the block is collapsed: twelve 20 px lines. */
const collapsedHeight = 240

/** The collapsed block, as it first renders (on the server too), fully faded at its foot. */
const collapsedStyle: CSSProperties & { '--fade': number } = {
  height: collapsedHeight,
  '--fade': 0,
}

/** The toggle's two labels. Both name the same press, so only the last word rolls over. */
const labels = ['Show more', 'Show less'] as const

/** The label rolls over glyph by glyph on Scritto (as the Gallery's readout does), up as the block
 *  opens and down as it closes, over `.smooth`'s response, landing with Scritto's own overshoot. */
const roll = { duration: 500 }

/** Expanding and collapsing land the code in place, so on SwiftUI's `.smooth`, no bounce. */
const reveal = toMotion(swiftui.smooth)

/**
 * A block of code highlighted ahead of time (tools/pseudo-glass/highlight.ts writes the colours
 * with Shiki), so the page ships colours rather than a highlighter: each token carries its light
 * and dark theme's colour, and the theme picks one. It sits in the doohickey cards' faint fill,
 * scrolls sideways where a line outruns it, and copies its text with a button in its corner.
 *
 * Its controls sit 6 px in from its edges, and its corners are concentric with theirs: the copy
 * button is 32 px round (a 16 px radius), so the block's corners are 16 + 6 = 22 px.
 *
 * It starts collapsed to its first lines, fading out towards the foot, where a button opens it
 * to its full height and closes it again (both on `.smooth`; with reduced motion, it jumps), its
 * label rolling over between Show more and Show less.
 */
export function CodeBlock({ label, snippet }: { label: string; snippet: HighlightedSnippet }) {
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)
  const reduceMotion = useReducedMotion()
  const codeId = useId()
  const codeRef = useRef<HTMLDivElement>(null)
  // How open the block is, 0 to 1: one spring drives its height and its fade, so a press
  // mid-way turns round with the spring's speed instead of starting over.
  const openness = useMotionValue(0)

  // The height runs from the collapsed height to the code's own, read as the move goes so a
  // resize mid-way still lands right; fully open, it lets go to `auto`, so the block follows
  // its width.
  useMotionValueEvent(openness, 'change', (value) => {
    const code = codeRef.current
    if (!code) return
    const full = code.scrollHeight
    code.style.height =
      value >= 1 ? 'auto' : `${collapsedHeight + (full - collapsedHeight) * value}px`
    code.style.setProperty('--fade', String(Math.min(Math.max(value, 0), 1)))
  })

  function toggle() {
    const next = !open
    setOpen(next)
    if (reduceMotion) openness.jump(next ? 1 : 0)
    else void animate(openness, next ? 1 : 0, reveal)
  }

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
    <figure className={cn('relative rounded-[22px]', cardFill)}>
      <figcaption className="flex h-11 items-center justify-between py-1.5 pr-1.5 pl-4">
        <span
          className={cn(
            'text-xs font-semibold text-neutral-500 uppercase transition-colors duration-300 motion-reduce:transition-none',
            figuresClass,
          )}
        >
          CSS
        </span>
        <span className="sr-only">{label}</span>
        <IconButton
          aria-label={copied ? 'Copied' : 'Copy the CSS'}
          className="size-8"
          onClick={() => void copy()}
        >
          {/* Copy and Copied swap in place as the theme toggle's icons do (#/lib/icon-swap). */}
          <span aria-hidden="true" className="relative grid size-[18px] place-items-center">
            <span className={cn(iconSwap, !copied && iconShown)}>
              <CopyDuoIcon />
            </span>
            <span className={cn(iconSwap, copied && iconShown)}>
              <CopiedDuoIcon />
            </span>
          </span>
        </IconButton>
      </figcaption>
      {/* The fade is a mask, not a gradient over the code, since the fill under it is
          translucent over the lit wall: only the code fades, and the card shows through. Its
          alpha at the foot (`--fade`) rises to opaque as the block opens. */}
      <div
        ref={codeRef}
        id={codeId}
        style={collapsedStyle}
        className="overflow-hidden [mask-image:linear-gradient(to_bottom,#000_calc(100%-7rem),rgb(0_0_0/var(--fade)))]"
      >
        <pre
          style={own}
          className="overflow-x-auto px-4 pb-1 font-mono text-[0.8125rem] leading-5 text-(--code-light) dark:text-(--code-dark) [&_span]:text-(--code-light) dark:[&_span]:text-(--code-dark)"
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
      </div>
      <div className="flex justify-center p-1.5">
        <ButtonPrimitive
          aria-expanded={open}
          aria-controls={codeId}
          data-cuelume-open={open ? undefined : ''}
          data-cuelume-close={open ? '' : undefined}
          data-cuelume-emphasis="subtle"
          onClick={toggle}
          className="group relative isolate inline-flex h-8 cursor-pointer items-center gap-1 rounded-full pr-2.5 pl-3.5 text-xs font-semibold text-neutral-600 transition-colors duration-80 outline-none hover:text-neutral-950 focus-visible:ring-1 focus-visible:ring-focus-ring dark:text-neutral-400 dark:hover:text-neutral-50"
        >
          <span
            aria-hidden="true"
            className="absolute inset-px -z-10 rounded-[inherit] transition-colors duration-180 group-hover:bg-hover group-active:bg-active"
          />
          <RollingValue
            value={open ? 'Show less' : 'Show more'}
            values={labels}
            rolling={{ trend: open ? 1 : -1, transition: roll, bounce: true }}
            className="justify-items-center"
          />
          <IconChevronDown
            aria-hidden="true"
            size={14}
            stroke={2}
            className={cn(
              'transition-transform duration-300 ease-out motion-reduce:transition-none',
              open && 'rotate-180',
            )}
          />
        </ButtonPrimitive>
      </div>
    </figure>
  )
}
