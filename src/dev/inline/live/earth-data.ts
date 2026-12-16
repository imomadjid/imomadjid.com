// The textured-earth views of Jakarta, western Java and Indonesia in public/inline-lab/map/
// (sources and licences in its NOTICE.txt), with what a zoom from one into the next needs.
// The numbers come from the build that rendered the images: regenerate rather than edit them.
//
// Every view is Web Mercator, so each is a plain rectangle of the same flat world and one
// frame of that world places all three: put each image where `earthPlace` says, coarse to
// fine, and move the frame with `earthFrame`.

/** The point the lab marks as Jakarta. Monas is a little north-west of it, at -6.1754, 106.8272. */
export const jakartaPlace = { lat: -6.2088, lon: 106.8456 }

export type EarthViewId = 'jakarta' | 'westJava' | 'indonesia'

export type EarthView = {
  id: EarthViewId
  /** File names in public/inline-lab/map/: the day view for light, the night view for dark. */
  day: string
  night: string
  /** The image's size in pixels. */
  width: number
  height: number
  /** Its edges in degrees. */
  bounds: { west: number; south: number; east: number; north: number }
  /** Where `jakartaPlace` falls, as fractions of the width and height from the top left. */
  jakarta: { x: number; y: number }
  /** The ground it spans from west to east, in kilometres. */
  kmWide: number
}

export const earthViews = {
  // The bay, the coast from Tangerang to Bekasi and the city to its southern edge: 3:2.
  jakarta: {
    id: 'jakarta',
    day: 'earth-jakarta.webp',
    night: 'earth-jakarta-night.webp',
    width: 720,
    height: 480,
    bounds: { west: 106.5156, south: -6.38374, east: 107.1756, north: -5.94628 },
    jakarta: { x: 0.5, y: 0.6 },
    kmWide: 73,
  },
  // The Sunda Strait, the south of Sumatra and Java as far east as Tegal: 3:2.
  westJava: {
    id: 'westJava',
    day: 'earth-west-java.webp',
    night: 'earth-west-java-night.webp',
    width: 1080,
    height: 720,
    bounds: { west: 103.8456, south: -8.19292, east: 109.8456, north: -4.21717 },
    jakarta: { x: 0.5, y: 0.5 },
    kmWide: 664,
  },
  // The whole archipelago, with a margin of its neighbours to fade out: 5:2. Indonesia itself
  // runs from 0.10 to 0.90 of the width and from 0.13 to 0.88 of the height.
  indonesia: {
    id: 'indonesia',
    day: 'earth-indonesia.webp',
    night: 'earth-indonesia-night.webp',
    width: 1440,
    height: 576,
    bounds: { west: 89, south: -13.912, east: 147, north: 9.11062 },
    jakarta: { x: 0.3077, y: 0.6625 },
    kmWide: 6451,
  },
} satisfies Record<EarthViewId, EarthView>

/** The views in paint order: the widest underneath, the closest on top. */
export const earthStack: EarthView[] = [
  earthViews.indonesia,
  earthViews.westJava,
  earthViews.jakarta,
]

/** A rectangle of the world: Web Mercator with the whole world 1 wide, x east and y south. */
export type EarthRect = { x: number; y: number; width: number; height: number }

/** A place in world units. */
export function earthWorld(lon: number, lat: number) {
  const radians = (lat * Math.PI) / 180
  return {
    x: (lon + 180) / 360,
    y: 0.5 - Math.log(Math.tan(Math.PI / 4 + radians / 2)) / (2 * Math.PI),
  }
}

/** The rectangle of the world a view shows. */
export function earthRect(view: EarthView): EarthRect {
  const topLeft = earthWorld(view.bounds.west, view.bounds.north)
  const bottomRight = earthWorld(view.bounds.east, view.bounds.south)
  return {
    x: topLeft.x,
    y: topLeft.y,
    width: bottomRight.x - topLeft.x,
    height: bottomRight.y - topLeft.y,
  }
}

/** Where a place falls in a frame (or in a view, through `earthRect`), as fractions from its top left. */
export function earthPoint(frame: EarthRect, lon: number, lat: number) {
  const place = earthWorld(lon, lat)
  return { x: (place.x - frame.x) / frame.width, y: (place.y - frame.y) / frame.height }
}

const jakartaRect = earthRect(earthViews.jakarta)
const indonesiaRect = earthRect(earthViews.indonesia)
/** How many times wider Indonesia's view is than Jakarta's: about 88. */
const zoomRange = indonesiaRect.width / jakartaRect.width
const mix = (from: number, to: number, t: number) => from + (to - from) * t

/**
 * The zoom at which a frame is as wide as a view: 0 for Jakarta's, about 0.49 for western
 * Java's and 1 for Indonesia's.
 */
export function earthZoomOf(view: EarthView) {
  return Math.log(earthRect(view).width / jakartaRect.width) / Math.log(zoomRange)
}

/**
 * The frame of the world to show at a zoom from 0 (Jakarta's view) to 1 (Indonesia's). The
 * width grows by ratio, as a map's zoom does, so a spring run on `zoom` looks even all the
 * way; below 0 it moves in closer on the city (down to about -0.1 before the image softens).
 *
 * `aspect` is the box's width over its height at that moment. Left out, it goes from
 * Jakarta's 3:2 to Indonesia's 5:2 by ratio, which lands exactly on both images.
 * `at` is where Jakarta sits in the box, as fractions. Left out, it goes from its place in
 * Jakarta's view to its place in Indonesia's, so both ends show their whole image; pass the
 * same point at every zoom to keep the city still on screen while the box grows around it.
 */
export function earthFrame(
  zoom: number,
  aspect?: number,
  at?: { x: number; y: number },
): EarthRect {
  const t = Math.min(1, Math.max(0, zoom))
  const width = jakartaRect.width * zoomRange ** zoom
  const ratio = aspect ?? (jakartaRect.width / jakartaRect.height) * (5 / 3) ** t
  const height = width / ratio
  const point = at ?? {
    x: mix(earthViews.jakarta.jakarta.x, earthViews.indonesia.jakarta.x, t),
    y: mix(earthViews.jakarta.jakarta.y, earthViews.indonesia.jakarta.y, t),
  }
  const city = earthWorld(jakartaPlace.lon, jakartaPlace.lat)
  return { x: city.x - point.x * width, y: city.y - point.y * height, width, height }
}

/**
 * Where a view's image goes in a box that shows `frame`, as fractions of the box (times 100
 * for percentages): position the image absolutely with these and it lines up with the others.
 */
export function earthPlace(view: EarthView, frame: EarthRect) {
  const rect = earthRect(view)
  return {
    left: (rect.x - frame.x) / frame.width,
    top: (rect.y - frame.y) / frame.height,
    width: rect.width / frame.width,
    height: rect.height / frame.height,
  }
}

/**
 * How much of a view to show over the wider ones under it: all of it while it fills a good
 * part of the frame, none once it is a small patch in the middle (its colours are close to the
 * wider view's, not the same, so a patch would show). Indonesia's is the ground and always 1.
 * Skip an image whose opacity is 0, and one that a closer, opaque image covers whole.
 */
export function earthOpacity(view: EarthView, frame: EarthRect) {
  if (view.id === 'indonesia') return 1
  const share = earthRect(view).width / frame.width
  const t = Math.min(1, Math.max(0, (share - 0.3) / (0.62 - 0.3)))
  return t * t * (3 - 2 * t)
}

/**
 * The whole world, for a globe above the widest view: one equirectangular texture (longitude
 * across from 180 W, latitude down from the north pole), graded to sit with the flat views.
 */
export const earthGlobe = {
  day: 'earth-globe.webp',
  night: 'earth-globe-night.webp',
  width: 1536,
  height: 768,
  /** Where `jakartaPlace` falls in the texture, as fractions from its top left. */
  jakarta: { u: 0.7968, v: 0.5345 },
}

/** A place in the globe's texture, as fractions from its top left. */
export function earthGlobeUv(lon: number, lat: number) {
  return { u: (lon + 180) / 360, v: (90 - lat) / 180 }
}

/**
 * The radius, in the box's units, of a globe whose middle is at the scale of a box `boxWidth`
 * wide showing `frame`: hand over between the flat map and a globe turned to the frame's
 * middle at this size and the land holds still under the crossfade. For Indonesia's view it
 * is about 0.99 of the box's width, so the globe is twice as wide as the map. Only near the
 * equator: this far south of it the two projections differ by under a hundredth.
 */
export function earthGlobeRadius(frame: EarthRect, boxWidth: number) {
  return boxWidth / (frame.width * 2 * Math.PI)
}
