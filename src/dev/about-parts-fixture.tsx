import { useState } from 'react'
import type { ComponentType } from 'react'

import { aboutBodyClass } from '#/components/about/shared/copy'
import { cn } from '#/lib/utils'

/**
 * One demo of an About treatment, as its package builds it for production. Each file in
 * `./about-parts/` (one per package, named by its key) exports `parts: AboutPart[]`.
 */
export type AboutPart = {
  /** Unique on the page, prefixed by the package's key: `jakarta-weather`. */
  id: string
  name: string
  /** What to try: hover the pill, press “wow”, switch the theme. */
  note?: string
  /**
   * The treatment in its paragraph, as the homepage sets it: `<p>`s with their `--enter-index`
   * slots and `RevealCopy`, inside the About column's styles, which the page supplies.
   */
  Demo: ComponentType
}

// The packages in the order their words come in the section.
const order = ['intro-marks', 'jakarta', 'type', 'work', 'academy', 'play']
const modules = import.meta.glob<{ parts: AboutPart[] }>('./about-parts/*.tsx', { eager: true })
const rank = (path: string) => order.indexOf(/([^/]+)\.tsx$/.exec(path)?.[1] ?? '')
const parts = Object.keys(modules)
  .sort((a, b) => rank(a) - rank(b))
  .flatMap((path) => modules[path]?.parts ?? [])

const chip =
  'rounded-full px-3 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-500/10 dark:text-neutral-400'

// Each demo is drawn on the wall in both themes side by side. `data-scene-tone` sets the tone the
// `dark:` variant, the glass tokens and `useSceneDark` read, whatever the page's own theme is; the
// dark side also takes `.dark` for the other dark tokens. The homepage column's measure.
const walls = [
  { tone: 'day', label: 'Light', className: 'bg-[#fafafa] text-neutral-900' },
  { tone: 'night', label: 'Dark', className: 'dark bg-[#171717] text-neutral-100' },
] as const

function PartCard({ part }: { part: AboutPart }) {
  // Remounting replays the entrance: the words come in again, then the treatment's own.
  const [take, setTake] = useState(0)
  const { Demo } = part
  return (
    <article id={part.id} className="scroll-mt-16 space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-neutral-500">{part.id}</p>
          <h2 className="mt-1 text-lg font-semibold">{part.name}</h2>
          {part.note && (
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{part.note}</p>
          )}
        </div>
        <button type="button" className={chip} onClick={() => setTake((n) => n + 1)}>
          Replay
        </button>
      </header>
      <div className="grid gap-4 xl:grid-cols-2">
        {walls.map((wall) => (
          <section
            key={wall.tone}
            aria-label={`${part.name}, ${wall.label.toLowerCase()}`}
            data-scene-tone={wall.tone}
            className={cn('rounded-3xl p-6 md:p-10', wall.className)}
          >
            <div className={cn('max-w-[34rem]', aboutBodyClass)}>
              <Demo key={take} />
            </div>
          </section>
        ))}
      </div>
    </article>
  )
}

export function AboutPartsFixture() {
  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold">About parts</h1>
        <p className="max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
          The About section’s treatments as production builds them, each in its paragraph on the
          light and the dark wall. Replay restarts the entrance. Emulate reduced motion, a touch
          screen or a phone’s width to see their other states.
        </p>
        <nav aria-label="Parts" className="flex flex-wrap gap-1">
          {parts.map((part) => (
            <a key={part.id} href={`#${part.id}`} className={chip}>
              {part.name}
            </a>
          ))}
        </nav>
      </header>
      {parts.map((part) => (
        <PartCard key={part.id} part={part} />
      ))}
    </div>
  )
}
