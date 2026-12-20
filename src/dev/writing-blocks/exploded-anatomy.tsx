import { LazyMotion, domAnimation, m } from 'motion/react'
import { useState } from 'react'

import { Figure, Pill, guide, ink, useReducedMotionLive } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

/** The pill's layers, top to bottom as they stack, each with its one measurement from the code. */
const anatomy = [
  { name: 'Content', note: 'a dot, two bars, 12 px in' },
  { name: 'Rim', note: '1 px hairline, outside' },
  { name: 'Fill', note: '40 high, radius 20' },
  { name: 'Shadow', note: 'y 4, blur 16, black' },
] as const

type LayerName = (typeof anatomy)[number]['name']

/** Where each layer's centre sits apart, from the stack's middle: 12 px between pills, and more
 *  under the Fill for its width. And how far the stack moves left to make room for the labels,
 *  so the whole diagram is centred apart and the pill is centred together. */
const offsets = { Content: -89, Rim: -37, Fill: 15, Shadow: 89 } satisfies Record<LayerName, number>
const shift = 72

/** One layer of the placeholder pill, drawn alone. Content has no edge of its own, so a dashed
 *  outline shows its frame while the layers are apart. */
function Layer({ name, apart }: { name: LayerName; apart: boolean }) {
  const pill = 'absolute inset-0 rounded-full'
  if (name === 'Shadow')
    return (
      <>
        <span
          className={cn(
            pill,
            'shadow-[0_4px_16px_rgb(0_0_0/0.12)] dark:shadow-[0_4px_16px_rgb(0_0_0/0.5)]',
          )}
        />
        {/* Apart, a black shadow can't be seen on the dark stage, so it's drawn as a light halo
            of the same offset and blur, under a dashed outline of the pill that casts it. */}
        <span
          aria-hidden="true"
          className={cn(
            'transition-opacity duration-300 motion-reduce:duration-150',
            apart ? 'opacity-100' : 'opacity-0',
          )}
        >
          <span className={cn(pill, 'hidden translate-y-1 bg-white/10 blur-[8px] dark:block')} />
          <span className={cn(pill, 'border border-dashed border-black/20 dark:border-white/25')} />
        </span>
      </>
    )
  if (name === 'Fill') return <span className={cn(pill, 'bg-white dark:bg-neutral-600')} />
  if (name === 'Rim')
    return <span className={cn(pill, 'ring-1 ring-black/12 dark:ring-white/20')} />
  return (
    <>
      <span
        className={cn(
          pill,
          'border border-dashed border-black/20 transition-opacity duration-300 motion-reduce:duration-150 dark:border-white/25',
          apart ? 'opacity-100' : 'opacity-0',
        )}
      />
      <span className="absolute inset-0 flex items-center gap-2 px-3">
        <span className={cn('size-4 rounded-full', ink)} />
        <span className="h-2 w-14 rounded-full bg-neutral-400" />
        <span className="h-2 w-8 rounded-full bg-neutral-300 dark:bg-neutral-500" />
      </span>
    </>
  )
}

/** The Fill's width, drawn as a dimension line just under it. */
function Width() {
  return (
    <span
      className={cn(
        'absolute inset-x-0 top-full mt-1 flex h-3 items-center text-[0.6875rem] leading-none font-medium',
        guide,
        figuresClass,
      )}
    >
      <span className="h-2 w-px bg-current" />
      <span className="h-px flex-1 bg-current" />
      <span className="px-1.5">144</span>
      <span className="h-px flex-1 bg-current" />
      <span className="h-2 w-px bg-current" />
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
  const move = reduced ? { duration: 0 } : toMotion(swiftui.smooth)
  // Drawn bottom to top, so the content lies over the fill when the pill is put together.
  const drawn = anatomy.map((layer, index) => ({ ...layer, index })).reverse()
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A pill's layers pulled apart and labelled"
        stage={
          <div className="relative h-68">
            <m.div
              className="absolute top-1/2 left-1/2 -mt-5 -ml-18 h-10 w-36"
              initial={false}
              animate={{ x: apart ? -shift : 0 }}
              transition={move}
            >
              {drawn.map(({ name, note, index }) => {
                const offset = offsets[name]
                // Labels come in once their layers have spread, and go at once when put together.
                const labelDelay = apart && !reduced ? 160 + index * 40 : 0
                return (
                  <m.div
                    key={name}
                    className="absolute inset-0"
                    initial={false}
                    animate={{ y: apart ? offset : 0 }}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { ...move, delay: (apart ? index : anatomy.length - 1 - index) * 0.03 }
                    }
                  >
                    <Layer name={name} apart={apart} />
                    <span
                      aria-hidden={!apart}
                      className={cn(
                        'absolute top-1/2 left-full flex -translate-y-1/2 items-center whitespace-nowrap transition-opacity ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:duration-150',
                        apart ? 'opacity-100 duration-300' : 'opacity-0 duration-150',
                      )}
                      style={{ transitionDelay: `${labelDelay}ms` }}
                    >
                      {/* A leader from the layer's edge: a dot on the edge, then a hairline. On a phone the
                          leader and the note are a little shorter, so the widest note fits. */}
                      <span className="-ml-0.75 size-1.5 rounded-full bg-neutral-400 dark:bg-neutral-500" />
                      <span className="h-px w-2 bg-neutral-300 sm:w-3 dark:bg-neutral-600" />
                      <span className="ml-1.5 flex flex-col leading-4 sm:ml-2">
                        <span className="text-[0.8125rem] font-medium text-neutral-900 dark:text-neutral-100">
                          {name}
                        </span>
                        <span
                          className={cn(
                            'text-[0.6875rem] text-neutral-500 sm:text-xs dark:text-neutral-400',
                            figuresClass,
                          )}
                        >
                          {note}
                        </span>
                      </span>
                    </span>
                    {name === 'Fill' && (
                      <span
                        className={cn(
                          'pointer-events-none transition-opacity ease-[cubic-bezier(0.23,1,0.32,1)]',
                          apart ? 'opacity-100 duration-300' : 'opacity-0 duration-150',
                        )}
                        style={{ transitionDelay: `${labelDelay}ms` }}
                      >
                        <Width />
                      </span>
                    )}
                  </m.div>
                )
              })}
              {/* Together, what the diagram took apart, in one line under the pill. */}
              <span
                aria-hidden={apart}
                className={cn(
                  'absolute inset-x-0 top-full mt-3 text-center text-[0.6875rem] leading-4 font-medium text-neutral-500 transition-[opacity,translate] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:translate-y-0 motion-reduce:duration-150 dark:text-neutral-400',
                  figuresClass,
                  apart
                    ? 'translate-y-1 opacity-0 duration-150'
                    : 'translate-y-0 opacity-100 duration-300',
                )}
                // It rises in once the layers have landed, so it never shows through one closing.
                style={{ transitionDelay: apart || reduced ? '0ms' : '440ms' }}
              >
                4 layers, 144 × 40
              </span>
            </m.div>
          </div>
        }
        controls={
          <Pill onClick={() => setApart(!apart)}>
            {/* Both labels share one cell, so the pill keeps the wider one's width. */}
            <span className="grid">
              <span className={cn('col-start-1 row-start-1', !apart && 'invisible')}>
                Put together
              </span>
              <span className={cn('col-start-1 row-start-1', apart && 'invisible')}>
                Take apart
              </span>
            </span>
          </Pill>
        }
      />
    </LazyMotion>
  )
}
