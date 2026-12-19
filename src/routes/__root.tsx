import { TanStackDevtools } from '@tanstack/react-devtools'
import { HeadContent, Link, ScriptOnce, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { BrowserEscape } from '#/components/browser-escape'
import { PICK_SCRIPT } from '#/doohickeys/model-picker/pick-script'
import { overlayLayerId } from '#/lib/dialog-layer'
import { ShapeProvider } from '#/lib/shape-context'
import { startSounds } from '#/lib/sound'
import { SurfaceProvider } from '#/lib/surface-context'
import { textLinkClass } from '#/lib/text-link'
import { THEME_SCRIPT } from '#/lib/theme'
import { cn } from '#/lib/utils'

import appCss from '#/styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      // The site draws its own dark theme, so Safari's Adaptive Dark Mode leaves it alone.
      { name: 'color-scheme', content: 'light dark' },
      { title: 'Imo Madjid' },
      // The dev site, a copy of production, stays out of search results.
      ...(import.meta.env.DEV_TOOLS ? [{ name: 'robots', content: 'noindex' }] : []),
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      {
        rel: 'preload',
        href: '/fonts/allo/AlloVariableFriendly.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon.png' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-base font-normal">This page doesn’t exist.</h1>
      <Link to="/" className={cn('text-sm', textLinkClass)}>
        Back to the homepage
      </Link>
    </main>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  useEffect(startSounds, [])
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets the theme before the first paint. Rendered on the server only, it removes itself
            once it has run, so the client has nothing to hydrate against. */}
        <ScriptOnce>{THEME_SCRIPT}</ScriptOnce>
        {/* Hides the model picker's prerendered pill until hydration when a pick is kept. */}
        <ScriptOnce>{PICK_SCRIPT}</ScriptOnce>
        <HeadContent />
      </head>
      <body className="bg-surface-1 text-neutral-950 dark:text-neutral-50">
        {/* The See more overlay portals here, so on touch screens its photos lie first in the
            page's flow (src/lib/dialog-layer.ts). */}
        <div id={overlayLayerId} className="contents" />
        {/* Site-wide FF corner style. */}
        <ShapeProvider defaultShape="pill">
          <SurfaceProvider value={1}>
            {children}
            <BrowserEscape />
          </SurfaceProvider>
        </ShapeProvider>
        <TanStackDevtools
          config={{ position: 'bottom-right' }}
          plugins={[{ name: 'Tanstack Router', render: <TanStackRouterDevtoolsPanel /> }]}
        />
        <Scripts />
      </body>
    </html>
  )
}
