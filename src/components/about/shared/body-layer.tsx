import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

const noChange = () => () => {}

/**
 * Renders a transient floating layer (the browser window, the open globe map, the avatar scare, a
 * tooltip) into document.body, outside `main`, so the Sunlit light and the blind wand don't cut
 * through it, as the Gallery's dialogs do. Nothing on the server or while hydrating; the layer
 * appears from the first client render after. Each child places itself: `fixed`, at `z-50`
 * (`z-(--z-tooltip)` for a tooltip), sized to itself. Don't wrap them in a viewport-sized fixed
 * box: Safari bands its toolbars over one (AGENTS.md).
 */
export function BodyLayer({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    noChange,
    () => true,
    () => false,
  )
  return mounted ? createPortal(children, document.body) : null
}
