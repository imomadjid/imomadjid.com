import { glassSurface } from '#/lib/glass'
import { tw } from '#/lib/tw'

// A static glass pill with a label, as the site's glass controls wear it (#/lib/glass).
const pill = tw(
  'relative isolate inline-flex h-10 items-center rounded-full px-5 text-sm font-medium text-neutral-800 dark:text-neutral-200',
)

/**
 * A placeholder button that the first doohickey's card and its open card both show, to try a
 * shared element on: it flies from its place in the card to its place in the open card
 * (src/lib/doohickey-flight.ts). In the card it is only a picture of a button, since the card is a
 * link and a button can't sit inside one; the open card's is a real button.
 */
export function SampleButton({ inCard = false }: { inCard?: boolean }) {
  if (inCard) {
    return (
      <span aria-hidden="true" data-doohickey-shared="button" className={pill}>
        <span className={`absolute -z-10 rounded-[inherit] ${glassSurface.loading}`} />
        Button
      </span>
    )
  }
  return (
    <button
      type="button"
      data-doohickey-shared="button"
      className={`group ${pill} cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-focus-ring`}
    >
      <span className={`absolute -z-10 rounded-[inherit] ${glassSurface.rest}`} />
      Button
    </button>
  )
}
