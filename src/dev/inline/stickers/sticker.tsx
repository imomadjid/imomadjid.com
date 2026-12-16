import { spring, toMotion } from '#/lib/transition'

// The baked stickers' slap-on (stickers-c.tsx and the composed drafts' "messy"): motion values for
// a sticker coming onto the page and its shadow.

/** A drop shadow as motion can tween it: always the same functions, so only numbers change. */
export const shade = (y: number, blur: number, alpha = 0.22) =>
  `drop-shadow(0px ${y}px ${blur}px rgba(0, 0, 0, ${alpha}))`

/** The slap-on: from a touch large and soft onto the page, its shadow pressing in. */
export const slap = {
  spring: toMotion(spring(0.42, 0.25)),
  hidden: (rotate: number, from = 1.28, blur = 4) => ({
    opacity: 0,
    scale: from,
    rotate: rotate * 2,
    filter: `blur(${blur}px) ${shade(6, 8)}`,
  }),
  rest: (rotate: number) => ({
    opacity: 1,
    scale: 1,
    rotate,
    filter: `blur(0px) ${shade(3, 4)}`,
  }),
}
