import { useMemo, useRef, useState } from 'react'

import { Slider } from '#/components/ui/slider'
import { figuresClass } from '#/lib/figures'
import { spring } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, guide, ink, useFigureClock, useReducedMotionLive } from './kit'
import { at, overshootOf, settleOf, percent, seconds } from './spring-math'

/**
 * One slider for one quantity, a spring's bounce, with what it works out to read out live (its
 * damping ratio, overshoot and when it settles) and a box that moves on it as it changes. After
 * Josh Comeau's spring sandbox and Bartosz Ciechanowski's sliders.
 */
export function OneSlider() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotionLive()
  const [bounce, setBounce] = useState(0.3)
  const config = spring(0.5, bounce)
  const clock = useFigureClock(ref, { duration: 1.6 })
  const readout = useMemo(() => {
    const c = spring(0.5, bounce)
    return { overshoot: overshootOf(c).overshoot, settle: settleOf(c) }
  }, [bounce])
  const p = at(config, clock.t).value
  return (
    <Figure
      label="A spring's bounce on a slider, with what it works out to"
      stageRef={ref}
      stage={
        <div className="relative h-44">
          <span className="absolute inset-x-8 top-20 h-px bg-neutral-300 dark:bg-neutral-700" />
          <span
            className={cn('absolute top-20 left-8 h-px w-px', guide)}
            style={{ left: 'calc(2rem + (100% - 4rem) * 0.8)' }}
          >
            <span className="absolute -top-6 h-12 w-px border-l border-dashed border-current" />
          </span>
          <span
            className={cn('absolute top-20 size-10 -translate-1/2 rounded-xl', ink)}
            style={{ left: `calc(2rem + (100% - 4rem) * ${0.1 + 0.7 * p})` }}
          />
          <p
            className={cn(
              'absolute inset-x-0 bottom-4 text-center text-xs text-neutral-500',
              figuresClass,
            )}
          >
            {`bounce ${bounce.toFixed(2)}  →  damping ratio ${(1 - bounce).toFixed(2)}  ·  overshoot ${percent(readout.overshoot)}  ·  settles in ${seconds(readout.settle)}`}
          </p>
        </div>
      }
      controls={
        <div className="w-full max-w-72">
          <Slider
            label="Bounce"
            value={bounce}
            min={0}
            max={0.6}
            step={0.01}
            formatValue={(value) => value.toFixed(2)}
            onChange={(value) => {
              setBounce(Array.isArray(value) ? value[0] : value)
              if (reduced) clock.seek(1.6)
              else clock.replay()
            }}
          />
        </div>
      }
    />
  )
}
