import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/dev/inline')({
  head: import.meta.env.DEV_TOOLS
    ? () => ({ meta: [{ title: 'Inline lab · Dev playground' }] })
    : undefined,
  component: import.meta.env.DEV_TOOLS
    ? lazyRouteComponent(() => import('#/dev/inline-fixture'), 'InlineFixture')
    : () => null,
})
