import {
  createContext,
  lazy,
  Suspense,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react'
import type { FocusEvent, PointerEvent, ReactNode } from 'react'

import { BodyLayer } from '#/components/about/shared/body-layer'
import { useCalm } from '#/components/about/shared/media'

import type { Company } from './companies'
import { createPreviews } from './preview-motion'
import type { Previews } from './preview-motion'

// The pills' shared browser window (./preview-motion.ts): one per About section, round the
// paragraphs that hold pills. The window's own code and its page captures load with its first use.

const BrowserWindow = lazy(() => import('./browser-window'))

const PreviewsContext = createContext<Previews | null>(null)

/**
 * Lets the company pills inside open their browser window. Wrap the About paragraphs in it once:
 * the Work and Academy pills share one window. Pills outside it have none.
 */
export function PillPreviews({ children }: { children: ReactNode }) {
  const [previews] = useState(createPreviews)
  const calm = useCalm()
  const wanted = useSyncExternalStore(previews.subscribe, previews.wanted, () => false)
  useEffect(() => previews.setCalm(calm), [previews, calm])
  useEffect(() => previews.dispose, [previews])
  return (
    <PreviewsContext value={previews}>
      {children}
      {wanted && (
        <BodyLayer>
          <Suspense fallback={null}>
            <BrowserWindow previews={previews} />
          </Suspense>
        </BodyLayer>
      )}
    </PreviewsContext>
  )
}

type PreviewProps = {
  ref: (link: HTMLAnchorElement) => () => void
  onPointerEnter: (event: PointerEvent) => void
  onPointerMove: (event: PointerEvent) => void
  onPointerLeave: (event: PointerEvent) => void
  onFocus: (event: FocusEvent<HTMLAnchorElement>) => void
  onBlur: () => void
}

/** The handlers and ref that let `company`'s pill open the window, under it if `below`. */
export function usePreview(company: Company, below: boolean): Partial<PreviewProps> {
  const previews = use(PreviewsContext)
  if (!previews) return {}
  return {
    ref: (link: HTMLAnchorElement) => previews.pill(company, link, below),
    onPointerEnter: (event: PointerEvent) => previews.enter(company, event),
    onPointerMove: (event: PointerEvent) => previews.move(company, event),
    onPointerLeave: (event: PointerEvent) => previews.leave(event),
    onFocus: (event: FocusEvent<HTMLAnchorElement>) => previews.focus(company, event.currentTarget),
    onBlur: () => previews.blur(),
  }
}
