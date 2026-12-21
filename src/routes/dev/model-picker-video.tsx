import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'

export const Route = createFileRoute('/dev/model-picker-video')({
  head: import.meta.env.DEV_TOOLS
    ? () => ({ meta: [{ title: 'Model picker video · Dev playground' }] })
    : undefined,
  component: import.meta.env.DEV_TOOLS
    ? lazyRouteComponent(
        () => import('#/dev/model-picker-video-fixture'),
        'ModelPickerVideoFixture',
      )
    : () => null,
})
