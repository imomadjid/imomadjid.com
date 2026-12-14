import { IconArrowLeft } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { ReactElement } from 'react'

import { doohickeys } from '#/lib/doohickeys'
import { doohickeyTocRow, rowStyle } from '#/lib/toc-swap'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// As the homepage's contents wear their links (src/components/table-of-contents.tsx), marking the
// open doohickey by the `aria-current="page"` the router's Link gives the address's own link.
const item = tw(
  'group inline-flex min-h-8 items-center gap-1.5 text-neutral-400 transition-[color,font-weight] duration-300 hover:text-neutral-950 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:text-neutral-950 motion-reduce:transition-none dark:text-neutral-600 dark:hover:text-neutral-50 dark:aria-[current=page]:text-neutral-50',
)

/**
 * The open doohickey's contents, fixed to the left from `lg` up, where and as the homepage keeps
 * its own, which they swap with row by row (src/lib/toc-swap.ts): a way back to the homepage,
 * then every doohickey, the open one marked. A doohickey's link replaces the address, as a step does, so Back still closes. `back`
 * is the element the way back renders as (the view's closes it; the server's picture of the open
 * card, which can't, passes a plain one), and `onSelect` hears which doohickey was picked.
 */
export function DoohickeyContents({
  back,
  shown = true,
  entering = false,
  onSelect,
}: {
  back: ReactElement
  /** False as a close starts: its rows blur out for the homepage's (src/lib/toc-swap.ts). */
  shown?: boolean
  /** True as it mounts with an opening doohickey: its rows blur in rather than appear. */
  entering?: boolean
  onSelect?: (id: string) => void
}) {
  const rowClass = cn(
    shown ? doohickeyTocRow.shown : doohickeyTocRow.hidden,
    entering && doohickeyTocRow.entering,
  )
  return (
    <nav
      aria-label="Doohickeys"
      className="fixed top-1/2 left-8 z-10 hidden -translate-y-1/2 text-sm lg:block"
    >
      <ol>
        <li className={cn(rowClass, 'mb-3')} style={rowStyle(0)}>
          {back}
        </li>
        {doohickeys.map(({ id, name }, index) => (
          <li key={id} className={rowClass} style={rowStyle(index + 1)}>
            <Link
              to="/doohickeys/$id"
              params={{ id }}
              replace
              resetScroll={false}
              onClick={() => onSelect?.(id)}
              className={item}
            >
              {name}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** The way back's look, for whichever element it renders as. */
export const backClass = item

/** The way back's label: an arrow and "Back". */
export function BackLabel() {
  return (
    <>
      <IconArrowLeft aria-hidden="true" size={14} strokeWidth={2} />
      Back
    </>
  )
}
