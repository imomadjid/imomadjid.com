import { IconArrowLeft } from '@tabler/icons-react'
import { Link, useNavigate } from '@tanstack/react-router'
import { play } from 'cuelume'
import { useEffect, useState } from 'react'
import type { ComponentType, CSSProperties, MouseEvent, SVGProps } from 'react'

import { closeDoohickey } from '#/lib/doohickey-close'
import { doohickeys } from '#/lib/doohickeys'
import { cssSpring } from '#/lib/flight-springs'
import {
  branch,
  branchLine,
  doohickeyRow,
  indent,
  rowHeight,
  rowMotionStyle,
  sectionRow,
} from '#/lib/toc-swap'
import { swiftui } from '#/lib/transition'
import { tw } from '#/lib/tw'
import { cn } from '#/lib/utils'

/**
 * A section of the page: `id` is its element's id, `label` its name in the contents. A `mark`
 * shows in place of the label, which screen readers still announce.
 */
export type PageSection = {
  id: string
  label: string
  mark?: ComponentType<SVGProps<SVGSVGElement>>
}

/**
 * Where the reading line sits in the viewport. It holds the middle, where a section that has
 * crossed it fills most of the screen, but within half a screen of either end of the page it
 * slides to that edge with the scroll: the top of the page always reads the first section and
 * the bottom the last, even one too short to scroll up to the middle. A page that scrolls less
 * than a screen sweeps it evenly from edge to edge.
 */
function readingLine(scrolled: number, scrollable: number, height: number) {
  const half = height / 2
  const remaining = scrollable - scrolled
  if (scrollable < height) return (height * scrolled) / scrollable
  if (scrolled < half) return scrolled
  if (remaining < half) return height - remaining
  return half
}

/**
 * The section being read: the last one whose top has passed the reading line. It depends only
 * on the scroll position, so it never trusts a stale address. A page that doesn't scroll shows
 * every section at once, so there it is the one the address names.
 */
function readActive(sections: readonly PageSection[]) {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight
  if (scrollable <= 1) {
    return sections.find(({ id }) => location.hash === `#${id}`)?.id ?? sections[0]?.id
  }
  const scrolled = Math.min(scrollable, Math.max(0, window.scrollY))
  const point = readingLine(scrolled, scrollable, window.innerHeight)
  let active = sections[0]?.id
  for (const { id } of sections) {
    const top = document.getElementById(id)?.getBoundingClientRect().top
    if (top !== undefined && top <= point) active = id
  }
  return active
}

/**
 * Follows a section link through the router once the page has hydrated (before that it is a plain
 * anchor). A plain hash jump leaves a history entry without the router's key, which it then makes
 * up afresh each time it reads the entry, so the page's scroll saved under one key was never found
 * under the next: going Back to it from a doohickey scrolled to the section's top instead of where
 * the page had been. The router's entry keeps its key, and the router scrolls to the section (the
 * page's `scroll-behavior` glides it there). A modified click is left to the browser.
 */
function useSectionLink() {
  const navigate = useNavigate()
  return (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return
    event.preventDefault()
    // The router does nothing for the address it is at, where a plain anchor scrolls back to it.
    if (location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView()
    else void navigate({ to: '/', hash: id, hashScrollIntoView: true })
  }
}

function useActiveSection(sections: readonly PageSection[]) {
  const [active, setActive] = useState<string | undefined>(sections[0]?.id)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setActive(readActive(sections))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const listeners = new AbortController()
    const options = { passive: true, signal: listeners.signal }
    window.addEventListener('scroll', schedule, options)
    window.addEventListener('resize', schedule, options)
    window.addEventListener('hashchange', schedule, options)
    schedule()
    return () => {
      listeners.abort()
      cancelAnimationFrame(frame)
    }
  }, [sections])

  return active
}

// As the contents wear their links: muted, darkening on hover, the current one semibold (marked by
// `aria-current`: `true` for the section being read, `page` for the open doohickey, which the
// router's Link marks).
const link = tw(
  'group inline-flex min-h-8 items-center text-neutral-400 transition-[color,font-weight] duration-300 hover:text-neutral-950 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:text-neutral-950 aria-[current=true]:font-semibold aria-[current=true]:text-neutral-950 motion-reduce:transition-none dark:text-neutral-600 dark:hover:text-neutral-50 dark:aria-[current=page]:text-neutral-50 dark:aria-[current=true]:text-neutral-50',
)

// The motion of the contents' own changes: the list's height and the back arrow on SwiftUI's
// `.smooth`, sampled into a CSS `linear()` easing (cssSpring).
const settle = cssSpring(swiftui.smooth)
const motionStyle: CSSProperties & Record<`--${string}`, string> = {
  '--settle-duration': `${settle.duration}s`,
  '--settle-ease': settle.easing,
}
const settles = tw(
  '[transition-duration:var(--settle-duration)] [transition-timing-function:var(--settle-ease)] motion-reduce:transition-none',
)

// The rows under the first, each placed by its own `translate` (src/lib/toc-swap.ts): the move on
// the contents' `.smooth`, the fade and blur over 240 ms.
const row = tw(
  'absolute top-0 left-0 w-max [transition-property:translate,opacity,filter] [transition-duration:var(--settle-duration),240ms,240ms] [transition-timing-function:var(--settle-ease),ease-out,ease-out] motion-reduce:transition-none',
)
// The doohickeys' faint branches off the Doohickeys row: one line down from under it, turning into
// each name (`branch` in src/lib/toc-swap.ts), each a path of its own that draws itself in and out.
const branches = tw(
  'pointer-events-none absolute top-0 left-0 overflow-visible fill-none stroke-neutral-300 dark:stroke-neutral-700',
)

// The row's control lies over the whole row, so the arrow and the mark are all one target.
const control = tw(
  'absolute inset-0 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4',
)

/**
 * The contents' first row, which stays as the rest swap: the page's own (About, shown as the
 * logo), or, while a doohickey is open, the way back home, the logo led by an arrow that grows in
 * beside it. The row stays put while its control swaps under it, a link to the section or a button
 * home, so the arrow can grow in.
 */
function FirstRow({
  section,
  active,
  back,
}: {
  section: PageSection
  active: boolean
  back: boolean
}) {
  const Mark = section.mark
  const toSection = useSectionLink()
  return (
    <div
      data-current={(!back && active) || undefined}
      className={cn(
        link,
        'relative data-current:font-semibold data-current:text-neutral-950 dark:data-current:text-neutral-50',
      )}
    >
      {/* The arrow's stroke matches the logo's: 9.34 of the logo's 68 units at 14 px is 1.92 px,
          which is 3.3 of the arrow's 24 units at 14 px. */}
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex shrink-0 items-center overflow-hidden transition-[width,opacity,scale]',
          settles,
          back ? 'w-5 scale-100 opacity-100' : 'w-0 scale-50 opacity-0',
        )}
      >
        <IconArrowLeft size={14} strokeWidth={3.3} className="shrink-0" />
      </span>
      {Mark ? (
        <Mark
          aria-hidden="true"
          className="h-3.5 w-auto [stroke-width:9.34] transition-[stroke-width] group-data-current:[stroke-width:12]"
        />
      ) : (
        <span aria-hidden="true">{section.label}</span>
      )}
      {back ? (
        <button
          type="button"
          aria-label="Home"
          data-cuelume-close
          onClick={closeDoohickey}
          className={control}
        />
      ) : (
        <a
          href={`#${section.id}`}
          onClick={(event) => toSection(event, section.id)}
          aria-label={section.label}
          aria-current={active ? 'true' : undefined}
          className={control}
        />
      )}
    </div>
  )
}

/**
 * Contents of the page, fixed to its left edge on wide viewports. The links are plain anchors,
 * so they work before hydration; `aria-current` marks the section being read.
 *
 * While a doohickey is open (`openId`, from the address) they are its contents: the first row
 * stays, turning into the way home, the Doohickeys row (`doohickeySection`) rises under it with
 * everything below it, the rows there fading into the doohickeys, hung off it on faint branches,
 * as the rows above fade (src/lib/toc-swap.ts
 * sets out the choreography), the list's height following the rows, so the contents, centred,
 * settle to their new middle. Picking a doohickey replaces the address, as a
 * step does. They rise above the open view (z-45 over its z-40) while it is there, from the
 * address on the server or the `data-doohickey-layer` the flight sets until the view has gone,
 * and are unlit by the Sunlit light meanwhile; the wall is covered then.
 */
export function TableOfContents({
  sections,
  openId = null,
  doohickeySection,
  enter = true,
}: {
  sections: readonly PageSection[]
  openId?: string | null
  /** The section the doohickeys belong to, which their contents hang from. */
  doohickeySection?: string
  /** False for a visit straight to a doohickey: its contents show at once, with its open card. */
  enter?: boolean
}) {
  const active = useActiveSection(sections)
  const toSection = useSectionLink()
  // One section is the whole page, with nowhere to go.
  if (sections.length < 2) return null

  const [first, ...rest] = sections
  const open = openId !== null
  const openIndex = doohickeys.findIndex((item) => item.id === openId)
  // The row the doohickeys hang from (src/lib/toc-swap.ts).
  const hinge = rest.findIndex((section) => section.id === doohickeySection)
  const rows = open ? doohickeys.length + 1 : rest.length

  return (
    <nav
      aria-label={open ? 'Doohickeys' : 'On this page'}
      // The postmark footer's pile measures the contents' foot to stop under it.
      data-table-of-contents
      data-raised={open || undefined}
      style={motionStyle}
      className="fixed top-1/2 left-8 z-10 hidden -translate-y-1/2 data-raised:z-45 lg:block [[data-doohickey-layer]_&]:z-45"
    >
      {/* Last, once the page's own words are in (src/routes/_home.tsx counts its slots). */}
      <div className={cn('text-sm', enter && 'animate-enter [--enter-index:10]')}>
        <FirstRow section={first} active={active === first.id} back={open} />
        <div
          className={cn('relative transition-[height]', settles)}
          style={{ height: rows * rowHeight }}
        >
          {rest.map(({ id, label }, index) => {
            // The Doohickeys row stays, as the open doohickey's heading, not a link.
            const heading = open && index === hinge
            const shown = !open || heading
            return (
              <div
                key={id}
                inert={!shown || heading}
                aria-hidden={heading || undefined}
                className={row}
                style={rowMotionStyle(sectionRow(index, hinge, open))}
              >
                <a
                  href={`#${id}`}
                  onClick={(event) => toSection(event, id)}
                  aria-current={!open && active === id ? 'true' : undefined}
                  className={link}
                >
                  {label}
                </a>
              </div>
            )
          })}
          <div
            aria-hidden="true"
            className={row}
            style={rowMotionStyle(branchLine(doohickeys.length, hinge, open))}
          >
            <svg width={16} height={doohickeys.length * rowHeight} className={branches}>
              {doohickeys.map(({ id }, index) => {
                const { d, length, duration, delay } = branch(index, doohickeys.length, open)
                return (
                  <path
                    key={id}
                    d={d}
                    strokeDasharray={`${length} ${length}`}
                    strokeDashoffset={open ? 0 : length}
                    className="transition-[stroke-dashoffset] ease-linear motion-reduce:transition-none"
                    style={{ transitionDuration: `${duration}ms`, transitionDelay: `${delay}ms` }}
                  />
                )
              })}
            </svg>
          </div>
          {/* The branch line is a hard edge: a doohickey sliding in comes out from behind it. */}
          <ol
            aria-label="Doohickeys"
            inert={!open}
            className="[clip-path:inset(-100vh_-100vw_-100vh_5px)]"
          >
            {doohickeys.map(({ id, name }, index) => (
              <li
                key={id}
                className={row}
                style={rowMotionStyle(doohickeyRow(index, doohickeys.length, hinge, open))}
              >
                <Link
                  to="/doohickeys/$id"
                  params={{ id }}
                  replace
                  resetScroll={false}
                  onClick={() => {
                    if (index === openIndex) return
                    play('select', {
                      emphasis: 'subtle',
                      direction: index > openIndex ? 'forward' : 'back',
                    })
                  }}
                  className={link}
                  style={{ paddingLeft: indent }}
                >
                  {name}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </nav>
  )
}
