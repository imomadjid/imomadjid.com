import { LazyMotion, domAnimation, m } from 'motion/react'
import { useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Figure, Pill, guide, ink, useReducedMotionLive } from './kit'

const anatomy = [
  { name: 'Content', note: 'dot and two bars, 12 in' },
  { name: 'Rim', note: '1 px hairline, outside' },
  { name: 'Fill', note: '144 × 40, radius 20' },
  { name: 'Shadow', note: '0 4 16, 12% black' },
] as const

/** One layer of the placeholder pill, drawn alone. */
function Layer({ name }: { name: (typeof anatomy)[number]['name'] }) {
  const pill = 'absolute inset-0 rounded-full'
  if (name === 'Shadow')
    return (
      <span
        className={cn(
          pill,
          'shadow-[0_4px_16px_rgb(0_0_0/0.12)] dark:shadow-[0_4px_16px_rgb(0_0_0/0.5)]',
        )}
      />
    )
  if (name === 'Fill') return <span className={cn(pill, 'bg-white/90 dark:bg-neutral-700/90')} />
  if (name === 'Rim')
    return <span className={cn(pill, 'ring-1 ring-black/12 dark:ring-white/20')} />
  return (
    <span className="absolute inset-0 flex items-center gap-2 px-3">
      <span className={cn('size-4 rounded-full', ink)} />
      <span className="h-2 w-14 rounded-full bg-neutral-400 dark:bg-neutral-500" />
      <span className="h-2 w-8 rounded-full bg-neutral-300 dark:bg-neutral-600" />
    </span>
  )
}

/**
 * A placeholder pill pulled apart into its layers, each labelled, with its measurements, then put
 * back. It starts apart, so the still is the diagram. After Raphael Salaja's command menu and
 * notifications.
 */
export function ExplodedAnatomy() {
  const reduced = useReducedMotionLive()
  const [apart, setApart] = useState(true)
  const gap = 64
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A pill's layers pulled apart and labelled"
        stage={
          <div className="relative h-80">
            <div className="absolute top-1/2 left-[max(1rem,calc(50%-9.5rem))] h-10 w-32 -translate-y-1/2 sm:w-36">
              {anatomy.map((layer, index) => {
                const offset = (index - (anatomy.length - 1) / 2) * gap
                return (
                  <m.div
                    key={layer.name}
                    className="absolute inset-0"
                    initial={false}
                    animate={{ y: apart ? offset : 0 }}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { ...toMotion(swiftui.smooth), delay: (apart ? index : 3 - index) * 0.03 }
                    }
                  >
                    <Layer name={layer.name} />
                    <span
                      className={cn(
                        'absolute top-1/2 left-full ml-3 flex -translate-y-1/2 items-center gap-2 text-xs leading-snug whitespace-nowrap transition-opacity duration-300 motion-reduce:duration-150',
                        apart ? 'opacity-100' : 'opacity-0',
                      )}
                    >
                      <span className={cn('h-px w-4 bg-current', guide)} />
                      <span className="flex flex-col sm:block">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {layer.name}
                        </span>{' '}
                        <span className={cn('text-neutral-500', figuresClass)}>{layer.note}</span>
                      </span>
                    </span>
                    {layer.name === 'Fill' && (
                      <span
                        className={cn(
                          'pointer-events-none absolute inset-x-0 -top-3 flex items-center transition-opacity duration-300',
                          guide,
                          apart ? 'opacity-100' : 'opacity-0',
                        )}
                      >
                        <span className="h-2 w-px bg-current" />
                        <span className="h-px flex-1 bg-current" />
                        <span className="h-2 w-px bg-current" />
                      </span>
                    )}
                  </m.div>
                )
              })}
            </div>
          </div>
        }
        controls={
          <Pill onClick={() => setApart(!apart)}>{apart ? 'Put together' : 'Take apart'}</Pill>
        }
      />
    </LazyMotion>
  )
}
