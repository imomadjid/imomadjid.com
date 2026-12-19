import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/dev/model-picker-trace')({
  head: import.meta.env.DEV_TOOLS
    ? () => ({ meta: [{ title: 'Model picker trace · Dev playground' }] })
    : undefined,
  component: import.meta.env.DEV_TOOLS
    ? lazyRouteComponent(
        () => import('#/dev/model-picker-trace-fixture'),
        'ModelPickerTraceFixture',
      )
    : () => null,
})
