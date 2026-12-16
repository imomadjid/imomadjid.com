import type { Ref } from 'react'

// A small Safari window as macOS 27 draws one: glassy traffic lights, a toolbar without a divider,
// and an address field that names the host alone. Sized for a preview that floats by a link; the
// lights, the field and the corners keep the real window's proportions at 0.62 scale.

/** The window's box, toolbar included, in CSS px. `work.css` sets the same numbers. */
export const WINDOW = { w: 304, h: 222 }

export type Shot = { light: string; dark?: string }

export type Site<K extends string> = {
  key: K
  /** What the address field shows: the host, as Safari shortens an address. */
  host: string
  /** A capture of the page's top at 16:10, or none yet. */
  shot: Shot | null
}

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

/** A page not captured yet: the bones of one, in greys. */
function BlankPage() {
  return (
    <span className="work-win-blank">
      <span className="work-win-blank-nav">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="work-win-blank-hero">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="work-win-blank-figure" />
    </span>
  )
}

/**
 * The window, showing `current`'s page. Every site's capture stays mounted, so a change of site
 * only crossfades; the element is decorative, and whatever opens it carries the link.
 */
export function SafariWindow<K extends string>({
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
        <div className="work-win-bar">
          <span className="work-win-lights">
            <i />
            <i />
            <i />
          </span>
          <span className="work-win-address">
            <PageMenuGlyph />
            <span key={host} className="work-win-host">
              {host}
            </span>
            <ReloadGlyph />
          </span>
        </div>
        <div className="work-win-page">
          {sites.map((site) => (
            <span
              key={site.key}
              className="work-win-shot"
              data-on={site.key === current || undefined}
            >
              {site.shot ? (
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
              ) : (
                <BlankPage />
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
