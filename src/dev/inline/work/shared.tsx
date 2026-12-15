import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  AnchorHTMLAttributes,
  CSSProperties,
  FocusEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  Ref,
  RefObject,
} from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import { glassSurface } from '#/lib/glass'
import { useMediaQuery } from '#/lib/media-query'
import { swiftui } from '#/lib/transition'
import type { TransitionConfig } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

import { labAsset, useFontFace } from '../kit'

import './work.css'

// Shared pieces for the "work" batch: the company pills rebuilt so their insides can change, a
// box that grows out of a pill on a spring (GrowLayer, and GrowCard in static glass), hover
// intent for a row of pills, measured rects for drawing between them, and the batch's fonts.

/** When a paragraph has come in: the lab's "after it lands". */
export const LAND_AT = 700

/** The three pills' targets, as the homepage links them. */
export const companies = {
  docdraft: {
    href: 'https://docdraft.ai',
    name: 'DocDraft',
    logo: '/images/companies/docdraft.svg',
  },
  meetingAi: {
    href: 'https://meeting.ai',
    name: 'Meeting.ai',
    logo: '/images/companies/meeting-ai.png',
  },
  apple: {
    href: 'https://developer.apple.com/academies/',
    name: 'Apple Developer Academy',
    logo: '/images/companies/apple.svg',
  },
} as const
export type CompanyKey = keyof typeof companies

/** The signature's ink: the pen colour every hand-drawn mark in the batch shares. */
export const ink = tw('text-neutral-400 dark:text-neutral-600')

/** Departure Mono, for the batch's small machine labels. */
export function useMono() {
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'))
}
export const mono = tw('work-mono')

/** True once `ms` have passed since mount. */
export function useAfter(ms: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return done
}

/** Reduced motion as a plain boolean. */
export const useCalm = () => useReducedMotion() ?? false

/** Whether the primary pointer hovers (a mouse or trackpad, not a touch screen). */
export const useCanHover = () => useMediaQuery('(hover: hover)')

/** A small seeded generator, so a hand-drawn wobble is the same on every render. */
export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rect = { x: number; y: number; w: number; h: number }

/** `el`'s box in `frame`'s coordinates. */
export function relRect(el: Element, frame: Element): Rect {
  const a = el.getBoundingClientRect()
  const b = frame.getBoundingClientRect()
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
}

/**
 * Measures each element's box in the frame's coordinates, again whenever the frame or any of them
 * resizes, the window does, or the fonts finish loading. Returns null until all are mounted.
 */
export function useRects(
  frame: RefObject<HTMLElement | null>,
  targets: RefObject<HTMLElement | null>[],
) {
  const [rects, setRects] = useState<Rect[] | null>(null)
  const targetsRef = useRef(targets)
  useLayoutEffect(() => {
    const frameEl = frame.current
    const els = targetsRef.current.map((ref) => ref.current)
    if (!frameEl || els.some((el) => !el)) return
    const measure = () => {
      const next = els.flatMap((el) => (el ? [relRect(el, frameEl)] : []))
      setRects((last) =>
        last &&
        last.length === next.length &&
        last.every(
          (r, i) =>
            Math.abs(r.x - next[i].x) < 0.5 &&
            Math.abs(r.y - next[i].y) < 0.5 &&
            Math.abs(r.w - next[i].w) < 0.5 &&
            Math.abs(r.h - next[i].h) < 0.5,
        )
          ? last
          : next,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frameEl)
    for (const el of els) if (el) observer.observe(el)
    window.addEventListener('resize', measure)
    void document.fonts.ready.then(measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [frame])
  return rects
}

/** The pill's glass, on an absolutely positioned child of the `group` link. */
export function PillGlass({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute -z-10 rounded-[inherit] motion-reduce:transition-none',
        glassSurface.rest,
        className,
      )}
    />
  )
}

/** The link classes LinkButton wears (src/components/ui/link-button.tsx), without its width. */
export const pillLink = tw(
  'group relative isolate inline-block h-7 rounded-full px-2.5 py-1.5 leading-none whitespace-nowrap text-neutral-800 transition-colors duration-180 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring motion-reduce:transition-none dark:text-neutral-200 dark:hover:text-neutral-50',
)

/** A 16px logo set as LinkButton sets it, centred on the cap height. */
export function PillLogo({
  company,
  className,
  style,
}: {
  company: CompanyKey
  className?: string
  style?: CSSProperties
}) {
  return (
    <img
      src={companies[company].logo}
      alt=""
      width={16}
      height={16}
      draggable={false}
      className={cn(
        'inline-block size-4 object-contain align-[-0.125em]',
        company === 'apple' && 'transition-[filter] duration-300 dark:invert',
        className,
      )}
      style={style}
    />
  )
}

type PillProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  company: CompanyKey
  /** The label; the company's name by default. */
  label?: ReactNode
  /** Replaces the logo, for concepts that animate it. */
  logo?: ReactNode
  /** Extra layers inside the pill, over the glass and under the label. */
  layers?: ReactNode
  ref?: Ref<HTMLAnchorElement>
}

/** A company pill as LinkButton draws it, but open: its logo, label and layers can change. */
export function Pill({ company, label, logo, layers, className, children, ...rest }: PillProps) {
  const { href, name } = companies[company]
  return (
    <a href={href} className={cn(pillLink, className)} {...rest}>
      <PillGlass />
      {layers}
      {logo ?? <PillLogo company={company} className="mr-1.5" />}
      {label ?? (company === 'apple' ? 'Apple Developer Academy' : name)}
      {children}
    </a>
  )
}

// ---------------------------------------------------------------------------------------------
// Hover intent for a row of anchors that share one card.

type Intent<K extends string> = { key: K | null; open: boolean; el: HTMLElement | null }

/**
 * Hover and focus intent for several anchors sharing one card: opens `openDelay` after the pointer
 * arrives (at once if another is already open), closes `closeDelay` after it leaves both the
 * anchor and the card. On touch, the first tap on an anchor opens its card instead of following
 * the link, and a tap anywhere else closes it.
 */
export function useHoverCard<K extends string>({
  openDelay = 300,
  closeDelay = 100,
}: { openDelay?: number; closeDelay?: number } = {}) {
  const [intent, setIntent] = useState<Intent<K>>({ key: null, open: false, el: null })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const openRef = useRef(false)
  const keyRef = useRef<K | null>(null)
  const lastPointer = useRef('mouse')
  const anchors = useRef(new Map<K, HTMLElement>())
  const cardEl = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    openRef.current = intent.open
    keyRef.current = intent.key
  })

  const clear = () => clearTimeout(timer.current)
  const show = useCallback((key: K) => {
    clearTimeout(timer.current)
    setIntent({ key, open: true, el: anchors.current.get(key) ?? null })
  }, [])
  const hide = useCallback(() => {
    clearTimeout(timer.current)
    setIntent((last) => ({ ...last, open: false }))
  }, [])
  const later = (run: () => void, ms: number) => {
    clear()
    timer.current = setTimeout(run, ms)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  // A tap outside the anchors and the card closes a card a tap opened.
  useEffect(() => {
    if (!intent.open) return
    const away = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return
      const target = event.target
      if (!(target instanceof Node)) return
      if (cardEl.current?.contains(target)) return
      for (const el of anchors.current.values()) if (el.contains(target)) return
      hide()
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [intent.open, hide])

  const anchor = (key: K) => ({
    ref: (el: HTMLElement | null) => {
      if (el) anchors.current.set(key, el)
      else anchors.current.delete(key)
    },
    onPointerDown: (event: ReactPointerEvent) => {
      lastPointer.current = event.pointerType
    },
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (openRef.current) show(key)
      else later(() => show(key), openDelay)
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse') return
      if (openRef.current) later(hide, closeDelay)
      else clear()
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (event.currentTarget.matches(':focus-visible')) show(key)
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      const next = event.relatedTarget
      if (next instanceof Node && cardEl.current?.contains(next)) return
      later(hide, closeDelay)
    },
    onClick: (event: MouseEvent) => {
      if (lastPointer.current === 'mouse') return
      if (openRef.current && keyRef.current === key) return
      event.preventDefault()
      show(key)
    },
  })

  const card = {
    ref: (el: HTMLElement | null) => {
      cardEl.current = el
    },
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse' && openRef.current) clear()
    },
    onPointerLeave: (event: ReactPointerEvent) => {
      if (event.pointerType === 'mouse' && openRef.current) later(hide, closeDelay)
    },
  }

  return {
    key: intent.key,
    open: intent.open,
    anchorEl: intent.el,
    anchor,
    card,
    show,
    hide,
  }
}

// ---------------------------------------------------------------------------------------------
// A box that grows out of an anchor.

type Placement = 'above' | 'below'

type GrowLayerProps = {
  /** The positioned element the layer is placed in. */
  frame: RefObject<HTMLElement | null>
  /** What it grows out of, and shrinks back into. */
  anchor: HTMLElement | null
  open: boolean
  /** Its size once open. */
  size: { w: number; h: number }
  placement?: Placement
  /** Space between the anchor and the open box. */
  gap?: number
  /** Its corner radius at a size; the open radius by default, never more than half its height. */
  radius?: number
  spring?: TransitionConfig
  /** Classes on the box: its skin. */
  className?: string
  /** Classes on a layer under the content, e.g. the glass. */
  skin?: ReactNode
  /** Which content shows, so a change of anchor fades the new one in. */
  contentKey?: string
  children: ReactNode
  /** Where the content's fade-in starts, as a share of the growth. */
  contentFrom?: number
  /** Called each frame with how far the box has grown, 0 to 1. */
  onProgress?: (progress: number) => void
  cardProps?: {
    ref: (el: HTMLElement | null) => void
    onPointerEnter: (event: ReactPointerEvent) => void
    onPointerLeave: (event: ReactPointerEvent) => void
  }
  style?: CSSProperties
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

/**
 * A box that grows out of `anchor` into a `size` box beside it, by moving its left, top, width and
 * height on a spring each frame rather than scaling, so a hairline rim stays a hairline. Its
 * content is laid out once at the open size, centred and pinned to the edge nearest the anchor,
 * and the box crops it as it grows; it fades in over the last 40% of the way. Changing the anchor
 * while open retargets the same box. Closing shrinks it back into the anchor, fading as it lands.
 */
export function GrowLayer({
  frame,
  anchor,
  open,
  size,
  placement = 'above',
  gap = 8,
  radius = 16,
  spring = swiftui.smooth,
  className,
  skin,
  contentKey,
  children,
  contentFrom = 0.6,
  onProgress,
  cardProps,
  style,
}: GrowLayerProps) {
  const calm = useCalm()
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const state = useRef({ values: [0, 0, 0, 0], velocities: [0, 0, 0, 0] })
  const from = useRef<Rect>({ x: 0, y: 0, w: 1, h: 1 })
  const shown = useRef(false)
  const raf = useRef(0)
  const [visible, setVisible] = useState(false)
  const progressRef = useRef(onProgress)
  useLayoutEffect(() => {
    progressRef.current = onProgress
  })

  useLayoutEffect(() => {
    const frameEl = frame.current
    const el = box.current
    const inner = content.current
    if (!frameEl || !el || !inner || !anchor) return
    const a = relRect(anchor, frameEl)
    const frameWidth = frameEl.clientWidth
    const x = Math.min(
      Math.max(a.x + a.w / 2 - size.w / 2, -12),
      Math.max(-12, frameWidth + 12 - size.w),
    )
    const y = placement === 'above' ? a.y - gap - size.h : a.y + a.h + gap
    const target: Rect = open ? { x, y, w: size.w, h: size.h } : a
    const s = state.current
    if (open && !shown.current) {
      s.values = [a.x, a.y, a.w, a.h]
      s.velocities = [0, 0, 0, 0]
      shown.current = true
      setVisible(true)
    }
    if (open) from.current = a
    if (!shown.current) return

    const paint = () => {
      const [bx, by, bw, bh] = s.values
      const start = from.current
      // How far it has grown: along whichever side changes most, either way.
      const progress =
        Math.abs(size.w - start.w) >= Math.abs(size.h - start.h)
          ? clamp01((bw - start.w) / (size.w - start.w || 1))
          : clamp01((bh - start.h) / (size.h - start.h || 1))
      el.style.left = `${bx}px`
      el.style.top = `${by}px`
      el.style.width = `${Math.max(0, bw)}px`
      el.style.height = `${Math.max(0, bh)}px`
      el.style.borderRadius = `${Math.min(radius, bh / 2, bw / 2)}px`
      el.style.opacity = calm ? '' : String(clamp01(progress / 0.3))
      const left = (bw - size.w) / 2
      const top = placement === 'above' ? bh - size.h : 0
      inner.style.transform = `translate(${left}px, ${top}px)`
      inner.style.opacity = calm
        ? ''
        : String(clamp01((progress - contentFrom) / (1 - contentFrom)))
      progressRef.current?.(progress)
    }

    cancelAnimationFrame(raf.current)
    if (calm) {
      if (open) {
        s.values = [target.x, target.y, target.w, target.h]
        paint()
      }
      el.style.transition = 'opacity 150ms ease'
      el.style.opacity = open ? '1' : '0'
      inner.style.opacity = '1'
      if (!open) {
        const timer = setTimeout(() => {
          shown.current = false
          setVisible(false)
        }, 160)
        return () => clearTimeout(timer)
      }
      return
    }
    el.style.transition = ''
    const springs = Array.from({ length: 4 }, () => springOf(spring))
    const targets = [target.x, target.y, target.w, target.h]
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const settled = stepSprings(s, targets, springs, [0.2, 0.2, 0.2, 0.2], dt)
      paint()
      if (settled) {
        if (!open) {
          shown.current = false
          setVisible(false)
        }
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    paint()
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [anchor, open, size.w, size.h, placement, gap, radius, spring, calm, frame, contentFrom])

  return (
    <div
      ref={(el) => {
        box.current = el
        cardProps?.ref(el)
      }}
      onPointerEnter={cardProps?.onPointerEnter}
      onPointerLeave={cardProps?.onPointerLeave}
      className={cn(
        'absolute isolate z-30 overflow-hidden',
        !visible && 'invisible',
        !open && 'pointer-events-none',
        className,
      )}
      style={{ left: 0, top: 0, width: 0, height: 0, ...style }}
    >
      {skin}
      <div
        ref={content}
        className="absolute top-0 left-0"
        style={{ width: size.w, height: size.h }}
      >
        <div key={contentKey} className="work-content-swap size-full">
          {visible && children}
        </div>
      </div>
    </div>
  )
}

/**
 * GrowLayer in static glass: a 16px-radius card that grows out of a pill, frosted over the text
 * behind it, black-tinted in dark as the Doohickeys cards are.
 */
export function GrowCard(props: Omit<GrowLayerProps, 'skin'>) {
  return (
    <GrowLayer
      {...props}
      className={cn('group/card', props.className)}
      skin={
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 rounded-[inherit] bg-surface-1/70 backdrop-blur-xl backdrop-saturate-150"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 rounded-[inherit] glass-surface glass-card"
          />
        </>
      }
    />
  )
}

/** A soft dark shadow for paper and badges in the lab, which has no Sunlit renderer. */
export const paperShadow = tw(
  'shadow-[0_1px_1px_rgb(0_0_0/0.06),0_6px_14px_-4px_rgb(0_0_0/0.18)] dark:shadow-[0_1px_1px_rgb(0_0_0/0.4),0_8px_18px_-4px_rgb(0_0_0/0.6)]',
)
