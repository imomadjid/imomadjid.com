// Jakarta, where Imo lives, as the About section's intro marks it: its place on the globe, its
// clock, and whether the sun is down there.

/** The point the globe marks as Jakarta. Monas is a little north-west of it. */
export const jakartaPlace = { lat: -6.2088, lon: 106.8456 }

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Jakarta's time at `now`, as `14:32`. */
export function jakartaClock(now: Date) {
  const parts = clock.formatToParts(now)
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'
  return `${read('hour')}:${read('minute')}`
}

/** Whether the sun is down over Jakarta at `now`. */
export function nightInJakarta(now: Date) {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((now.getTime() - start) / 86_400_000)
  const sunLat = 23.44 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365)
  const sunLon = (12 - now.getUTCHours() - now.getUTCMinutes() / 60) * 15
  const r = Math.PI / 180
  const height =
    Math.sin(jakartaPlace.lat * r) * Math.sin(sunLat * r) +
    Math.cos(jakartaPlace.lat * r) *
      Math.cos(sunLat * r) *
      Math.cos((jakartaPlace.lon - sunLon) * r)
  return height < 0
}
