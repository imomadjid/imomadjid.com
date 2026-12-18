import { springOf } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'

// The device between “Apple” and “ecosystem”: an iPhone 18 Pro, an iPhone Duo (closed), an iPad
// Pro and a MacBook Pro, in turn. Each is the same seven rounded boxes (base, scoop, frame,
// hinge, bezel, screen, cutout) shaped to proportions measured off Apple's product images, with
// that device's default wallpaper on its screen. A device is one row of numbers, so the drawing
// morphs from one to the next by moving each number on its own spring.

/** A rounded box: left, top, width, height, then corner radii from the top left, clockwise. */
type Box = readonly [number, number, number, number, number, number, number, number]
type Rgb = readonly [number, number, number]

/** The wallpapers in src/assets/about/academy/, by the name ./wallpapers.ts gives them. */
export type Wallpaper = 'iphone' | 'duoLight' | 'duoDark' | 'ipad' | 'macbook'

/** The box every device sits in, centred: 32 x 26, so 1.6em by 1.3em on the line. */
export const deviceFrame = { width: 32, height: 26 }

const deviceParts = ['base', 'scoop', 'frame', 'hinge', 'bezel', 'screen', 'cutout'] as const
type Part = (typeof deviceParts)[number]

type Device = Record<Part, Box> & {
  name: string
  /** The frame's metal, lit from above: its top and its bottom. */
  metal: readonly [Rgb, Rgb]
  /** Whether the base and its scoop, the hinge and the cutout show (1) or hide (0). */
  based: 0 | 1
  hinged: 0 | 1
  cut: 0 | 1
  /** Its wallpaper: one, or a light and a dark wall's. */
  wallpaper: readonly [Wallpaper] | readonly [light: Wallpaper, dark: Wallpaper]
}

/** A box `w` x `h`, centred on the frame and moved by (`dx`, `dy`). */
const centred = (
  w: number,
  h: number,
  r: readonly [number, number, number, number],
  dx = 0,
  dy = 0,
): Box => [(deviceFrame.width - w) / 2 + dx, (deviceFrame.height - h) / 2 + dy, w, h, ...r]
const round = (r: number) => [r, r, r, r] as const

// At text size a frame and bezel to scale are a fifth of a pixel each. They are drawn about twice
// life size, which is the least that still shows, and the cutouts a little larger than life.
const ring = 0.3
const black = 0.42

// iPhone 18 Pro, Burgundy. Body 0.475 wide for its height, corners 17% of its width, the
// narrower Dynamic Island 22.5% wide just under the screen's top.
function iphone(): Device {
  const h = 25.4
  const w = h * 0.475
  const r = w * 0.17
  const inset = ring + black
  return {
    name: 'iPhone 18 Pro',
    frame: centred(w, h, round(r)),
    bezel: centred(w - ring * 2, h - ring * 2, round(r - ring)),
    screen: centred(w - inset * 2, h - inset * 2, round(r - inset)),
    cutout: centred(w * 0.235, 1, round(0.5), 0, -h / 2 + inset + 0.42 + 0.5),
    // Nothing beside or under a phone: the hinge, base and scoop wait behind it.
    hinge: centred(0.5, h - r * 2, round(0.2), -w / 2 + 0.6),
    base: centred(w - r * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    metal: [
      [153, 96, 105],
      [90, 48, 56],
    ],
    based: 0,
    hinged: 0,
    cut: 1,
    wallpaper: ['iphone'],
  }
}

// iPhone Duo, closed, Star White. Far squatter (0.71), a titanium hinge spine down the left with
// nearly square corners, large corners on the right, and one round camera hole at the top right.
function duo(): Device {
  const h = 24.4
  const w = h * 0.71
  const spine = 0.95
  const small = w * 0.03
  const large = w * 0.15
  const inset = ring + black
  // The screen's box: everything right of the spine and its seam.
  const left = -w / 2 + spine
  const screenWidth = w - spine - inset
  const screenX = left + screenWidth / 2
  const hole = 1.3
  return {
    name: 'iPhone Duo',
    frame: centred(w, h, [small, large, large, small]),
    hinge: centred(spine - 0.3, h - 0.5, round(0.2), -w / 2 + 0.15 + (spine - 0.3) / 2),
    bezel: centred(
      w - spine - ring + 0.12,
      h - ring * 2,
      [0.25, large - ring, large - ring, 0.25],
      (spine - 0.12 - ring) / 2,
    ),
    screen: centred(
      screenWidth - 0.1,
      h - inset * 2,
      [0.2, large - inset, large - inset, 0.2],
      screenX + 0.05,
    ),
    cutout: centred(hole, hole, round(hole / 2), w / 2 - w * 0.125, -h / 2 + w * 0.135),
    base: centred(w - large * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    metal: [
      [205, 201, 192],
      [158, 154, 145],
    ],
    based: 0,
    hinged: 1,
    cut: 1,
    wallpaper: ['duoLight', 'duoDark'],
  }
}

// iPad Pro (M5), 13-inch, landscape, Space Black: 1.307 wide for its height, an even black
// bezel 3.1% of its width, corners 3.8%, and no cutout (its camera hides in the bezel).
function ipad(): Device {
  const w = 28
  const h = w / 1.307
  const r = w * 0.042
  const edge = 0.22
  const inset = edge + w * 0.031
  return {
    name: 'iPad Pro',
    frame: centred(w, h, round(r)),
    bezel: centred(w - edge * 2, h - edge * 2, round(r - edge)),
    screen: centred(w - inset * 2, h - inset * 2, round(w * 0.019)),
    // The camera is a point in the middle of the long edge's bezel, and doesn't show.
    cutout: centred(0.4, 0.4, round(0.2), 0, -h / 2 + inset / 2),
    hinge: centred(0.5, h - r * 2, round(0.2), -w / 2 + 0.6),
    base: centred(w - r * 2, 1, round(0.5), 0, h / 2 - 1.2),
    scoop: centred(2, 0.4, round(0.2), 0, h / 2 - 1.2),
    metal: [
      [92, 90, 94],
      [48, 46, 50],
    ],
    based: 0,
    hinged: 0,
    cut: 0,
    wallpaper: ['ipad'],
  }
}

// MacBook Pro with PROLED XDR Display, Space Black: a lid 1.49 wide for its height with a thin
// even bezel, the small Dynamic Island floating just under it, and a base slab wider than the
// lid with a thumb scoop a fifth of the lid's width.
function macbook(): Device {
  const lid = 27
  const lidHeight = lid / 1.49
  const baseWidth = lid * 1.17
  const baseHeight = 1.4
  const total = lidHeight + baseHeight
  const top = -total / 2
  const edge = 0.12
  const inset = 0.52
  const screenHeight = lidHeight - inset - 0.62
  return {
    name: 'MacBook Pro',
    frame: centred(lid, lidHeight, [0.6, 0.6, 0.1, 0.1], 0, top + lidHeight / 2),
    bezel: centred(
      lid - edge * 2,
      lidHeight - edge,
      [0.5, 0.5, 0, 0],
      0,
      top + edge + (lidHeight - edge) / 2,
    ),
    screen: centred(
      lid - inset * 2,
      screenHeight,
      [0.3, 0.3, 0.15, 0.15],
      0,
      top + inset + screenHeight / 2,
    ),
    cutout: centred(1.55, 0.62, round(0.31), 0, top + inset + 0.3 + 0.31),
    hinge: centred(0.5, lidHeight - 2, round(0.2), -lid / 2 + 0.6, top + lidHeight / 2),
    base: centred(
      baseWidth,
      baseHeight,
      [0.25, 0.25, 0.7, 0.7],
      0,
      top + lidHeight + baseHeight / 2,
    ),
    scoop: centred(lid * 0.2, 0.42, [0, 0, 0.3, 0.3], 0, top + lidHeight + 0.21),
    metal: [
      [70, 68, 72],
      [38, 36, 40],
    ],
    based: 1,
    hinged: 0,
    cut: 1,
    wallpaper: ['macbook'],
  }
}

/** Smallest to largest, so the loop reads phone, foldable, tablet, laptop: mobile to web. */
export const devices = [iphone(), duo(), ipad(), macbook()]

// A device as one row of numbers: its boxes, its metal, what shows, then each wallpaper's share.
const boxAt = (part: Part) => deviceParts.indexOf(part) * 8
const METAL = deviceParts.length * 8
const SHOWS = METAL + 6
const WALLS = SHOWS + 3

/** Each device as the row of numbers its drawing springs toward. */
export const deviceTargets = devices.map((device, index) => [
  ...deviceParts.flatMap((part) => device[part]),
  ...device.metal[0],
  ...device.metal[1],
  device.based,
  device.hinged,
  device.cut,
  ...devices.map((_, other) => (other === index ? 1 : 0)),
])

// Forms move on SwiftUI's `.snappy`; colours and opacities on `.smooth`, which never overshoots.
const formSpring = springOf(swiftui.snappy)
const fadeSpring = springOf(swiftui.smooth)
const first = deviceTargets[0] ?? []
export const deviceSprings = first.map((_, index) => (index < METAL ? formSpring : fadeSpring))
export const deviceTolerances = first.map((_, index) =>
  index < METAL ? 0.004 : index < SHOWS ? 0.4 : 0.004,
)

const unit = (value: number | undefined) => Math.min(Math.max(value ?? 0, 0), 1)
const fixed = (value: number) => value.toFixed(3)

function boxPath([x = 0, y = 0, w = 0, h = 0, ...radii]: readonly number[]) {
  const width = Math.max(w, 0)
  const height = Math.max(h, 0)
  const most = Math.min(width, height) / 2
  const [tl = 0, tr = 0, br = 0, bl = 0] = radii.map((each) => Math.min(Math.max(each, 0), most))
  const f = fixed
  return [
    `M${f(x + tl)} ${f(y)}`,
    `L${f(x + width - tr)} ${f(y)}A${f(tr)} ${f(tr)} 0 0 1 ${f(x + width)} ${f(y + tr)}`,
    `L${f(x + width)} ${f(y + height - br)}A${f(br)} ${f(br)} 0 0 1 ${f(x + width - br)} ${f(y + height)}`,
    `L${f(x + bl)} ${f(y + height)}A${f(bl)} ${f(bl)} 0 0 1 ${f(x)} ${f(y + height - bl)}`,
    `L${f(x)} ${f(y + tl)}A${f(tl)} ${f(tl)} 0 0 1 ${f(x + tl)} ${f(y)}Z`,
  ].join('')
}

/** The attributes the drawing sets on one of its nodes. */
type Attributes = Record<'d' | 'stop-color' | 'opacity' | 'x' | 'y' | 'width' | 'height', string>

/**
 * The drawing's attributes for a row of numbers part way between devices, by the name of the
 * node they go on. The frame's path also draws its hairline (`rim`) and the screen's clips the
 * wallpapers (`clip`). The wallpapers blend by their shares: a layer's opacity is its share of
 * everything up to it, so the sum never dims mid-morph, and each fills the screen as it is now.
 */
export function paintDevice(values: readonly number[]) {
  const paint = new Map<string, Partial<Attributes>>()
  for (const part of deviceParts) {
    const at = boxAt(part)
    paint.set(part, { d: boxPath(values.slice(at, at + 8)) })
  }
  paint.set('rim', { d: paint.get('frame')?.d })
  paint.set('clip', { d: paint.get('screen')?.d })
  const rgb = (at: number) =>
    `rgb(${[0, 1, 2].map((channel) => Math.round(unit((values[at + channel] ?? 0) / 255) * 255)).join(' ')})`
  paint.set('metal-top', { 'stop-color': rgb(METAL) })
  paint.set('metal-bottom', { 'stop-color': rgb(METAL + 3) })
  const shows = (at: number) => ({ opacity: String(unit(values[at])) })
  Object.assign(paint.get('base') ?? {}, shows(SHOWS))
  Object.assign(paint.get('scoop') ?? {}, shows(SHOWS))
  Object.assign(paint.get('hinge') ?? {}, shows(SHOWS + 1))
  Object.assign(paint.get('cutout') ?? {}, shows(SHOWS + 2))

  const [x = 0, y = 0, w = 0, h = 0] = values.slice(boxAt('screen'))
  const screen = {
    x: fixed(x),
    y: fixed(y),
    width: fixed(Math.max(w, 0)),
    height: fixed(Math.max(h, 0)),
  }
  let below = 0
  for (const [wall] of devices.entries()) {
    const share = unit(values[WALLS + wall])
    below += share
    paint.set(`wall-${wall}`, { opacity: below > 0 ? String(share / below) : '0' })
    // A wallpaper that doesn't show keeps where it was; it is placed again as it comes in.
    if (share <= 0) continue
    paint.set(`wall-${wall}-0`, screen)
    paint.set(`wall-${wall}-1`, screen)
  }
  return paint
}
