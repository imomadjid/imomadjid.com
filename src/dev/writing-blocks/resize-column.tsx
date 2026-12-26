import { useEffect, useRef, useState } from 'react'

import { Figure, guide, ink, Pill } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { cn } from '#/lib/utils'

import { PxRange, useSidewaysDrag } from './drag'
import { useWidth } from './use-width'

/** Where the column starts: narrow enough for a phone, and a width the three break differently at. */
const startWidth = 240
const minWidth = 160

const sample = 'The quick brown fox jumps over the lazy dog and then naps'.split(' ')

const versions = [
  { name: 'wrap', className: 'text-wrap' },
  { name: 'balance', className: 'text-balance' },
  { name: 'pretty', className: 'text-pretty' },
] as const

/**
 * One text set several ways in one column, whose edge you drag: every version wraps again as it
 * moves, the words on each one's last line in the guides' blue, so what differs is marked. The
 * browser breaks the lines, not a drawing of them. After the typography chapter of Cuvii's notes.
 */
export function ResizeColumn() {
  const room = useRef<HTMLDivElement>(null)
  const available = Math.floor(useWidth(room))
  const [picked, setPicked] = useState(startWidth)
  const max = Math.max(minWidth, available || startWidth)
  const width = Math.min(picked, max)
  const { held, handlers } = useSidewaysDrag({
    value: width,
    min: minWidth,
    max,
    onChange: setPicked,
  })

  return (
    <Figure
      label="One sentence wrapped three ways in a column whose width you drag"
      stage={
        <div className="p-6 sm:px-8">
          <div ref={room}>
            <div className="relative" style={{ width }}>
              {/* The column's width, as a dimension line over it. */}
              <div
                aria-hidden="true"
                className={cn('flex items-center gap-2 text-[0.6875rem] leading-4', guide)}
              >
                <span className="h-2 w-px bg-current" />
                <span className="-ml-2 h-px flex-1 bg-current" />
                <span className={cn('font-medium', figuresClass)}>{width} px</span>
                <span className="-mr-2 h-px flex-1 bg-current" />
                <span className="h-2 w-px bg-current" />
              </div>
              <div className="mt-4 grid gap-5">
                {versions.map((version) => (
                  <Version key={version.name} {...version} />
                ))}
              </div>
              <PxRange
                label="Column width"
                value={width}
                min={minWidth}
                max={max}
                onChange={setPicked}
              />
              {/* The edge: a 40 px wide place to grab, its line on the column's own edge. */}
              <span
                aria-hidden="true"
                {...handlers}
                className="group/edge absolute top-4 -right-5 bottom-0 w-10 cursor-ew-resize touch-pan-y peer-focus-visible:[&>:last-child]:ring-2 peer-focus-visible:[&>:last-child]:ring-focus-ring"
              >
                <span
                  className={cn(
                    'absolute inset-y-0 left-1/2 border-l border-dashed border-current',
                    guide,
                  )}
                />
                <span
                  className={cn(
                    'absolute top-1/2 left-1/2 h-9 w-1.5 -translate-1/2 rounded-full shadow-[0_0_0_2px_var(--surface-1)] transition-[scale] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/edge:scale-115 motion-reduce:transition-none',
                    ink,
                    held && 'scale-125 group-hover/edge:scale-125',
                  )}
                />
              </span>
            </div>
          </div>
        </div>
      }
      controls={
        <Pill onClick={() => setPicked(startWidth)} disabled={picked === startWidth}>
          Reset
        </Pill>
      }
    />
  )
}

/** The sample set one way, each word its own span so the last line's can be marked. They're
 *  marked in a ResizeObserver, after layout and before paint, so the blue never trails the text. */
function Version({ name, className }: (typeof versions)[number]) {
  const text = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const element = text.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      const words = Array.from(element.children).filter((word) => word instanceof HTMLElement)
      const tops = words.map((word) => word.offsetTop)
      const last = Math.max(...tops)
      for (const [index, word] of words.entries()) {
        word.toggleAttribute('data-last', tops[index] === last)
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <div>
      <p className="text-[0.6875rem] leading-4 font-medium text-neutral-500 dark:text-neutral-400">
        {name}
      </p>
      <p
        ref={text}
        className={cn(
          'mt-1 text-lg leading-6 font-medium text-neutral-900 dark:text-neutral-100',
          className,
        )}
      >
        {sample.map((word, index) => (
          <span key={word} className="data-last:text-blue-600 dark:data-last:text-blue-400">
            {word}
            {index < sample.length - 1 && ' '}
          </span>
        ))}
      </p>
    </div>
  )
}
