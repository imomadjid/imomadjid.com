import { IconArrowLeft } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { play } from 'cuelume'
import { useEffect, useState } from 'react'
import type { ComponentType, CSSProperties, SVGProps } from 'react'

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
// `.smooth`; the hover's roll from the logo to "Home" on its `.bouncy`, as Scritto's bouncy preset
// rolls the Gallery's readout. Sampled into CSS `linear()` easings (cssSpring).
const settle = cssSpring(swiftui.smooth)
const roll = cssSpring(swiftui.bouncy)
const motionStyle: CSSProperties & Record<`--${string}`, string> = {
  '--settle-duration': `${settle.duration}s`,
  '--settle-ease': settle.easing,
  '--roll-duration': `${roll.duration}s`,
  '--roll-ease': roll.easing,
}
const settles = tw(
  '[transition-duration:var(--settle-duration)] [transition-timing-function:var(--settle-ease)] motion-reduce:transition-none',
)
const rolls = tw(
  'transition-[translate,opacity,filter] [transition-duration:var(--roll-duration)] [transition-timing-function:var(--roll-ease)] motion-reduce:transition-none',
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

const homeLetters = ['H', 'o', 'm', 'e']

// The logo and its label roll away on the row's hover or keyboard focus, in back mode.
const rollsAway = tw(
  'group-hover:-translate-y-2 group-hover:opacity-0 group-hover:blur-[2px] group-has-focus-visible:-translate-y-2 group-has-focus-visible:opacity-0 group-has-focus-visible:blur-[2px]',
)
// The mark rolls away by its parts (the logo's three shapes, `data-part`), one after another, left
// to right, as "Home" rolls in by its letters: each lifts and fades on the roll's spring, 30 ms
// after the one before. The lift is in the logo's own units (40 of its 68 tall, about the 8 px the
// letters travel at its 14 px), and the mark as a whole blurs as they go.
const partsRollAway = tw(
  '*:transition-[translate,opacity] *:[transition-delay:calc(var(--part,0)*30ms)] *:[transition-duration:var(--roll-duration)] *:[transition-timing-function:var(--roll-ease)] group-hover:blur-[2px] group-hover:*:-translate-y-[40px] group-hover:*:opacity-0 group-has-focus-visible:blur-[2px] group-has-focus-visible:*:-translate-y-[40px] group-has-focus-visible:*:opacity-0 motion-reduce:*:transition-none',
)
const rollsIn = tw(
  'translate-y-2 opacity-0 blur-[2px] group-hover:translate-y-0 group-hover:opacity-100 group-hover:blur-none group-has-focus-visible:translate-y-0 group-has-focus-visible:opacity-100 group-has-focus-visible:blur-none',
)
// The row's control lies over the whole row, so the arrow and the mark are all one target.
const control = tw(
  'absolute inset-0 cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4',
)

/**
 * The contents' first row, which stays as the rest swap: the page's own (About, shown as the
 * logo), or, while a doohickey is open, the way back home, the logo led by an arrow that grows in
 * beside it. Hovered or focused there, the logo rolls up and away and "Home" rolls up in after it
 * a letter at a time, as Scritto rolls text (Scritto rolls only text and numbers, so this is ours).
 * The row stays put while its control swaps under it, a link to the section or a button home, so
 * the arrow can grow in.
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
  return (
    <div
      data-current={(!back && active) || undefined}
      className={cn(
        link,
        'relative data-current:font-semibold data-current:text-neutral-950 dark:data-current:text-neutral-50',
      )}
    >
      {/* The arrow's stroke matches the logo's at rest: 9.34 of the logo's 68 units at 14 px is
          1.92 px, which is 3.3 of the arrow's 24 units at 14 px. As "Home" rolls in on hover or
          keyboard focus, it eases back to Tabler's own 2 (1.17 px), a text's weight. */}
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex shrink-0 items-center overflow-hidden transition-[width,opacity,scale]',
          settles,
          back ? 'w-5 scale-100 opacity-100' : 'w-0 scale-50 opacity-0',
        )}
      >
        <IconArrowLeft
          size={14}
          strokeWidth={2}
          className={cn(
            'shrink-0 [stroke-width:3.3] group-hover:[stroke-width:2] group-has-focus-visible:[stroke-width:2]',
            rolls,
            'transition-[stroke-width]',
          )}
        />
      </span>
      <span aria-hidden="true" className="grid items-center justify-items-start">
        {Mark ? (
          <Mark
            className={cn(
              // Drawn past its box, so its shapes aren't cut off as they roll up out of it.
              'col-start-1 row-start-1 h-3.5 w-auto overflow-visible [stroke-width:9.34] group-data-current:[stroke-width:12]',
              rolls,
              'transition-[filter,stroke-width]',
              back && partsRollAway,
            )}
          />
        ) : (
          <span className={cn('col-start-1 row-start-1', rolls, back && rollsAway)}>
            {section.label}
          </span>
        )}
        {back && (
          <span className="col-start-1 row-start-1 flex">
            {homeLetters.map((letter, index) => (
              <span
                key={letter}
                style={{ transitionDelay: `${index * 30}ms` }}
                className={cn('inline-block', rolls, rollsIn)}
              >
                {letter}
              </span>
            ))}
          </span>
        )}
      </span>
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
