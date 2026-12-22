import { useRouter } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { ComponentType, PointerEvent, RefObject } from 'react'

import { PreviewMedia } from '#/components/project-preview-media'
import type { ProjectPreview } from '#/components/project-preview-media'
import { figuresClass } from '#/lib/figures'
import { onPageCover, pageCovered } from '#/lib/page-cover'
import { cn } from '#/lib/utils'

/**
 * A project's icon before its title: its own icon file (`pixelated` for pixel art, scaled up
 * crisp), or a mark drawn in the title's colour.
 */
export type ProjectIcon =
  | { kind: 'file'; src: string; pixelated?: boolean }
  | { kind: 'mark'; Mark: ComponentType<{ className?: string }> }

export type Project = {
  name: string
  description: string
  /** The year the repository was created. */
  year: number
  /** The live site where there is one, otherwise the repository. */
  href: string
  /** What the hover preview shows; without one the box stays a plain placeholder. */
  preview?: ProjectPreview
  icon?: ProjectIcon
}

// An open doohickey covers the page from its address on: on a direct visit its view lands, and
// marks the page covered, only after the list has already reported near.
const underDoohickey = () => pageCovered() || location.pathname.startsWith('/doohickeys/')

// As an app list's icons are: a column of its own beside the title and description.
const iconClass = 'size-8 shrink-0'

function ProjectIconView({ icon }: { icon: ProjectIcon }) {
  if (icon.kind === 'mark') return <icon.Mark className={iconClass} />
  // Pixel art is scaled up crisp, whole pixels at 32 px: twice its 16.
  return (
    <img
      src={icon.src}
      alt=""
      width={32}
      height={32}
      decoding="async"
      className={cn(iconClass, 'object-contain', icon.pixelated && '[image-rendering:pixelated]')}
    />
  )
}

type Preview = {
  index: number
  x: number
  y: number
  /** Where the box would sit for each row (its y there), for the media's counter-motion. */
  rowYs: number[]
  /** False after the pointer leaves: the box fades out where it last was. */
  shown: boolean
  /** True for the first frame of a visit, so the box fades in in place instead of flying. */
  fresh: boolean
}

// Space between the end of a title and the preview, in px.
const titleGap = 12
// The preview keeps this far from the viewport's right edge, in px.
const viewportMargin = 16

function ProjectRow({
  project,
  index,
  muted,
  titleRef,
  onEnter,
  onBlur,
}: {
  project: Project
  index: number
  muted: boolean
  titleRef: (element: HTMLSpanElement | null) => void
  /** `keyboard` marks focus that shows a ring, which a tap's doesn't. */
  onEnter: (index: number, keyboard?: boolean) => void
  onBlur: (next: EventTarget | null) => void
}) {
  return (
    <li>
      <a
        href={project.href}
        onPointerEnter={(event: PointerEvent) => {
          // A tap navigates; there is nothing to preview first.
          if (event.pointerType !== 'touch') onEnter(index)
        }}
        onFocus={(event) => onEnter(index, event.currentTarget.matches(':focus-visible'))}
        onBlur={(event) => onBlur(event.relatedTarget)}
        className="flex items-start gap-3.5 rounded-lg py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        {/* The icon's own column, so the title and description keep one left edge. Most icons
            carry their own colours, so every one mutes by fading rather than by colour. */}
        {project.icon && (
          <span
            className={cn(
              'flex text-neutral-900 transition-opacity duration-200 motion-reduce:transition-none dark:text-neutral-100',
              muted && 'opacity-40',
            )}
          >
            <ProjectIconView icon={project.icon} />
          </span>
        )}
        <span className="block min-w-0 flex-1">
          <span className="flex items-start justify-between gap-6">
            <span
              className={cn(
                'font-medium transition-colors duration-200 motion-reduce:transition-none',
                muted
                  ? 'text-neutral-400 dark:text-neutral-600'
                  : 'text-neutral-900 dark:text-neutral-100',
              )}
            >
              {/* Measured for the preview: leading-none makes its box the text's own top and
                  bottom, so the preview lines up with the letters, not the line's leading. */}
              <span ref={titleRef} className="inline-block leading-none">
                {project.name}
              </span>
            </span>
            {/* Allo's open figures (ss03), slashed zero, and tabular figures. A size below the
                title, in a line box as tall as the title's: Allo centers its line box on cap
                height, and the figures are cap height, so they center on the title's first line. */}
            <span
              className={cn(
                figuresClass,
                'text-xs leading-6 transition-colors duration-200 motion-reduce:transition-none',
                muted ? 'text-neutral-300 dark:text-neutral-700' : 'text-neutral-500',
              )}
            >
              {project.year}
            </span>
          </span>
          <span
            className={cn(
              'mt-0.5 block text-sm leading-relaxed transition-colors duration-200 motion-reduce:transition-none',
              muted
                ? 'text-neutral-400 dark:text-neutral-600'
                : 'text-neutral-600 dark:text-neutral-400',
            )}
          >
            {project.description}
          </span>
        </span>
      </a>
    </li>
  )
}

/**
 * Whether the preview's media are mounted, and a way to mount them for keyboard focus. They mount
 * once, where the preview can show: the list near the viewport with a pointer that hovers, so
 * posters are ready by the first hover, or a row focused from the keyboard. Never under an open
 * doohickey. Videos load only when played.
 */
function useMediaMount(listRef: RefObject<HTMLDivElement | null>) {
  const [mounted, setMounted] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const hover = matchMedia('(any-hover: hover)')
    let near = false
    const mount = () => {
      if (near && hover.matches && !underDoohickey()) setMounted(true)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        near = true
        observer.disconnect()
        mount()
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(list)
    hover.addEventListener('change', mount)
    const unsubscribeCover = onPageCover(mount)
    // A doohickey left before its view ever covered the page changes only the address.
    const unsubscribeRoute = router.subscribe('onResolved', mount)
    return () => {
      observer.disconnect()
      hover.removeEventListener('change', mount)
      unsubscribeCover()
      unsubscribeRoute()
    }
  }, [listRef, router])

  const mountForKeyboard = () => {
    if (!underDoohickey()) setMounted(true)
  }

  return [mounted, mountForKeyboard] as const
}

/**
 * Projects with one shared 16:9 preview that flies to the row being read. It sits just after the
 * title, its bottom on the title's text bottom, so it rises over the rows above and leaves the
 * row's description readable. The other rows mute while one is active. Keyboard focus drives it
 * the same way, and a soft tick marks each row the reader lands on, entering the list included,
 * pitched up when moving up the list.
 */
export function ProjectList({ projects }: { projects: readonly Project[] }) {
  const listRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const titleRefs = useRef<(HTMLSpanElement | null)[]>([])
  const [preview, setPreview] = useState<Preview | null>(null)
  const [mediaReady, mountForKeyboard] = useMediaMount(listRef)

  const enter = (index: number, keyboard = false) => {
    if (keyboard) mountForKeyboard()
    const list = listRef.current?.getBoundingClientRect()
    const title = titleRefs.current[index]?.getBoundingClientRect()
    const box = boxRef.current
    if (!list || !title || !box) return

    const width = box.offsetWidth
    const height = box.offsetHeight

    const maxX = window.innerWidth - viewportMargin - width - list.left
    const x = Math.max(0, Math.min(title.right - list.left + titleGap, maxX))
    // The box's bottom sits on the title's text bottom, so the row's description stays readable.
    // Every row's spot is measured too: each row's media is parked at its own row's spot, so it
    // holds still on the page while the box slides past it.
    const rowYs = titleRefs.current.map(
      (element) => (element?.getBoundingClientRect().bottom ?? title.bottom) - list.top - height,
    )
    const y = title.bottom - list.top - height
    setPreview({ index, x, y, rowYs, shown: true, fresh: !preview?.shown })
  }

  const leave = () => setPreview((current) => current && { ...current, shown: false })

  const active = preview?.shown ? preview.index : null

  return (
    <div ref={listRef} onPointerLeave={leave} className="relative">
      <ul className="flex flex-col">
        {projects.map((project, index) => (
          <ProjectRow
            key={project.href}
            project={project}
            index={index}
            muted={active !== null && active !== index}
            titleRef={(element) => {
              titleRefs.current[index] = element
            }}
            onEnter={enter}
            onBlur={(next) => {
              // Focus moving to another row keeps the preview, which flies there instead.
              if (next instanceof Node && listRef.current?.contains(next)) return
              leave()
            }}
          />
        ))}
      </ul>
      {/* The preview. It stays mounted, hidden, so it can be measured before its first visit. */}
      <div
        ref={boxRef}
        aria-hidden="true"
        style={{ transform: `translate(${preview?.x ?? 0}px, ${preview?.y ?? 0}px)` }}
        className={cn(
          'pointer-events-none absolute top-0 left-0 z-10 aspect-video w-[32rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-neutral-200 shadow-lg ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-neutral-800',
          // Without media (a tap, on a pointer that can't hover) the box would be a blank card.
          preview?.shown && mediaReady ? 'opacity-100' : 'opacity-0',
          preview?.fresh || !preview?.shown
            ? 'transition-opacity duration-150'
            : 'transition-[opacity,transform] duration-300 motion-reduce:transition-opacity',
        )}
      >
        {/* The last row's media stays while the box fades out; only the active row's plays. */}
        {mediaReady && (
          <PreviewMedia
            previews={projects.map((project) => project.preview)}
            shown={preview?.index ?? null}
            playing={active}
            offsets={preview?.rowYs.map((rowY) => rowY - preview.y) ?? []}
            instant={preview === null || preview.fresh || !preview.shown}
          />
        )}
      </div>
    </div>
  )
}
