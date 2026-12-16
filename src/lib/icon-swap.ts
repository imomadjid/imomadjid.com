import { tw } from '#/lib/tw'

/**
 * Icons that stand for a control's state share one cell and swap in place (DESIGN.md, Icons):
 * the one going shrinks to a quarter and blurs out while the one coming grows out of a blur, both
 * fading, over 300 ms on an expo-style ease-out. A curve, not a spring: a state swap has no
 * momentum to carry. With reduced motion they only crossfade, over 120 ms. Stack every icon in
 * the cell with `iconSwap`, and give the current one `iconShown` (or a variant of it).
 */
export const iconSwap = tw(
  'absolute grid scale-25 place-items-center opacity-0 blur-[4px] transition-[opacity,scale,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:scale-none! motion-reduce:filter-none! motion-reduce:transition-opacity motion-reduce:duration-120 motion-reduce:ease-out',
)

/** The icon on show. */
export const iconShown = tw('scale-100 opacity-100 blur-none')
