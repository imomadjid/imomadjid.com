import type { PostmarkPlace } from '#/postmarks/kit'
import places from '#/postmarks/places.json'
import regionOutlines from '#/postmarks/region-outlines.json'

// Where the prototype wall's made-up visitors come from, and how often: mostly Depok and the
// rest of Indonesia, then the places the pilot drew for. Each place's map outline is its region's
// (tools/postmarks/region-outlines.ts), as the ledger draws a real visitor's.

// A rounded blob standing in for a map outline: the last fallback for a place nobody has drawn
// and OpenStreetMap has no boundary for.
export const placeholderOutline =
  'M50 6C71 6 92 20 94 42C96 62 84 80 66 90C52 97 34 96 21 86C8 76 4 58 8 42C12 22 30 6 50 6Z'

/** The key a region's outline is kept under. */
export const regionKey = ({ countryCode, region }: PostmarkPlace) => `${countryCode}:${region}`

const outlines: Record<string, string> = regionOutlines
const withRegionOutline = (place: PostmarkPlace): PostmarkPlace => ({
  ...place,
  outline: outlines[regionKey(place)] ?? placeholderOutline,
})

const extra = (
  key: string,
  name: string,
  region: string,
  country: string,
  countryCode: string,
): PostmarkPlace => withRegionOutline({ key, name, region, country, countryCode, outline: '' })

const known: PostmarkPlace[] = places
const find = (key: string) => {
  const place = known.find((candidate) => candidate.key === key)
  if (!place) throw new Error(`No place ${key}`)
  return withRegionOutline(place)
}

export const visitorPlaces: { place: PostmarkPlace; weight: number }[] = [
  { place: find('depok'), weight: 24 },
  { place: find('jakarta-barat'), weight: 9 },
  { place: extra('jakarta-selatan', 'South Jakarta', 'Jakarta', 'Indonesia', 'ID'), weight: 7 },
  { place: find('bandung'), weight: 6 },
  { place: extra('bogor', 'Bogor', 'West Java', 'Indonesia', 'ID'), weight: 4 },
  { place: find('yogyakarta'), weight: 3 },
  { place: find('singapore'), weight: 5 },
  { place: find('san-francisco'), weight: 6 },
  { place: extra('los-angeles', 'Los Angeles', 'California', 'United States', 'US'), weight: 3 },
  { place: extra('brooklyn', 'Brooklyn', 'New York', 'United States', 'US'), weight: 3 },
  { place: extra('austin', 'Austin', 'Texas', 'United States', 'US'), weight: 2 },
  { place: extra('baltimore', 'Baltimore', 'Maryland', 'United States', 'US'), weight: 1 },
  { place: find('shibuya'), weight: 3 },
  { place: extra('kyoto', 'Kyoto', 'Kyoto', 'Japan', 'JP'), weight: 1 },
  { place: find('london'), weight: 3 },
]
