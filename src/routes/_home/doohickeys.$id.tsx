import { createFileRoute, notFound } from '@tanstack/react-router'

import { doohickeyById } from '#/doohickeys/list'
import { OpenDoohickeyCode } from '#/doohickeys/open-code'
import { loadDoohickeyCode } from '#/doohickeys/open-loader'
import { siteUrl } from '#/lib/site'

// A doohickey open full screen over the homepage. The homepage's layout (src/routes/_home.tsx)
// draws it, so the page stays mounted under it and the card flies out and back
// (src/doohickeys/view.tsx); this route only names it and loads its code, which a hover or focus
// on its card preloads. Its component renders nothing: it has Start preload that code on a visit
// straight to this address (src/doohickeys/open-code.tsx).
export const Route = createFileRoute('/_home/doohickeys/$id')({
  loader: async ({ params }) => {
    const doohickey = doohickeyById(params.id)
    if (!doohickey) throw notFound()
    await loadDoohickeyCode()
    return {
      id: doohickey.id,
      name: doohickey.name,
      description: doohickey.description,
      cardAlt: doohickey.cardAlt,
    }
  },
  // Its own link preview, over the homepage's tags (the layout's head comes first, and the
  // router keeps a child's tag of the same name or property): its name, its line and its card.
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const url = `${siteUrl}doohickeys/${loaderData.id}`
    const title = `${loaderData.name} · Imo Madjid`
    const image = `${siteUrl}og/doohickeys/${loaderData.id}.jpg`
    return {
      meta: [
        { title },
        { name: 'description', content: loaderData.description },
        { property: 'og:type', content: 'article' },
        { property: 'og:url', content: url },
        { property: 'og:title', content: title },
        { property: 'og:description', content: loaderData.description },
        { property: 'og:image', content: image },
        { property: 'og:image:alt', content: loaderData.cardAlt },
        { name: 'twitter:image:alt', content: loaderData.cardAlt },
      ],
      links: [{ rel: 'canonical', href: url }],
    }
  },
  component: OpenDoohickeyCode,
})
