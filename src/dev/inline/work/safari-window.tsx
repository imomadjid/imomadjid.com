// The small Safari window's box and what it shows (browser-window.tsx draws it): sized for a
// preview that floats by a link, keeping the real window's proportions at 0.62 scale.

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
