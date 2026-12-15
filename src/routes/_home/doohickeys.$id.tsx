import { createFileRoute, notFound } from '@tanstack/react-router'

import { loadDoohickeyView } from '#/components/doohickey-view-loader'
import { doohickeyById } from '#/lib/doohickeys'

// A doohickey open full screen over the homepage. The homepage's layout (src/routes/_home.tsx)
// draws it, so the page stays mounted under it and the card flies out and back
// (src/components/doohickey-view.tsx); this route only names it and loads the view's code, which
// a hover or focus on its card preloads.
export const Route = createFileRoute('/_home/doohickeys/$id')({
  loader: async ({ params }) => {
    const doohickey = doohickeyById(params.id)
    if (!doohickey) throw notFound()
    await loadDoohickeyView()
    return { name: doohickey.name }
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: `${loaderData.name} · Imo Madjid` }] : [],
  }),
})
