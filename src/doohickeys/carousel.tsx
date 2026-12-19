import { IconArrowLeft, IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { play } from 'cuelume'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import type { AnimationPlaybackControls, ValueAnimationTransition } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { IconButton } from '#/components/ui/icon-button'
import { useRowDrag } from '#/components/use-row-drag'
import { useRowWheel } from '#/components/use-row-wheel'
import { DoohickeyHero } from '#/doohickeys/hero'
import { cardFill } from '#/doohickeys/list'
import type { Doohickey } from '#/doohickeys/list'
import { wallColor } from '#/lib/sunlit-scene'
import { swiftui, toMotion } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

// Arrows and a released drag glide to their card on SwiftUI's `.smooth` (DESIGN.md): a move that
// lands in place doesn't bounce, and a drag's speed carries into it.
const glide = toMotion(swiftui.smooth)
// A released drag lands on the card nearest where its speed would carry it, projected as iOS
// decelerates a scroll view at its normal rate (0.998 a millisecond): a speed in px/s carries
// about half a second's worth.
const deceleration = 0.998
const projection = deceleration / (1 - deceleration) / 1000
/** Each card's snap position: how far the row scrolls to put it at the column's left edge. */
function snapPoints(scroller: HTMLElement) {
  const cards = [...scroller.querySelectorAll<HTMLElement>('[data-snap]')]
  const first = cards[0]?.offsetLeft ?? 0
  const max = scroller.scrollWidth - scroller.clientWidth
  return cards.map((card) => Math.min(max, Math.max(0, card.offsetLeft - first)))
}

// From lg the cards fade out before the table of contents, 10rem to 12rem from the row's left. The
// fade is a mask on each card that reaches it, positioned by `--x` (its left edge from the row's),
// not one on the row: a masked ancestor cuts a card's own glass off from what's behind it (the
// Model Picker's popover stopped blurring its composer), so a card clear of it has no mask at all.
const cardSlot = tw(
  'w-[min(22rem,calc(100vw-6rem))] snap-start lg:data-faded:[mask-image:linear-gradient(to_right,transparent_calc(10rem-var(--x)),black_calc(12rem-var(--x)))]',
)
const fadeEnd = 12 * 16

function fadeCards(scroller: HTMLElement) {
  for (const card of scroller.querySelectorAll<HTMLElement>('[data-snap]')) {
    const x = card.offsetLeft - scroller.scrollLeft
    if (x < fadeEnd) {
      card.dataset.faded = ''
      card.style.setProperty('--x', `${x}px`)
    } else if ('faded' in card.dataset) {
      delete card.dataset.faded
      card.style.removeProperty('--x')
    }
  }
}

function nearest(points: number[], position: number) {
  return points.reduce((best, point) =>
    Math.abs(point - position) < Math.abs(best - position) ? point : best,
  )
}

// Macfolio's progressive blur (macfolio.com, at the foot of its page), turned on its side. It
// masks eight backdrop blurs (0.5 to 16 px) to overlapping bands, and its strip shows the step
// from one band's blur to the next as faint stripes. Here each layer comes in over a sixth of the
// strip and stays to the edge instead. Stacked backdrop blurs compound (each blurs what the ones
// before it drew), so each layer adds only what takes the total to Macfolio's level where its band
// ends: the totals add in quadrature. Measured against an ideal smooth blur in Chromium, this
// leaves about half Macfolio's stripes, with two fewer layers.
const blurTotals = [0.44, 1.17, 2.5, 4.67, 8.67, 16]
const blurLayers = blurTotals.map((total, index) =>
  Math.sqrt(total ** 2 - (blurTotals[index - 1] ?? 0) ** 2),
)

/**
 * A layer's mask: its ramp across its band, dithered. The stripes left are where one layer's blur
 * hands over to the next, a straight line down the strip in every row. Noise added to the ramp
 * (feTurbulence, stretched to about 0 to 1, then `(1 + amp) * ramp + amp * noise - amp`, which is
 * 0 before the band and 1 past it whatever the noise) scatters each pixel's hand-over across the
 * band, so the lines break up into a grain too fine to see. Measured at 2x in Chromium, it leaves
 * about half the stripes in dark and a third in light, with no more grain than before. Each layer
 * has its own seed, so their grains don't line up. Wobbling the hand-over along the strip with
 * low-frequency noise (tried) left soft blotches instead.
 */
function ditheredMask(index: number, toward: 'left' | 'right') {
  const amp = 1.2
  const [from, to] = [index, index + 1].map((edge) => edge / blurLayers.length)
  const [x1, x2] = toward === 'left' ? [1 - from, 1 - to] : [from, to]
  const svg = [
    "<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%'><defs>",
    `<linearGradient id='r' x1='${x1}' x2='${x2}' y1='0' y2='0'>`,
    "<stop offset='0' stop-opacity='0'/><stop offset='1'/></linearGradient>",
    "<filter id='d' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>",
    `<feTurbulence type='fractalNoise' baseFrequency='0.8' seed='${index * 3 + (toward === 'left' ? 1 : 2)}'/>`,
    "<feComponentTransfer result='n'><feFuncA type='linear' slope='2.5' intercept='-0.75'/></feComponentTransfer>",
    `<feComposite in='SourceGraphic' in2='n' operator='arithmetic' k2='${1 + amp}' k3='${amp}' k4='${-amp}'/>`,
    "</filter></defs><rect width='100%' height='100%' fill='url(#r)' filter='url(#d)'/></svg>",
  ].join('')
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / 100% 100%`
}

// Positions for the two edges' blurs and the wall under each.
const leftEdge = tw('left-(--blur-from) w-[calc(var(--blur-to)-var(--blur-from))]')
const rightEdge = tw('right-0 w-(--edge)')

/**
 * The wall under a blur, opaque, in the colour the renderer paints it (--wall, set from
 * `wallColor`), so the light lies on it as on the wall. A backdrop blur draws its blurred copy
 * over what it blurs, which an opaque backdrop hides. While the page recedes behind an open photo,
 * its wrapper scales and the blur's backdrop is the wrapper's own layer, the cards over nothing:
 * there the sharp cards showed through the blurred copy and their shadows doubled, a change that
 * came in one frame as a photo opened and went in one as the close ended. This keeps the backdrop
 * opaque either way.
 */
function WallUnder({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute -inset-y-8 bg-[var(--wall,var(--color-surface-1))]',
        className,
      )}
    />
  )
}

function ProgressiveBlur({ toward, className }: { toward: 'left' | 'right'; className: string }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute -inset-y-8', className)}>
      {blurLayers.map((blur, index) => {
        const mask = ditheredMask(index, toward)
        return (
          <div
            key={blur}
            className="absolute inset-0"
            style={{
              backdropFilter: `blur(${blur}px)`,
              WebkitBackdropFilter: `blur(${blur}px)`,
              mask,
              WebkitMask: mask,
            }}
          />
        )
      })}
    </div>
  )
}

/**
 * A row of square cards that starts at the page column's left edge and runs off the right of the
 * viewport, like a shelf. It scrolls natively, with scroll snapping, so a trackpad, a touch screen
 * and the arrow keys all work as the platform does; the arrow buttons and a mouse drag glide it on
 * a spring, holding the snapping off until they land.
 */
export function DoohickeyCarousel({
  label,
  description,
  items,
}: {
  label: string
  /** What they are, across from the arrows above the row. */
  description: string
  items: readonly Doohickey[]
}) {
  const scrollerRef = useRef<HTMLElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  // The row's scroll position while a spring drives it, so a second press turns it with its speed.
  const position = useMotionValue(0)
  const glideRef = useRef<AnimationPlaybackControls | null>(null)
  const targetRef = useRef<number | null>(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const updateEdges = useCallback(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    // While gliding, the buttons answer for where the row is going, not where it is on the way.
    const at = targetRef.current ?? scroller.scrollLeft
    const max = scroller.scrollWidth - scroller.clientWidth
    const next = { start: at <= 1, end: at >= max - 1 }
    setEdges((last) => (last.start === next.start && last.end === next.end ? last : next))
    fadeCards(scroller)
  }, [])

  const stop = useCallback(() => {
    glideRef.current?.stop()
    glideRef.current = null
    targetRef.current = null
    const scroller = scrollerRef.current
    if (scroller) scroller.style.scrollSnapType = ''
  }, [])

  /** Glides the row to `target`, starting at `velocity` px/s, or jumps with reduced motion. */
  const glideTo = useCallback(
    (target: number, velocity?: number) => {
      const scroller = scrollerRef.current
      if (!scroller) return
      if (reduceMotion) {
        stop()
        scroller.scrollLeft = target
        return
      }
      if (!glideRef.current) position.jump(scroller.scrollLeft)
      targetRef.current = target
      // Snapping would pull the row to a card on every frame the spring writes.
      scroller.style.scrollSnapType = 'none'
      glideRef.current?.stop()
      const options: ValueAnimationTransition<number> = {
        ...glide,
        onComplete: () => {
          glideRef.current = null
          targetRef.current = null
          scroller.style.scrollSnapType = ''
          updateEdges()
        },
      }
      // Without a speed of its own, a glide keeps the one it's turning from.
      if (velocity !== undefined) options.velocity = velocity
      glideRef.current = animate(position, target, options)
      updateEdges()
    },
    [position, reduceMotion, stop, updateEdges],
  )

  // A wheel gesture over the row moves only what it's for (`useRowWheel`); a sideways one lands
  // on the nearest card, as snapping would.
  useRowWheel(scrollerRef, {
    onStart: stop,
    onSettle: (scroller) => glideTo(nearest(snapPoints(scroller), scroller.scrollLeft)),
  })

  // A mouse drags the row, and lands on the card nearest where its release speed would carry it.
  const { handlers: dragHandlers } = useRowDrag(scrollerRef, {
    onPress: stop,
    onRelease: (scroller, velocity) =>
      glideTo(nearest(snapPoints(scroller), scroller.scrollLeft + velocity * projection), velocity),
  })

  // The wall's colour for the walls under the blurs, through theme changes and the glow.
  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const paint = (color: string | null) => {
      if (color) row.style.setProperty('--wall', color)
      else row.style.removeProperty('--wall')
    }
    paint(wallColor.get())
    return wallColor.subscribe(paint)
  }, [])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const unsubscribe = position.on('change', (value) => {
      if (glideRef.current) scroller.scrollLeft = value
    })
    // Any scroll of the visitor's own takes the row back from a glide (`useRowWheel` does for a
    // wheel).
    const takeOver = () => {
      if (glideRef.current) stop()
    }
    const resize = new ResizeObserver(updateEdges)
    resize.observe(scroller)
    scroller.addEventListener('scroll', updateEdges, { passive: true })
    scroller.addEventListener('touchstart', takeOver, { passive: true })
    scroller.addEventListener('keydown', takeOver)
    updateEdges()
    return () => {
      unsubscribe()
      resize.disconnect()
      scroller.removeEventListener('scroll', updateEdges)
      scroller.removeEventListener('touchstart', takeOver)
      scroller.removeEventListener('keydown', takeOver)
      glideRef.current?.stop()
    }
  }, [position, stop, updateEdges])

  const step = (direction: 1 | -1) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const from = targetRef.current ?? scroller.scrollLeft
    const points = snapPoints(scroller)
    const target =
      direction > 0
        ? points.find((point) => point > from + 1)
        : [...points].reverse().find((point) => point < from - 1)
    if (target === undefined) return
    // The Gallery lightbox's step sound, so stepping sounds the same across the page.
    play('select', { emphasis: 'subtle', direction: direction > 0 ? 'forward' : 'back' })
    glideTo(target)
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-6">
        <p className="text-sm leading-relaxed text-neutral-600 transition-colors duration-300 motion-reduce:transition-none dark:text-neutral-400">
          {description}
        </p>
        {/* Ghost buttons sit 9px in from their icons; pulling them out puts the last arrow on the
            column's right edge. */}
        <div className="-mr-[9px] flex shrink-0 gap-1">
          <IconButton
            aria-label="Previous"
            focusableWhenDisabled
            disabled={edges.start}
            onClick={() => step(-1)}
          >
            <IconArrowLeft aria-hidden="true" size={18} strokeWidth={2} />
          </IconButton>
          <IconButton
            aria-label="Next"
            focusableWhenDisabled
            disabled={edges.end}
            onClick={() => step(1)}
          >
            <IconArrowRight aria-hidden="true" size={18} strokeWidth={2} />
          </IconButton>
        </div>
      </div>
      {/* The row bleeds out of the column to the viewport's edges (--gutter is the column's left
          offset: main's px-6, and the column's 34rem max width), and its padding and snap padding
          put the first card back on the column's edge. Its padding top and bottom leave the cards'
          shadows room inside the scroller's clip. Each edge blurs progressively over --edge, at
          most 5rem. From lg the table of contents sits in the left gutter: the cards fade out
          before it (10rem to 12rem) and the left blur runs from under it (the contents sit above
          it, at z-10) to 8rem past the fade, no wider, or its steps show as stripes. The
          blurs reach 2rem above and below the row, so what they spread isn't cut at their edge. */}
      <div
        className={cn(
          'relative mx-[calc(var(--gutter)*-1)] -my-4',
          '[--edge:min(5rem,var(--gutter))] [--gutter:max(1.5rem,calc(50vw-17rem))]',
          '[--blur-from:0px] [--blur-to:var(--edge)] lg:[--blur-from:8rem] lg:[--blur-to:min(var(--gutter),20rem)]',
        )}
        ref={rowRef}
      >
        <WallUnder className={leftEdge} />
        <WallUnder className={rightEdge} />
        <section
          ref={scrollerRef}
          aria-label={label}
          {...dragHandlers}
          className={cn(
            // Positioned, so it paints over the walls under the blurs at every width.
            'relative snap-x snap-mandatory scroll-px-(--gutter) overflow-x-auto overscroll-x-contain',
            '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            'outline-none focus-visible:ring-1 focus-visible:ring-focus-ring focus-visible:ring-inset',
            'data-dragging:cursor-grabbing data-dragging:select-none pointer-fine:cursor-grab',
          )}
        >
          <ul className="flex w-max gap-4 px-(--gutter) py-4">
            {items.map((item) => (
              <li key={item.id} data-snap className={cardSlot}>
                {/* Opens the doohickey full screen at its own address, over the page
                    (src/doohickeys/view.tsx), which flies it out of the card and hides
                    the card (data-lifted) until it lands back. Not draggable, so a
                    mouse drag scrolls the row rather than dragging the link. */}
                <Link
                  to="/doohickeys/$id"
                  params={{ id: item.id }}
                  resetScroll={false}
                  draggable={false}
                  data-doohickey-id={item.id}
                  data-cuelume-open
                  className="group block rounded-2xl outline-none"
                >
                  {/* A faint fill on the wall (cardFill), lit as the wall is, holding the
                      doohickey's hero. */}
                  <div
                    data-card-face
                    className={`relative aspect-square rounded-2xl ${cardFill} group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-focus-ring group-data-lifted:invisible`}
                  >
                    <DoohickeyHero sample={item.sample} place="card" />
                  </div>
                  {/* In from the card's edge by its corner radius, where the curve ends. Its name
                      flies to the open doohickey's title (a shared element), so it hides with the
                      card while the view is out of it. */}
                  <p
                    data-doohickey-shared="title"
                    className="mt-3 ml-4 w-fit text-sm font-medium text-neutral-900 transition-colors duration-300 group-data-lifted:invisible motion-reduce:transition-none dark:text-neutral-100"
                  >
                    {item.name}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <ProgressiveBlur toward="left" className={leftEdge} />
        <ProgressiveBlur toward="right" className={rightEdge} />
      </div>
    </div>
  )
}
