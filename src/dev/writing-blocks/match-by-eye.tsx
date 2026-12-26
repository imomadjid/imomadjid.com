import { useState } from 'react'

import { dashed, Figure, guide, Pill, Scrub } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { cn } from '#/lib/utils'

const disc = 72
/** The triangle's width, its flat side to its point. It's equilateral, so the circle through its
 *  corners is centred on its centre of mass. */
const across = 60
const halfTall = across / Math.sqrt(3)
const cornerCircle = (across * 2) / 3
/** The centre of mass is a third of the way across from the flat side, not half: moved right by
 *  the difference, a sixth, it sits in the middle of the disc. */
const answer = across / 6

// The slider's ends, uneven about the answer so its middle doesn't give it away.
const lowest = -10
const highest = 24

/** The triangle with the middle of its box `nudge` px right of the disc's centre. */
const triangle = (nudge: number) =>
  `M${nudge - across / 2} ${-halfTall}L${nudge + across / 2} 0L${nudge - across / 2} ${halfTall}Z`

/**
 * Something slightly off that the reader sets right by eye, then checks: a play triangle centred
 * by its box, which looks too far left, nudged until it looks centred, and the answer drawn over
 * theirs. After the inline code you size by eye in Cuvii's typography chapter.
 */
export function MatchByEye() {
  const [nudge, setNudge] = useState(0)
  const [shown, setShown] = useState(false)

  return (
    <Figure
      label="A play triangle to centre in its circle by eye, with the answer to check against"
      stage={
        <div className="flex flex-col items-center px-6 pt-8 pb-5">
          <svg
            aria-hidden="true"
            viewBox={`${-disc} ${-disc} ${disc * 2} ${disc * 2}`}
            className="size-36"
          >
            <circle r={disc} className="fill-neutral-900 dark:fill-neutral-100" />
            <path d={triangle(nudge)} className="fill-white dark:fill-neutral-900" />
            {shown && (
              <g fill="none" stroke="currentColor" className={guide}>
                <circle r={cornerCircle} {...dashed} />
                <path d={triangle(answer)} strokeWidth={1.5} strokeLinejoin="round" />
                <circle r={2.5} fill="currentColor" stroke="none" />
              </g>
            )}
          </svg>
          {/* Its line is kept while it's empty, so showing the answer moves nothing. */}
          <p
            aria-live="polite"
            className="mt-5 min-h-5 text-[0.8125rem] leading-5 text-neutral-500 dark:text-neutral-400"
          >
            {shown && (
              <>
                Yours <Px>{nudge}</Px>, by its centre of mass <Px>{answer}</Px>
              </>
            )}
          </p>
        </div>
      }
      controls={
        <>
          <Scrub
            label="Nudge the triangle"
            value={nudge - lowest}
            max={highest - lowest}
            step={1}
            keyStep={1}
            onChange={(value) => setNudge(value + lowest)}
            format={(value) => `${value + lowest} pixels right`}
            className="max-w-64"
          />
          <Pill pressed={shown} onClick={() => setShown(!shown)}>
            Answer
          </Pill>
        </>
      }
    />
  )
}

function Px({ children }: { children: number }) {
  return (
    <span className={cn('font-semibold text-neutral-900 dark:text-neutral-100', figuresClass)}>
      {children} px
    </span>
  )
}
