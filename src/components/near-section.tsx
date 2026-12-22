import { Hydrate } from '@tanstack/react-start'
import { visible } from '@tanstack/react-start/hydration'
import { Suspense, useState } from 'react'
import type { ReactNode } from 'react'

import { loadedAboutParagraphs } from '#/components/about/about-loader'

/** Over a screen away, so a section has its code by the time it scrolls into view. */
const near = visible({ rootMargin: '1200px 0px' })

/**
 * Whether the page is being rendered by a navigation in the browser rather than hydrated: the
 * homepage's loader has then run here and left the About paragraphs' code loaded, which a load that
 * hydrates the page skips. The loader runs on the server too, which counts as neither.
 */
const arrivesInBrowser = () => !import.meta.env.SSR && loadedAboutParagraphs() !== undefined

/**
 * A lazy section far down the homepage. On a page load the server's HTML shows it from the first
 * paint, and its code waits until the reader nears it, out of the load. A navigation in the browser
 * has no server HTML to stand in for it, so waiting would leave the page short until scrolled: there
 * it renders at once. Either way it sits in one `div`, as `Hydrate` gives it.
 *
 * Nothing may render this again while it waits, or React may drop the server's HTML for `fallback`,
 * which collapses the page's height: render it in a `memo` component without props.
 */
export function NearSection({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  // Decided once: the paragraphs' code loads soon after a page load too.
  const [atOnce] = useState(arrivesInBrowser)
  if (atOnce)
    return (
      <div>
        <Suspense fallback={fallback}>{children}</Suspense>
      </div>
    )
  return (
    // Not split: the children are `lazy` already.
    <Hydrate when={near} split={false} fallback={fallback}>
      {children}
    </Hydrate>
  )
}
