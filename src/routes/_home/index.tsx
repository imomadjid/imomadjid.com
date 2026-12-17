import { createFileRoute } from '@tanstack/react-router'

import { siteUrl } from '#/lib/site'

// The homepage itself: everything is in its layout (src/routes/_home.tsx), which an open doohickey
// shares, so the homepage's canonical is here. The Worker also answers on workers.dev; the
// canonical keeps search results on the domain.
export const Route = createFileRoute('/_home/')({
  head: () => ({ links: [{ rel: 'canonical', href: siteUrl }] }),
})
