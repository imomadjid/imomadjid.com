import { createFileRoute, lazyRouteComponent, notFound } from '@tanstack/react-router'

import { doohickeyById } from '#/doohickeys/list'

// A doohickey's social card as a page, to be photographed. Nothing links to it.
export const Route = createFileRoute('/card/$id')({
  loader: ({ params }) => {
    const doohickey = doohickeyById(params.id)
    if (!doohickey) throw notFound()
    return doohickey
  },
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: lazyRouteComponent(() => import('#/doohickeys/social-card'), 'SocialCard'),
})
