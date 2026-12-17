import { useCallback, useLayoutEffect, useRef, useSyncExternalStore } from 'react'

import academy from '#/assets/about/work/academy.webp'
import docdraft from '#/assets/about/work/docdraft.webp'
import meetingAiDark from '#/assets/about/work/meeting-ai-dark.webp'
import meetingAi from '#/assets/about/work/meeting-ai.webp'

import type { Company } from './companies'
import type { Previews } from './preview-motion'

import './browser-window.css'

// The pills' browser window, as macOS 27's Safari draws one: glassy traffic lights, a toolbar
// without a divider, and an address field in the middle that names the host alone, answered on
// the right by Safari's share, new-tab and tab-overview buttons in a slot as wide as the lights.
// A host too long for the field fades out at its end rather than ending in an ellipsis. Below it,
// a capture of the top of the company's page (src/assets/about/work/NOTICE.txt). Loaded with the
// window's first use (./previews.tsx); ./preview-motion.ts places it.

type Shot = { light: string; dark?: string }

const sites: { key: Company; host: string; shot: Shot }[] = [
  { key: 'docdraft', host: 'docdraft.ai', shot: { light: docdraft } },
  { key: 'meetingAi', host: 'meeting.ai', shot: { light: meetingAi, dark: meetingAiDark } },
  { key: 'apple', host: 'developeracademy.apps.binus.ac.id', shot: { light: academy } },
]

/** Safari's page-menu mark: a page over two lines of text. */
function PageMenuGlyph() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeLinecap="round">
      <rect x="1.6" y="1.6" width="8.8" height="5" rx="1.4" strokeWidth="1.1" />
      <path d="M1.6 8.9h8.8M1.6 11h5.6" strokeWidth="1.1" />
    </svg>
  )
}

/** Safari's toolbar glyphs: reload in the field; share, new tab and tab overview beside it. */
function Glyph({ d, width = 1.1 }: { d: string; width?: number }) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  )
}

const reload = 'M9.6 4.4A4.1 4.1 0 1 1 6.1 2.3M4.9 0.7 6.6 2.3 4.9 4'
const share =
  'M4 4.6H3.2a1 1 0 0 0-1 1v4.6a1 1 0 0 0 1 1h5.6a1 1 0 0 0 1-1V5.6a1 1 0 0 0-1-1H8M6 7.4V0.9M3.9 2.9 6 0.9l2.1 2'
const newTab = 'M6 1.6v8.8M1.6 6h8.8'
const tabs =
  'M2.8 3.4h4.2a1.6 1.6 0 0 1 1.6 1.6v4.2a1.6 1.6 0 0 1-1.6 1.6H2.8a1.6 1.6 0 0 1-1.6-1.6V5a1.6 1.6 0 0 1 1.6-1.6ZM3.6 1.2h5.6a1.6 1.6 0 0 1 1.6 1.6v5.6'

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
    <span ref={box} className="work-win-host">
      <span key={host}>{host}</span>
    </span>
  )
}

/**
 * The window, showing the page of the pill it was last opened for. Every capture stays mounted, so
 * a change of site only crossfades. Decorative: the pill under it is the link.
 */
export default function BrowserWindow({ previews }: { previews: Previews }) {
  const current = useSyncExternalStore(previews.subscribe, previews.current, () => null)
  const origin = useRef<HTMLDivElement>(null)
  const place = useCallback(
    (win: HTMLDivElement) => {
      previews.attach(win, origin.current)
      return () => previews.attach(null, null)
    },
    [previews],
  )
  const host = sites.find((site) => site.key === current)?.host
  return (
    <>
      <div ref={origin} aria-hidden="true" className="absolute top-0 left-0 size-0" />
      <div ref={place} aria-hidden="true" className="work-win">
        <div className="work-win-body">
          <div className="work-win-bar">
            <span className="work-win-lights">
              <i />
              <i />
              <i />
            </span>
            <span className="work-win-address">
              <PageMenuGlyph />
              <Host host={host} />
              <Glyph d={reload} />
            </span>
            <span className="work-win-tools">
              <Glyph d={share} />
              <Glyph d={newTab} width={1.2} />
              <Glyph d={tabs} />
            </span>
          </div>
          <div className="work-win-page">
            {sites.map(({ key, shot }) => (
              <span key={key} className="work-win-shot" data-on={key === current || undefined}>
                <img
                  src={shot.light}
                  alt=""
                  width={912}
                  height={570}
                  draggable={false}
                  className={shot.dark && 'dark:hidden'}
                />
                {shot.dark && (
                  <img
                    src={shot.dark}
                    alt=""
                    width={912}
                    height={570}
                    draggable={false}
                    className="hidden dark:block"
                  />
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
