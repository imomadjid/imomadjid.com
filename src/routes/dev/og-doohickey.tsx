import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/dev/og-doohickey')({
  head: import.meta.env.DEV_TOOLS
    ? () => ({ meta: [{ title: 'Doohickey social card · Dev playground' }] })
    : undefined,
  component: import.meta.env.DEV_TOOLS
    ? lazyRouteComponent(() => import('#/dev/og-doohickey-fixture'), 'OgDoohickeyFixture')
    : () => null,
})
