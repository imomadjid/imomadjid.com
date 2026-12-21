import { LazyMotion, domAnimation, m } from 'motion/react'
import type { CSSProperties } from 'react'
import { useState } from 'react'

import { Figure, Pill, useReducedMotionLive } from '#/doohickeys/figures/kit'
import { figuresClass } from '#/lib/figures'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

// The Pseudo Glass essay's exploded view: one pseudo glass button on the plain wall it's made for,
// pulled apart into the layers the CSS draws, each drawn alone from the site's own glass tokens
// (styles.css), so it can't drift from the glass it takes apart. On a flat wall the frost has
// nothing to blur, so apart it shows as a dashed outline, as the label does.

/** The button's layers, top to bottom as they stack, each with what it is in the CSS. The frost's
 *  note has a dark version: in dark, the knee pulls the backdrop's brights down under the frost. */
const layers = [
  { name: 'Label', note: 'the button’s own content' },
  { name: 'Edge', note: 'hairline, rim light, shadow' },
  { name: 'Fill', note: 'white, brighter at the rim' },
  { name: 'Frost', note: 'blur 12, saturate 2', dark: 'knee, blur 12, saturate 2' },
] as const

type LayerName = (typeof layers)[number]['name']

/** The button, in px. */
const [width, height] = [136, 44]
/** Where each layer's middle sits apart, from the stack's middle. */
const offsets = { Label: -87, Edge: -29, Fill: 29, Frost: 87 } satisfies Record<LayerName, number>
/** How far the stack moves left apart, so the stack and its labels are centred together. */
const shift = 72
/** The leader from a layer's edge to its name. */
const leader = 12

const pill = 'absolute inset-0 rounded-full'

/** One layer of the button, drawn alone with the token the CSS draws it with. */
function Layer({ name, apart }: { name: LayerName; apart: boolean }) {
  // The frost and the label have no edge of their own on a flat wall: apart, a dashed outline
  // shows where each is.
  const outline = (
    <span
      className={cn(
        pill,
        'border border-dashed border-black/20 transition-opacity duration-300 motion-reduce:duration-150 dark:border-white/25',
        apart ? 'opacity-100' : 'opacity-0',
      )}
    />
  )
  if (name === 'Frost')
    return (
      <>
        {outline}
        {/* glass-surface's ::before: in dark, the backdrop's brights pulled down past a knee. */}
        <span
          className={pill}
          style={{
            backdropFilter: 'var(--glass-knee, none)',
            WebkitBackdropFilter: 'var(--glass-knee, none)',
            opacity: 'var(--glass-knee-share, 0)',
          }}
        />
        {/* Its ::after's backdrop, the frost. */}
        <span
          className={pill}
          style={{
            backdropFilter: 'var(--glass-frost, none)',
            WebkitBackdropFilter: 'var(--glass-frost, none)',
          }}
        />
      </>
    )
  if (name === 'Fill')
    return <span className={pill} style={{ backgroundImage: 'var(--glass-fill)' }} />
  if (name === 'Edge') return <span className={pill} style={{ boxShadow: 'var(--glass-shadow)' }} />
  return (
    <>
      {outline}
      <span className="absolute inset-0 flex items-center justify-center text-[0.9375rem] font-medium text-neutral-900 dark:text-white">
        Done
      </span>
    </>
  )
}

/** A layer's name and note, on a leader from its right edge. */
function Callout({
  name,
  note,
  dark,
  shown,
  delay,
}: {
  name: string
  note: string
  dark?: string
  shown: boolean
  delay: number
}) {
  return (
    <span
      aria-hidden={!shown}
      className={cn(
        'absolute top-1/2 flex -translate-y-1/2 items-center whitespace-nowrap transition-opacity ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:duration-150',
        shown ? 'opacity-100 duration-300' : 'opacity-0 duration-150',
      )}
      style={{ left: '100%', transitionDelay: `${delay}ms` }}
    >
      <span className="-ml-0.75 size-1.5 rounded-full bg-neutral-400 dark:bg-neutral-500" />
      <span className="h-px bg-neutral-300 dark:bg-neutral-600" style={{ width: leader }} />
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
          {dark === undefined ? (
            note
          ) : (
            <>
              <span className="dark:hidden">{note}</span>
              <span className="hidden dark:inline">{dark}</span>
            </>
          )}
        </span>
      </span>
    </span>
  )
}

/**
 * A pseudo glass button on a plain wall, pulled apart into its layers, each labelled with what it
 * is in the CSS, then put back together. It starts apart, so the still is the diagram.
 */
export function GlassLayersFigure() {
  const reduced = useReducedMotionLive()
  const [apart, setApart] = useState(true)
  const move = reduced ? { duration: 0 } : toMotion(swiftui.smooth)
  // Drawn bottom to top, so the label lies over the glass when the button is put together.
  const drawn = layers.map((layer, index) => ({ ...layer, index })).reverse()
  const box: CSSProperties = { width, height, marginLeft: -width / 2, marginTop: -height / 2 }
  return (
    <LazyMotion features={domAnimation}>
      <Figure
        label="A pseudo glass button, its layers pulled apart and labelled: the label, the edge, the fill and the frost"
        stage={
          <div className="relative h-72">
            <m.div
              className="absolute top-1/2 left-1/2"
              style={box}
              initial={false}
              animate={{ x: apart ? -shift : 0 }}
              transition={move}
            >
              {drawn.map(({ index, ...layer }) => {
                const labelDelay = apart && !reduced ? 160 + index * 40 : 0
                return (
                  <m.div
                    key={layer.name}
                    className="absolute inset-0"
                    initial={false}
                    animate={{ y: apart ? offsets[layer.name] : 0 }}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { ...move, delay: (apart ? index : layers.length - 1 - index) * 0.03 }
                    }
                  >
                    <Layer name={layer.name} apart={apart} />
                    <Callout
                      name={layer.name}
                      note={layer.note}
                      dark={'dark' in layer ? layer.dark : undefined}
                      shown={apart}
                      delay={labelDelay}
                    />
                  </m.div>
                )
              })}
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
