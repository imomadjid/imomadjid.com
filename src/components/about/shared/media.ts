import { useMediaQuery } from '#/lib/media-query'

// What the visitor's device and settings ask of a treatment. Both answer false on the server and
// while hydrating, so the server's markup and the first client render agree; the real answer
// follows at once. Draw the still state from `useCalm` and the hover-only parts from `useCanHover`
// after that, never in a way the first render's layout depends on.

/** Whether the visitor asks for reduced motion: show each treatment's still, complete state. */
export const useCalm = () => useMediaQuery('(prefers-reduced-motion: reduce)')

/**
 * Whether the primary pointer hovers (a mouse or trackpad). Touch screens get no hover-only
 * information: give them a tap instead, or leave the hover out.
 */
export const useCanHover = () => useMediaQuery('(hover: hover) and (pointer: fine)')
