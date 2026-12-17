import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/dev/about-parts')({
  head: import.meta.env.DEV_TOOLS
    ? () => ({ meta: [{ title: 'About parts · Dev playground' }] })
    : undefined,
  component: import.meta.env.DEV_TOOLS
    ? lazyRouteComponent(() => import('#/dev/about-parts-fixture'), 'AboutPartsFixture')
    : () => null,
})
