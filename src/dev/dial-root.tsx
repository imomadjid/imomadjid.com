import { DialRoot } from 'dialkit'
import { useSyncExternalStore } from 'react'

import { useTheme } from '#/lib/theme'

import dialkitCss from 'dialkit/styles.css?url'

/** The address flag that brings DialKit's panel up, kept for the tab once seen. */
const flag = 'dials'

const noChange = () => () => {}

/**
 * Whether this tab asked for the panel: `?dials` in the address, remembered for the tab
 * (`sessionStorage`), so moving between pages keeps it. Never on the server or while hydrating.
 */
function useDialsWanted() {
  return useSyncExternalStore(
    noChange,
    () => {
      try {
        if (new URLSearchParams(location.search).has(flag)) sessionStorage.setItem(flag, '1')
        return sessionStorage.getItem(flag) === '1'
      } catch {
        return false
      }
    },
    () => false,
  )
}

/**
 * DialKit's panel and its styles, for every panel on the homepage (the Gallery's "See more close",
 * the model picker's wheels): only on the dev tools, and only when the address asks for it
 * (`?dials`). dev.imomadjid.com is a production build, so it asks for it. Whenever its panel is up,
 * DialKit snapshots the whole page for its version gallery, which it has no way to turn off; on the
 * model picker's page that held the main thread for over a second on the first open and the first
 * scroll, so a visitor following a shared dev link gets no panel. The panels' values, kept in
 * `localStorage`, still apply without it.
 */
export function DevDialRoot() {
  const theme = useTheme()
  if (!useDialsWanted()) return null
  return (
    <>
      <link rel="stylesheet" href={dialkitCss} precedence="default" />
      <DialRoot theme={theme} defaultOpen={false} productionEnabled />
    </>
  )
}
