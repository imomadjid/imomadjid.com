import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'

import { cn } from '#/lib/utils'

import type { InlineConcept } from './inline/kit'
import { round1Of } from './inline/round1'

// Every concept module the design team wrote, in file order.
const modules = import.meta.glob<{ concepts: InlineConcept[] }>('./inline/concepts/*.tsx', {
  eager: true,
})
const allConcepts = Object.keys(modules)
  .sort((a, b) => (a.endsWith('/baseline.tsx') ? -1 : b.endsWith('/baseline.tsx') ? 1 : 0))
  .flatMap((path) => modules[path]?.concepts ?? [])
const lenses = [...new Set(allConcepts.map((concept) => concept.lens))]

type Verdict = 'love' | 'maybe' | 'nope'
type Review = { verdict?: Verdict; note?: string }

// Verdicts and notes stay in this browser, so a review survives reloads and deploys.
// Round 2 starts unrated; round 1's answers are in `./inline/round1`.
const storageKey = 'inline-lab:reviews:r2'
const listeners = new Set<() => void>()
let cache: Record<string, Review> | undefined
const readReviews = (): Record<string, Review> => {
  if (cache) return cache
  try {
    // SAFETY: only writeReview stores this key, always as a record of reviews.
    cache = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as Record<string, Review>
  } catch {
    cache = {}
  }
  return cache
}
const writeReview = (id: string, review: Review) => {
  cache = { ...readReviews(), [id]: review }
  localStorage.setItem(storageKey, JSON.stringify(cache))
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const noReviews: Record<string, Review> = {}
const useReviews = () => useSyncExternalStore(subscribe, readReviews, () => noReviews)

const noChange = () => () => {}
/**
 * False on the server and while hydrating, true after. Demos read reduced motion, the clock and
 * the theme as they first render, so they are drawn on the client only.
 */
const useHydrated = () =>
  useSyncExternalStore(
    noChange,
    () => true,
    () => false,
  )

const verdicts: { value: Verdict; label: string; active: string }[] = [
  {
    value: 'love',
    label: 'Love',
    active: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  { value: 'maybe', label: 'Maybe', active: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  { value: 'nope', label: 'Nope', active: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
]

const chip =
  'rounded-full px-3 py-1 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-500/10 dark:text-neutral-400'

function ConceptCard({ concept, review }: { concept: InlineConcept; review: Review }) {
  // Remounting the demo replays its entrance.
  const [take, setTake] = useState(0)
  const hydrated = useHydrated()
  const { Demo } = concept
  const before = round1Of(concept.id)
  return (
    <article
      id={concept.id}
      className="scroll-mt-16 rounded-3xl border border-neutral-500/15 p-6 md:p-8"
    >
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-[34rem]">
          <p className="text-xs font-medium tracking-wide text-neutral-500 uppercase">
            {concept.lens} · <span className="normal-case">{concept.id}</span>
          </p>
          <h2 className="mt-1 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            {concept.name}
          </h2>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{concept.note}</p>
          {concept.changed && (
            <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
              Round 2: {concept.changed}
            </p>
          )}
          {concept.needs && (
            <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
              Needs confirming: {concept.needs}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className={chip} onClick={() => setTake((n) => n + 1)}>
            Replay
          </button>
          {verdicts.map(({ value, label, active }) => (
            <button
              key={value}
              type="button"
              aria-pressed={review.verdict === value}
              className={cn(chip, review.verdict === value && active)}
              onClick={() =>
                writeReview(concept.id, {
                  ...review,
                  verdict: review.verdict === value ? undefined : value,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* The About column: same measure, size, leading and colours as the homepage. */}
      <div className="max-w-[34rem] text-base leading-[1.8] text-neutral-600 dark:text-neutral-400">
        {hydrated && <Demo key={take} />}
      </div>

      {before && (
        <p className="mt-6 max-w-[34rem] text-xs [overflow-wrap:anywhere] text-neutral-500">
          Round 1: {before.verdict}
          {before.note && ` — ${before.note}`}
        </p>
      )}
      <footer className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <input
          type="text"
          aria-label={`Note on ${concept.name}`}
          placeholder="A note on this one…"
          defaultValue={review.note}
          onBlur={(event) => writeReview(concept.id, { ...review, note: event.target.value })}
          className="w-full max-w-sm rounded-full border border-neutral-500/20 bg-transparent px-3 py-1.5 text-sm outline-none focus:border-neutral-500/50"
        />
        {concept.credits && (
          <p className="max-w-sm text-xs text-neutral-500">Credits: {concept.credits}</p>
        )}
      </footer>
    </article>
  )
}

export function InlineFixture() {
  const reviews = useReviews()
  const [lens, setLens] = useState<string>('All')
  const [show, setShow] = useState<'all' | 'unrated' | Verdict>('all')
  const [copied, setCopied] = useState(false)

  const shown = useMemo(
    () =>
      allConcepts.filter((concept) => {
        if (lens !== 'All' && concept.lens !== lens) return false
        const verdict = reviews[concept.id]?.verdict
        if (show === 'unrated') return !verdict
        if (show !== 'all') return verdict === show
        return true
      }),
    [lens, show, reviews],
  )

  const counts = useMemo(() => {
    const tally = { love: 0, maybe: 0, nope: 0 }
    for (const concept of allConcepts) {
      const verdict = reviews[concept.id]?.verdict
      if (verdict) tally[verdict] += 1
    }
    return tally
  }, [reviews])

  // A plain list to paste back into the conversation.
  const copyPicks = useCallback(async () => {
    const lines = allConcepts
      .filter((concept) => reviews[concept.id]?.verdict || reviews[concept.id]?.note)
      .map((concept) => {
        const review = reviews[concept.id] ?? {}
        const note = review.note ? ` — ${review.note}` : ''
        return `${review.verdict ?? 'note'}: ${concept.id} (${concept.name})${note}`
      })
    await navigator.clipboard.writeText(lines.join('\n') || 'No picks yet')
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [reviews])

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-8 space-y-3">
        <h1 className="text-2xl font-semibold">Inline lab</h1>
        <p className="max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
          Ideas for lively things inline in the About section, {allConcepts.length - 1} so far. Mark
          each Love, Maybe or Nope (kept in this browser), add a note, then Copy picks and paste
          them back. Replay restarts a concept’s entrance; try hovering, clicking and dark mode.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-neutral-500">
            {counts.love} loved · {counts.maybe} maybe · {counts.nope} nope
          </span>
          <button
            type="button"
            className={cn(chip, 'border border-neutral-500/20')}
            onClick={() => void copyPicks()}
          >
            {copied ? 'Copied' : 'Copy picks'}
          </button>
        </div>
        <nav aria-label="Lens" className="flex flex-wrap gap-1">
          {['All', ...lenses].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={lens === name}
              className={cn(
                chip,
                lens === name && 'bg-neutral-500/15 text-neutral-900 dark:text-neutral-100',
              )}
              onClick={() => setLens(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <nav aria-label="Verdict" className="flex flex-wrap gap-1">
          {(['all', 'unrated', 'love', 'maybe', 'nope'] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={show === name}
              className={cn(
                chip,
                'capitalize',
                show === name && 'bg-neutral-500/15 text-neutral-900 dark:text-neutral-100',
              )}
              onClick={() => setShow(name)}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>

      <div className="space-y-6">
        {shown.map((concept) => (
          <ConceptCard key={concept.id} concept={concept} review={reviews[concept.id] ?? {}} />
        ))}
      </div>
    </div>
  )
}
