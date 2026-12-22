import { getRouteApi } from '@tanstack/react-router'

import { SocialCard } from './social-card'

const route = getRouteApi('/card/$id')

export function SocialCardPage() {
  return <SocialCard doohickey={route.useLoaderData()} />
}
