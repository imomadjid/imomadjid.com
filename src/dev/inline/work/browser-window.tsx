import { useLayoutEffect, useRef } from 'react'
import type { Ref } from 'react'

import type { Site } from './safari-window'

import './browser-window.css'

// The preview's Safari window, as macOS 27 draws one: glassy traffic lights, a toolbar without a
// divider, and an address field that names the host alone. The field stands in the middle of the
// window, as Safari centres it: Safari's share, new-tab and tab-overview buttons answer the three
// lights on the right, in a slot as wide as theirs. A host too long for the field fades out at its
// end rather than ending in an ellipsis. Its box and the Site type are safari-window.tsx's, and
// its box, page and lights are styled as `work-win*` in work.css; only the toolbar is its own.

/** Safari's page-menu mark: a page over two lines of text. */
function PageMenuGlyph() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeLinecap="round">
      <rect x="1.6" y="1.6" width="8.8" height="5" rx="1.4" strokeWidth="1.1" />
      <path d="M1.6 8.9h8.8M1.6 11h5.6" strokeWidth="1.1" />
    </svg>
  )
}

/** Safari's reload arrow. */
function ReloadGlyph() {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9.6 4.4A4.1 4.1 0 1 1 6.1 2.3" />
      <path d="M4.9 0.7 6.6 2.3 4.9 4" />
    </svg>
  )
}

/** Share: a tray open at the top, an arrow rising out of it. */
function ShareGlyph() {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 4.6H3.2a1 1 0 0 0-1 1v4.6a1 1 0 0 0 1 1h5.6a1 1 0 0 0 1-1V5.6a1 1 0 0 0-1-1H8" />
      <path d="M6 7.4V0.9M3.9 2.9 6 0.9l2.1 2" />
    </svg>
  )
}

/** New tab: a plus. */
function NewTabGlyph() {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    >
      <path d="M6 1.6v8.8M1.6 6h8.8" />
    </svg>
  )
}

/** Tab overview: two squares, one behind the other. */
function TabsGlyph() {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="1.2" y="3.4" width="7.4" height="7.4" rx="1.6" />
      <path d="M3.6 1.2h5.6a1.6 1.6 0 0 1 1.6 1.6v5.6" />
    </svg>
  )
}

/** The host, centred while it fits; past the field's width it starts at the left and fades out. */
function Host({ host }: { host: string | undefined }) {
  const box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => el.toggleAttribute('data-long', el.scrollWidth > el.clientWidth + 0.5)
    measure()
    // The face may arrive after the first measure, and set the host wider or narrower.
    let live = true
    void document.fonts.ready.then(() => {
      if (live) measure()
    })
    return () => {
      live = false
    }
  }, [host])
  return (
    <span ref={box} className="work-bwin-host">
      <span key={host}>{host}</span>
    </span>
  )
}

/**
 * The window, showing `current`'s page. Every site's capture stays mounted, so a change of site
 * only crossfades; the element is decorative, and whatever opens it carries the link.
 */
export function BrowserWindow<K extends string>({
  sites,
  current,
  ref,
}: {
  sites: readonly Site<K>[]
  current: K | null
  ref?: Ref<HTMLDivElement>
}) {
  const host = sites.find((site) => site.key === current)?.host
  return (
    <div ref={ref} aria-hidden="true" className="work-win">
      <div className="work-win-body">
        <div className="work-bwin-bar">
          <span className="work-win-lights">
            <i />
            <i />
            <i />
          </span>
          <span className="work-bwin-address">
            <PageMenuGlyph />
            <Host host={host} />
            <ReloadGlyph />
          </span>
          <span className="work-bwin-tools">
            <ShareGlyph />
            <NewTabGlyph />
            <TabsGlyph />
          </span>
        </div>
        <div className="work-win-page">
          {sites.map((site) => (
            <span
              key={site.key}
              className="work-win-shot"
              data-on={site.key === current || undefined}
            >
              {site.shot && (
                <>
                  <img
                    src={site.shot.light}
                    alt=""
                    draggable={false}
                    className={site.shot.dark && 'dark:hidden'}
                  />
                  {site.shot.dark && (
                    <img
                      src={site.shot.dark}
                      alt=""
                      draggable={false}
                      className="hidden dark:block"
                    />
                  )}
                </>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
