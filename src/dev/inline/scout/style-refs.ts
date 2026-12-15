/**
 * Round 2's style references as values: sampled from screenshots (Apple Maps on the web, Touch
 * Time's App Store shots, luyuhang's Dribbble shots) or measured from Apple's tech specs. Nothing
 * here is anyone's artwork. The screenshots and the mock-ups these were checked in are in the
 * scratchpad's `r2/ref/` and `r2/scout/`.
 */

/** A light and a dark value of one thing. */
type Pair = { light: string; dark: string }

/**
 * Apple Maps' standard map, sampled from maps.apple.com at z11 to z14 (Jakarta, Bali, San
 * Francisco) in both colour schemes. Every fill is flat: the coast is a hard edge with no
 * gradient, glow or shading, and roads have no visible casing. Depth comes from colour only.
 */
export const appleMaps = {
  water: { light: '#8ddbf6', dark: '#1c347a' },
  /** Built-up land, the base everything else sits on. */
  land: { light: '#f6f4eb', dark: '#314256' },
  /** Open country outside the city, which is most of what surrounds Jakarta at z11. */
  countryside: { light: '#e0f0c1', dark: '#346d56' },
  /** Mangrove and wetland, along Jakarta Bay's north-east shore. */
  wetland: { light: '#c7f1bd', dark: '#156773' },
  park: { light: '#c2e5a8', dark: '#005d5d' },
  /** Lawns, sports fields, cemeteries: paler than a park. */
  grass: { light: '#d5efbd', dark: '#364552' },
  sand: { light: '#f5f3de', dark: '#6e6f63' },
  roadMinor: { light: '#fefefe', dark: '#5d6d82' },
  roadMajor: { light: '#e0e3e6', dark: '#7b8ea5' },
  roadTrunk: { light: '#ced1d4', dark: '#8598b9' },
  motorway: { light: '#b3b5b9', dark: '#869bbd' },
  /** At z11 the whole road net is one bluish grey. */
  roadFar: { light: '#b3bbcc', dark: '#7487a0' },
  airport: { light: '#dee7ef', dark: '#314f78' },
  medical: { light: '#fbe4e0', dark: '#4d4452' },
  commercial: { light: '#f5eddb', dark: '#43474f' },
  label: { light: '#1c1c1c', dark: '#dae4ed' },
} satisfies Record<string, Pair>

/**
 * Sky gradients for a small "window onto the sky", top to bottom, in the manner of luyuhang's
 * widgets: saturated, vertical, three or four stops, the horizon the lightest and warmest. They
 * hold up on a white and on a near-black page alike, so one set serves both themes. `rim` tints
 * the glass orb's lower edge, `sub` colours secondary lettering.
 */
export const widgetSkies = {
  dawn: { stops: ['#1b2160', '#4a3f8c', '#b06a9a', '#f5a487'], rim: '#ffc3d6', sub: '#f3d4e6' },
  day: { stops: ['#0a63b0', '#2f7fc4', '#63a3dc', '#9fcbee'], rim: '#aee0ff', sub: '#cfe9ff' },
  dusk: { stops: ['#1d1b5c', '#5a3791', '#d0587a', '#ff9a4d'], rim: '#ffb38a', sub: '#ffd9c2' },
  night: { stops: ['#05061f', '#0e1147', '#27206b', '#43318a'], rim: '#9f97ff', sub: '#c5c2f5' },
} as const

/** The same four as Touch Time draws them: quieter, hazier, for a version that should recede. */
export const touchTimeSkies = {
  dawn: ['#15193e', '#2b2e61', '#503e64', '#8f6265'],
  day: ['#204d86', '#436895', '#657d99', '#90959b'],
  dusk: ['#1c4d85', '#486591', '#6e7c97', '#93919e'],
  night: ['#020107', '#040309', '#06050d'],
} as const

/**
 * The widget's material as CSS, checked in `r2/scout/sky.html`. Sizes are in em so the same
 * rules draw the inline window (about 2.5em by 1.36em, radius .42em) and, with px values in
 * proportion, its hover card (268 by 96, radius 24).
 */
export const widgetMaterial = {
  /** Rim light on top, a hairline all round, a contact shadow and a soft tinted drop. */
  shell:
    'inset 0 0 0 .5px rgb(255 255 255 / .22), inset 0 1px 0 rgb(255 255 255 / .38), inset 0 -1px 1px rgb(0 0 0 / .18), 0 0 0 .5px rgb(0 0 0 / .25), 0 1px 1.5px rgb(0 0 0 / .22), 0 3px 7px -2px rgb(10 30 90 / .35)',
  /** A gloss laid over the sky, fading out by 42% of the height. */
  gloss: 'linear-gradient(180deg, rgb(255 255 255 / .22), rgb(255 255 255 / 0) 42%)',
  /** The glass orb: lit from below by the horizon, so its lower half is the brighter. */
  orbFill:
    'radial-gradient(120% 120% at 50% 100%, rgb(255 255 255 / .34), rgb(255 255 255 / .10) 52%, rgb(255 255 255 / .04) 70%)',
  /** The orb's edge; replace `var(--rim)` with the sky's `rim`. */
  orbEdge:
    'inset 0 0 0 .6px rgb(255 255 255 / .42), inset 0 -1.5px 2px -.5px var(--rim), inset 0 1px 1.5px rgb(255 255 255 / .3)',
  /** The sun: a white core, a tight bloom and a wide warm one. */
  sunGlow: '0 0 .22em .06em rgb(255 255 255 / .75), 0 0 .6em .18em rgb(255 240 200 / .45)',
  /** The moon is a crescent cut by an inset shadow on a transparent disc. */
  moon: 'inset -.07em .02em 0 0 #fff',
} as const

/** Apple's six colours, top stripe to bottom, as the 1977 to 1998 mark stacks them. */
export const appleSixColours = [
  '#61bb46',
  '#fdb827',
  '#f5821f',
  '#e03a3e',
  '#963d97',
  '#009ddc',
] as const

/** Colours the box stickers came in: the plain white one, then the product-matched ones. */
export const appleStickerVinyl = {
  white: '#f5f5f7',
  silver: '#c9cacf',
  spaceGrey: '#6e6e73',
  black: '#1d1d1f',
  gold: '#e3c9a8',
  blue: '#0c4b85',
  skyBlue: '#8fa1b7',
} as const

/**
 * A holographic vinyl sheen, after the stickers Basic Apple Guy prints: a warm corner, a blue
 * and a violet one, and a pale cream foot. Lay it at about 135 degrees and slide it for a shimmer.
 */
export const holoFoil = [
  '#cda137',
  '#e94444',
  '#ae228c',
  '#7532d3',
  '#3d70dc',
  '#a9c9e2',
  '#e7dbae',
  '#eba6bb',
] as const

/**
 * Front views to draw devices from, in millimetres from Apple's tech specs (December 2026), so
 * a viewBox in these units is to scale. Radii are measured off product photos.
 */
export const deviceFronts = {
  /** iPhone 18 Pro. The Dynamic Island is narrower than the 17 Pro's (about 21 mm). */
  iphone: {
    body: { width: 71.9, height: 150, radius: 12.9 },
    screen: { inset: 2.65, width: 66.6, height: 144.8, radius: 10.3 },
    island: { width: 16, height: 6.1, top: 4.9 },
    /** Each button's top and bottom. Left: action button, volume up, volume down. Right: power, camera control. */
    buttons: {
      left: [
        [30, 36],
        [41, 51],
        [54, 64],
      ],
      right: [
        [44, 61],
        [88, 97],
      ],
    },
  },
  /** MacBook Air 13-inch, open, seen square on: the lid, then the base's front edge. */
  macbook: {
    lid: { width: 304.1, height: 207.5, radius: 8.5 },
    /** 2560 by 1664. Its top corners are rounded, its bottom ones square. */
    screen: { inset: 7.25, width: 289.6, height: 188.2, topRadius: 4.6 },
    /** Centred on the screen's top edge, hanging down into it. */
    notch: { width: 36.4, height: 7.2, radius: 2 },
    /** As wide as the lid, never wider, with a thumb scoop cut into its top edge. */
    base: { height: 12, bottomRadius: 6.5, scoop: { width: 86, depth: 3.6 } },
  },
  /** iPad Pro 11-inch, landscape: an even bezel, the camera centred in the long edge. */
  ipad: {
    body: { width: 249.7, height: 177.5, radius: 18 },
    screen: { inset: 8.5, width: 232.8, height: 160.5, radius: 9.5 },
    camera: { x: 124.85, y: 4.6, radius: 1.3 },
  },
} as const

/**
 * Setting type to feel like Apple's 1984 to 2001 serif (Apple Garamond: ITC Garamond Light
 * squeezed to 80%). Instrument Serif is the closest open face and needs no squeezing; it is in
 * `fonts/`.
 */
export const thinkDifferentType = {
  instrumentSerif: {
    files: {
      regular: 'fonts/instrument-serif-regular.woff2',
      italic: 'fonts/instrument-serif-italic.woff2',
    },
    /** Beside Allo at 1em, so the x-heights agree. */
    style: {
      fontFamily: '"Instrument Serif"',
      fontSize: '1.24em',
      lineHeight: 1,
      letterSpacing: '-0.012em',
    },
  },
} as const
