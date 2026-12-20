import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/dev/writing-blocks')({
  head: import.meta.env.DEV_TOOLS
    ? () => ({ meta: [{ title: 'Writing blocks · Dev playground' }] })
    : undefined,
  component: import.meta.env.DEV_TOOLS
    ? lazyRouteComponent(() => import('#/dev/writing-blocks-fixture'), 'WritingBlocksFixture')
    : () => null,
})
