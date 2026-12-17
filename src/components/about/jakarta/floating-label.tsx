import { useLayoutEffect, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'

import { BodyLayer } from '#/components/about/shared/body-layer'
import { useSceneDark } from '#/components/about/shared/scene-dark'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

/**
 * A small label's surface over the page (a time, a caption): a near-opaque fill under a frost, so
 * the words under it don't read through. No frost where transparency is reduced.
 */
export const floatingPill = tw(
  'block rounded-full bg-white/90 px-2.5 py-1 text-xs leading-4 font-medium whitespace-nowrap text-neutral-800 shadow-[0_2px_8px_rgb(0_0_0/0.08),0_0_0_0.5px_rgb(0_0_0/0.08)] backdrop-blur-md dark:bg-neutral-800/90 dark:text-neutral-100 dark:shadow-[0_2px_8px_rgb(0_0_0/0.4),0_0_0_0.5px_rgb(255_255_255/0.1)] [@media(prefers-reduced-transparency:reduce)]:bg-white [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none dark:[@media(prefers-reduced-transparency:reduce)]:bg-neutral-800',
)

/** Where the label stands: the middle of the anchor's top edge, in the viewport. */
type Spot = { x: number; y: number }

/**
 * A label that floats over `anchor` while `open`, `gap` px above its top, in a layer on the body
 * (outside `main`, so the Sunlit light and the blind wand don't cut through it), at tooltip
 * height. It follows the anchor as the page scrolls, and takes the anchor's tone (the Sunlit
 * crossover, or a fixture's wall), since outside `main` it would otherwise follow the page's.
 * It mounts on its first opening and stays, moving between `className` (open) and `closed`: give
 * `className` the closed look again under `starting:`, so its first opening comes in too.
 */
export function FloatingLabel({
  anchor,
  open,
  gap,
  className,
  closed,
  style,
  children,
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  gap: number
  className: string
  /** The classes it rests in while closed, and comes in from. */
  closed: string
  /** Its transition, say. */
  style?: CSSProperties
  children: ReactNode
}) {
  const [spot, setSpot] = useState<Spot | null>(null)
  const dark = useSceneDark(anchor)

  // Where the anchor is, measured as it opens and again on every scroll and resize while open.
  useLayoutEffect(() => {
    if (!open) return
    let frame = 0
    const measure = () => {
      frame = 0
      const box = anchor.current?.getBoundingClientRect()
      if (box) setSpot({ x: box.left + box.width / 2, y: box.top })
    }
    measure()
    const later = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    addEventListener('scroll', later, { capture: true, passive: true })
    addEventListener('resize', later)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', later, { capture: true })
      removeEventListener('resize', later)
    }
  }, [open, anchor])

  // Measured only once it has opened, so it mounts then and stays.
  if (!spot) return null
  return (
    <BodyLayer>
      <div
        aria-hidden="true"
        data-scene-tone={dark ? 'night' : 'day'}
        className="pointer-events-none fixed z-(--z-tooltip) size-0"
        style={{ left: spot.x, top: spot.y - gap }}
      >
        <span
          className={cn('absolute bottom-0 left-0 -translate-x-1/2', className, !open && closed)}
          style={style}
        >
          {children}
        </span>
      </div>
    </BodyLayer>
  )
}
