import { useState } from 'react'

import { dashed, Figure, ink, Pill } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { PxRange, useSidewaysDrag } from './drag'

const side = 176
const startRadius = 40
/** Half the side: past it there's nothing left to round, and the square is a circle. */
const maxRadius = side / 2

/** The guides' blue on the subject's ink rather than on the stage: a step lighter on the dark
 *  ink of light mode, darker on the light ink of dark mode. */
const guideOnInk = tw('text-blue-400 dark:text-blue-600')

/**
 * The thing itself as the control: a square whose corner you round by dragging the centre of the
 * circle that rounds it, as a design tool's corner handle works, its value read out under it.
 * After the kerning demo in Cuvii's typography chapter, where you drag the gap between two letters.
 */
export function DragTheThing() {
  const [radius, setRadius] = useState(startRadius)
  const bounds = { value: radius, min: 0, max: maxRadius, onChange: setRadius }
  const { held, handlers } = useSidewaysDrag(bounds)
  // Where the circle meets the corner's diagonal, which the radius is drawn to.
  const onArc = radius * (1 - Math.SQRT1_2)

  return (
    <Figure
      label="A square whose corners you round by dragging the centre of the circle inside one"
      stage={
        <div className="flex flex-col items-center px-6 pt-8 pb-5">
          <div
            className={cn('relative', ink)}
            style={{ width: side, height: side, borderRadius: radius }}
          >
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${side} ${side}`}
              fill="none"
              stroke="currentColor"
              className={cn('pointer-events-none absolute inset-0 overflow-visible', guideOnInk)}
            >
              <circle cx={radius} cy={radius} r={radius} {...dashed} />
              <path d={`M${radius} ${radius}L${onArc} ${onArc}`} strokeWidth={1.5} />
            </svg>
            <PxRange label="Corner radius" {...bounds} />
            {/* A 44 px place to grab round a 14 px handle, on the circle's centre. */}
            <span
              aria-hidden="true"
              {...handlers}
              className="group/handle absolute top-0 left-0 grid size-11 -translate-1/2 cursor-ew-resize touch-pan-y place-items-center rounded-full peer-focus-visible:*:ring-2 peer-focus-visible:*:ring-focus-ring"
              style={{ left: radius, top: radius }}
            >
              <span
                className={cn(
                  guideOnInk,
                  'size-3.5 rounded-full border-[3px] border-current bg-white transition-[scale] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/handle:scale-115 motion-reduce:transition-none',
                  held && 'scale-125 group-hover/handle:scale-125',
                )}
              />
            </span>
          </div>
          <p className="mt-5 text-[0.8125rem] leading-5 text-neutral-500 dark:text-neutral-400">
            Radius{' '}
            <span
              className={cn('font-semibold text-neutral-900 dark:text-neutral-100', figuresClass)}
            >
              {radius} px
            </span>
          </p>
        </div>
      }
      controls={
        <Pill onClick={() => setRadius(startRadius)} disabled={radius === startRadius}>
          Reset
        </Pill>
      }
    />
  )
}
