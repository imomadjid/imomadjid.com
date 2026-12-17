import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm } from '#/components/about/shared/media'
import { pillSketch } from '#/lib/about/work-sketch'
import type { PillSketch } from '#/lib/about/work-sketch'
import { cssSpring } from '#/lib/flight-springs'
import { glassSurface } from '#/lib/glass'
import { swiftui } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { companies } from './companies'
import type { Company } from './companies'
import { usePreview } from './previews'

// A company's glass pill, as the homepage's LinkButton draws it, that arrives as a quick
// ballpoint sketch of itself: its outline in two passes, a loose trace of its logo, a scribble for
// its name. Then the real pill comes into focus as the pen's lines go, from sketch to shipped, and
// after that it is the homepage's pill and nothing more: the drawing leaves the page. Inside
// <PillPreviews> it also opens the company's site in a small browser window on hover or focus.

/** The LinkButton's link classes (src/components/ui/link-button.tsx). */
const pillLink = tw(
  'group relative isolate inline-block h-7 rounded-full px-2.5 py-1.5 leading-none whitespace-nowrap text-neutral-800 transition-colors duration-180 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-reduce:transition-none dark:text-neutral-200 dark:hover:text-neutral-50',
)

// When each pill's sketch starts once its word is in focus and the pill is in view (ms), so the
// three are drawn one after another, and the hand each is drawn in.
const starts = { docdraft: 100, meetingAi: 650, apple: 1050 } as const satisfies Record<
  Company,
  number
>
const seeds = { docdraft: 3, meetingAi: 11, apple: 23 } as const satisfies Record<Company, number>

// A sketch, in ms from its start: the outline's two passes, then the logo's strokes shared out over
// LOGO_FOR, the name's scribble, and the swap to the real pill, whose outline fades as its glass
// arrives.
const OUTLINE = [
  { at: 0, for: 260 },
  { at: 230, for: 150 },
]
const LOGO_AT = 380
const LOGO_FOR = 420
const LABEL = { at: 800, for: 160 }
const SWAP = 1040
const OUTLINE_GOES = 360
const reveal = cssSpring(swiftui.smooth)

type Stage = 'waiting' | 'sketching' | 'shipped'
type Vars = CSSProperties & Record<`--${string}`, string>

/** True once `ref`'s element has been wholly in the viewport. */
function useSeen(ref: RefObject<Element | null>) {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element || seen) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true)
      },
      { threshold: 0.99 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, seen])
  return seen
}

/** The pen's sketch of a w x h pill, its strokes timed from `at` ms after it starts. */
function Sketch({ paths, at }: { paths: PillSketch & { w: number; h: number }; at: number }) {
  const logoShare = LOGO_FOR / paths.logo.length
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 overflow-visible text-[oklch(0.5_0.22_264)] dark:text-[oklch(0.76_0.15_264)]"
      width={paths.w}
      height={paths.h}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* The outline: drawn on, then it fades as the glass arrives. */}
      {paths.outline.map((d, index) => (
        <path
          key={index}
          d={d}
          pathLength={1}
          className="work-pen work-sketch-outline"
          style={{
            animationDelay: `${at + OUTLINE[index].at}ms, ${at + SWAP}ms`,
            animationDuration: `${OUTLINE[index].for}ms, ${OUTLINE_GOES}ms`,
          }}
        />
      ))}
      {/* The logo and the name's scribble: drawn on, then erased as the real ones arrive. */}
      {[...paths.logo, paths.label].map((d, index) => {
        const label = index === paths.logo.length
        const from = label ? LABEL.at : LOGO_AT + index * logoShare
        return (
          <path
            key={index}
            d={d}
            pathLength={1}
            className="work-pen work-sketch"
            style={{
              animationDelay: `${at + from}ms, ${at + SWAP + index * 30}ms`,
              animationDuration: `${label ? LABEL.for : logoShare}ms, 220ms`,
            }}
          />
        )
      })}
    </svg>
  )
}

export function CompanyPill({
  company,
  windowBelow = false,
  onShipped,
}: {
  company: Company
  /** Opens the browser window under the pill, for a pill with something standing on top of it. */
  windowBelow?: boolean
  /** Called once the sketch has given way to the glass pill (at once with reduced motion). */
  onShipped?: () => void
}) {
  const { name, href, logo, invertLogo } = companies[company]
  const calm = useCalm()
  const link = useRef<HTMLAnchorElement>(null)
  const inFocus = useInFocus(link)
  const seen = useSeen(link)
  const preview = usePreview(company, windowBelow)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [shipped, setShipped] = useState(false)

  // Measured once the page's face has set the pill's width, as the drawing starts: a second
  // measure would start its strokes again.
  useEffect(() => {
    const el = link.current
    if (!el || !inFocus || !seen || calm) return
    let live = true
    void document.fonts.ready.then(() => {
      if (live) setSize({ w: el.offsetWidth, h: el.offsetHeight })
    })
    return () => {
      live = false
    }
  }, [inFocus, seen, calm])

  const paths = useMemo(
    () => (size ? { ...size, ...pillSketch(company, size.w, size.h, seeds[company]) } : null),
    [company, size],
  )
  const stage: Stage = calm || shipped ? 'shipped' : paths ? 'sketching' : 'waiting'

  const told = useRef(onShipped)
  useLayoutEffect(() => {
    told.current = onShipped
  })
  useEffect(() => {
    if (stage === 'shipped') told.current?.()
  }, [stage])

  const at = starts[company]
  const timing: Vars = {
    '--work-ship-at': `${at + SWAP}ms`,
    '--work-ship-for': `${reveal.duration}s`,
    '--work-ship-ease': reveal.easing,
  }

  return (
    <a
      href={href}
      ref={(el) => {
        link.current = el
        const forget = el && preview.ref?.(el)
        return () => {
          link.current = null
          forget?.()
        }
      }}
      className={cn(pillLink, stage !== 'shipped' && `work-${stage}`)}
      style={stage === 'sketching' ? timing : undefined}
      onPointerEnter={preview.onPointerEnter}
      onPointerMove={preview.onPointerMove}
      onPointerLeave={preview.onPointerLeave}
      onFocus={preview.onFocus}
      onBlur={preview.onBlur}
      onAnimationEnd={(event) => {
        if (event.animationName === 'work-focus-in') setShipped(true)
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          'work-ship absolute -z-10 rounded-[inherit] motion-reduce:transition-none',
          glassSurface.rest,
        )}
      />
      {stage === 'sketching' && paths && <Sketch paths={paths} at={starts[company]} />}
      {/* A 1em logo at -0.125em centres on the cap height, the usual inline-icon offset. In a
          span of its own, so its entrance's blur doesn't meet the dark wall's invert. */}
      <span className="work-ship">
        <img
          src={logo}
          alt=""
          width={16}
          height={16}
          draggable={false}
          className={cn(
            'mr-1.5 inline-block size-4 object-contain align-[-0.125em]',
            invertLogo &&
              'transition-[filter] duration-300 motion-reduce:transition-none dark:invert',
          )}
        />
      </span>
      <span className="work-ship">{name}</span>
    </a>
  )
}
