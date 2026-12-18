import type { Sky } from '#/lib/about/jakarta-weather'

import type { ToneName } from './weather-art'

// What each sky over “Jakarta” is made of, and the small engine that moves it: clouds at three
// depths drifting on their own slow beats, rain as particles with splashes on the baseline, and
// now and then, in a storm, lightning. Everything is placed against the word: `x` is a share of
// its width, heights are em above its baseline.

/** Far clouds sit behind and above, back ones behind the letters, front ones over a corner. */
type Depth = 'far' | 'back' | 'front'

export type CloudPiece = {
  kind: 'cloud'
  tone: ToneName
  depth: Depth
  /** The cloud's middle along the word, 0 to 1 (past 1 is beyond its end). */
  x: number
  /** Its flat base, em above the baseline. */
  y: number
  /** Its width, em (it is 0.52 of that tall). */
  w: number
  flip?: boolean
  /** How much of the sky's rain falls from it, 0 to 1. */
  rain?: number
  /** The storm's cloud, which lightning lights from inside. */
  lit?: boolean
  /** Paler, for a cloud seen through haze. */
  faint?: boolean
}
type SunPiece = { kind: 'sun'; depth: Depth; x: number; cy: number; w: number }
export type Piece = CloudPiece | SunPiece

type Rain = {
  /** Drops a second from a cloud raining fully, per em of its width. */
  rate: number
  /** Fall speed and streak length, em/s and em, as ranges. */
  speed: readonly [number, number]
  length: readonly [number, number]
  /** Rings and droplets where drops hit the baseline. */
  splash: boolean
}

type Scene = {
  pieces: Piece[]
  rain?: Rain
  /** Lightning, now and then. */
  storm?: boolean
  /** How thick the drifting haze is, 0 for none. */
  haze?: number
}

const drizzle: Rain = { rate: 32, speed: [1.1, 1.5], length: [0.14, 0.24], splash: false }
const rain: Rain = { rate: 46, speed: [1.7, 2.3], length: [0.26, 0.44], splash: true }
const downpour: Rain = { rate: 90, speed: [2.1, 2.8], length: [0.32, 0.52], splash: true }

const scenes = {
  clear: {
    pieces: [
      { kind: 'cloud', tone: 'pale', depth: 'far', x: 0.1, y: 0.84, w: 0.8, flip: true },
      { kind: 'sun', depth: 'back', x: 0.84, cy: 0.92, w: 1.15 },
    ],
  },
  'partly cloudy': {
    pieces: [
      { kind: 'cloud', tone: 'pale', depth: 'far', x: 0.08, y: 0.86, w: 0.8, flip: true },
      { kind: 'sun', depth: 'back', x: 0.76, cy: 1.02, w: 1 },
      { kind: 'cloud', tone: 'pale', depth: 'back', x: 0.55, y: 0.52, w: 1.55 },
    ],
  },
  overcast: {
    pieces: [
      { kind: 'cloud', tone: 'grey', depth: 'far', x: 0.22, y: 0.84, w: 1.1, flip: true },
      { kind: 'cloud', tone: 'pale', depth: 'back', x: 0.62, y: 0.52, w: 1.55 },
      { kind: 'cloud', tone: 'pale', depth: 'front', x: 1.01, y: 0.42, w: 0.88 },
    ],
  },
  haze: {
    pieces: [
      {
        kind: 'cloud',
        tone: 'pale',
        depth: 'far',
        x: 0.22,
        y: 0.84,
        w: 1.1,
        flip: true,
        faint: true,
      },
      { kind: 'cloud', tone: 'pale', depth: 'back', x: 0.66, y: 0.52, w: 1.5, faint: true },
    ],
    haze: 1,
  },
  drizzle: {
    pieces: [
      { kind: 'cloud', tone: 'grey', depth: 'far', x: 0.2, y: 0.84, w: 1.05, flip: true },
      { kind: 'cloud', tone: 'pale', depth: 'back', x: 0.58, y: 0.55, w: 1.55, rain: 1 },
      { kind: 'cloud', tone: 'pale', depth: 'front', x: 1.01, y: 0.42, w: 0.88, rain: 0.6 },
    ],
    rain: drizzle,
  },
  rain: {
    pieces: [
      { kind: 'cloud', tone: 'grey', depth: 'far', x: 0.2, y: 0.84, w: 1.1, flip: true },
      { kind: 'cloud', tone: 'grey', depth: 'back', x: 0.58, y: 0.55, w: 1.6, rain: 1 },
      { kind: 'cloud', tone: 'pale', depth: 'front', x: 1.01, y: 0.42, w: 0.9, rain: 0.7 },
    ],
    rain,
  },
  'heavy rain': {
    pieces: [
      { kind: 'cloud', tone: 'dark', depth: 'far', x: 0.22, y: 0.84, w: 1.1, flip: true },
      { kind: 'cloud', tone: 'dark', depth: 'back', x: 0.6, y: 0.55, w: 1.62, rain: 1 },
      { kind: 'cloud', tone: 'grey', depth: 'front', x: 1.01, y: 0.42, w: 0.92, rain: 0.8 },
    ],
    rain: downpour,
    haze: 0.45,
  },
  storm: {
    pieces: [
      { kind: 'cloud', tone: 'dark', depth: 'far', x: 0.2, y: 0.84, w: 1.1, flip: true },
      { kind: 'cloud', tone: 'dark', depth: 'back', x: 0.56, y: 0.56, w: 1.64, rain: 1, lit: true },
      { kind: 'cloud', tone: 'grey', depth: 'front', x: 1.01, y: 0.42, w: 0.92, rain: 0.6 },
    ],
    rain: { ...rain, rate: 64 },
    storm: true,
    haze: 0.3,
  },
} satisfies { [sky in Sky]: Scene }

/** A sky's scene, as the `Scene` every sky's satisfies. */
export const sceneOf = (sky: Sky): Scene => scenes[sky]

/** How a depth sways: its drift along the word and its bob, em, each with its period, s. */
type Sway = { across: number; acrossPeriod: number; bob: number; bobPeriod: number }

/** Each depth's drift along the word and bob, em and seconds: nearer moves further, quicker. */
const sway = {
  far: { across: 0.07, acrossPeriod: 29, bob: 0.018, bobPeriod: 9 },
  back: { across: 0.11, acrossPeriod: 21, bob: 0.024, bobPeriod: 7 },
  front: { across: 0.09, acrossPeriod: 16, bob: 0.028, bobPeriod: 6 },
} satisfies { [depth in Depth]: Sway }

/** A repeatable 0 to 1 for the `index`th thing of a kind. */
export const scatter = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453
  return value - Math.floor(value)
}

/** Where a piece has drifted to `t` seconds in, em: on two slow sines, offset by its index. */
/** How a depth sways (see `drift`). */
export const driftOf = (depth: Depth): Sway => sway[depth]

export function drift(depth: Depth, index: number, t: number) {
  const s = sway[depth]
  const phase = scatter(index, 7) * Math.PI * 2
  return {
    x: s.across * Math.sin((t / s.acrossPeriod) * Math.PI * 2 + phase),
    y: s.bob * Math.sin((t / s.bobPeriod) * Math.PI * 2 + phase * 1.7),
  }
}

/**
 * Lightning's brightness `ms` after a strike, 0 to 1: a flash, a flicker, a second flash a little
 * weaker, and a soft fade. Over in 0.7 s.
 */
export function strike(ms: number) {
  if (ms < 0 || ms > 700) return 0
  if (ms < 45) return ms / 45
  if (ms < 110) return 1 - ((ms - 45) / 65) * 0.75
  if (ms < 170) return 0.25 + ((ms - 110) / 60) * 0.6
  return 0.85 * Math.exp(-(ms - 170) / 150)
}

// Rain ------------------------------------------------------------------------------------------

type Drop = {
  x: number
  y: number
  vx: number
  vy: number
  length: number
  /** Further drops are finer and fainter. */
  near: boolean
  floor: number
}
type Droplet = { x: number; y: number; vx: number; vy: number; floor: number }
type Ring = { x: number; y: number; age: number; size: number }

/** Where rain comes from: a stretch of a cloud's base, in canvas (device) px. */
export type Source = { from: number; to: number; y: number; share: number }

type RainColours = { drop: string; sheen: string }

/** The wind leans every streak this far from upright, toward the start of the line. */
const LEAN = Math.tan((13 * Math.PI) / 180)
const GRAVITY = 9
/** How far under the baseline the rain lands, em. */
const GROUND = 0.13

/**
 * Rain on a 2D canvas, behind the letters. `step` moves it on and draws it; `still` draws one
 * frozen moment, for reduced motion. Sizes are in em, turned to canvas px by `em` (the device
 * pixels in one em); `dpr` sizes the strokes.
 */
export function createRain(rain: Rain) {
  let drops: Drop[] = []
  let droplets: Droplet[] = []
  let rings: Ring[] = []
  let owed = 0
  let seed = 1
  const random = () => scatter(seed++, 3.3)
  const between = ([low, high]: readonly [number, number]) => low + random() * (high - low)

  const spawn = (source: Source, em: number, baseline: number, along = 0) => {
    const near = random() > 0.35
    const speed = between(rain.speed) * em * (near ? 1 : 0.8)
    const y = source.y + along * (baseline + GROUND * em - source.y)
    drops.push({
      x: source.from + random() * (source.to - source.from) - LEAN * (y - source.y),
      y,
      vx: -LEAN * speed,
      vy: speed,
      length: between(rain.length) * em * (near ? 1 : 0.7),
      near,
      // The ground is just under the letters, where the line has room (Jakarta has no
      // descenders); some land a touch nearer or further, so the splashes aren't on a rule.
      floor: baseline + (GROUND + (random() - 0.5) * 0.07) * em,
    })
  }

  const draw = (
    context: CanvasRenderingContext2D,
    colours: RainColours,
    em: number,
    dpr: number,
    sources: Source[],
    baseline: number,
    flash: number,
  ) => {
    context.lineCap = 'round'
    // A wet sheen along the baseline under the rain, a little brighter as lightning strikes.
    for (const source of sources) {
      const left = source.from - 0.25 * em
      const right = source.to + 0.1 * em
      const sheen = context.createLinearGradient(left, 0, right, 0)
      sheen.addColorStop(0, 'transparent')
      sheen.addColorStop(0.5, colours.sheen)
      sheen.addColorStop(1, 'transparent')
      context.globalAlpha = Math.min(1, source.share * (0.8 + flash))
      context.fillStyle = sheen
      context.fillRect(left, baseline + (GROUND - 0.02) * em, right - left, 0.05 * em)
    }
    for (const drop of drops) {
      const speed = Math.hypot(drop.vx, drop.vy)
      const tailX = drop.x - (drop.vx / speed) * drop.length
      const tailY = drop.y - (drop.vy / speed) * drop.length
      const streak = context.createLinearGradient(tailX, tailY, drop.x, drop.y)
      streak.addColorStop(0, 'transparent')
      streak.addColorStop(1, colours.drop)
      context.strokeStyle = streak
      context.globalAlpha = Math.min(1, (drop.near ? 0.8 : 0.4) * (1 + flash * 0.8))
      context.lineWidth = (drop.near ? 0.9 : 0.6) * dpr
      context.beginPath()
      context.moveTo(tailX, tailY)
      context.lineTo(drop.x, drop.y)
      context.stroke()
    }
    context.fillStyle = colours.drop
    for (const droplet of droplets) {
      context.globalAlpha = 0.7
      context.beginPath()
      context.arc(droplet.x, droplet.y, 0.55 * dpr, 0, Math.PI * 2)
      context.fill()
    }
    context.strokeStyle = colours.drop
    context.lineWidth = 0.6 * dpr
    for (const ring of rings) {
      const life = ring.age / 0.38
      context.globalAlpha = 0.55 * (1 - life)
      context.beginPath()
      context.ellipse(
        ring.x,
        ring.y,
        ring.size * em * (0.3 + life * 0.7),
        ring.size * em * 0.22 * (0.3 + life * 0.7),
        0,
        0,
        Math.PI * 2,
      )
      context.stroke()
    }
    context.globalAlpha = 1
  }

  return {
    step(
      context: CanvasRenderingContext2D,
      colours: RainColours,
      dt: number,
      em: number,
      dpr: number,
      sources: Source[],
      baseline: number,
      flash: number,
    ) {
      // New drops, owed by the second, so a slow frame doesn't thin the rain.
      for (const source of sources) {
        owed += rain.rate * source.share * ((source.to - source.from) / em) * dt
      }
      const total = sources.reduce(
        (sum, source) => sum + source.share * (source.to - source.from),
        0,
      )
      while (owed >= 1 && total > 0) {
        owed -= 1
        let pick = random() * total
        const source =
          sources.find((each) => (pick -= each.share * (each.to - each.from)) <= 0) ?? sources[0]
        if (source) spawn(source, em, baseline)
      }
      // Never more than a downpour's worth, however long a frame took.
      if (drops.length > 240) drops = drops.slice(-240)

      const landed: Drop[] = []
      for (const drop of drops) {
        drop.x += drop.vx * dt
        drop.y += drop.vy * dt
        if (drop.y >= drop.floor) landed.push(drop)
      }
      drops = drops.filter((drop) => drop.y < drop.floor)
      for (const drop of landed) {
        if (!rain.splash || !drop.near) continue
        rings.push({ x: drop.x, y: drop.floor, age: 0, size: 0.06 + random() * 0.05 })
        if (random() < 0.6) {
          for (const side of [-1, 1]) {
            droplets.push({
              x: drop.x,
              y: drop.floor - 0.5,
              vx: side * (0.2 + random() * 0.45) * em,
              vy: -(0.55 + random() * 0.5) * em,
              floor: drop.floor,
            })
          }
        }
      }
      for (const droplet of droplets) {
        droplet.vy += GRAVITY * em * dt
        droplet.x += droplet.vx * dt
        droplet.y += droplet.vy * dt
      }
      droplets = droplets.filter((droplet) => droplet.y < droplet.floor).slice(-60)
      for (const ring of rings) ring.age += dt
      rings = rings.filter((ring) => ring.age < 0.38).slice(-40)

      draw(context, colours, em, dpr, sources, baseline, flash)
    },
    /** One moment of the rain, held: drops spread down their whole fall. */
    still(
      context: CanvasRenderingContext2D,
      colours: RainColours,
      em: number,
      dpr: number,
      sources: Source[],
      baseline: number,
    ) {
      drops = []
      droplets = []
      rings = []
      seed = 1
      for (const source of sources) {
        const count = Math.round(rain.rate * source.share * ((source.to - source.from) / em) * 0.35)
        for (let index = 0; index < count; index += 1) {
          spawn(source, em, baseline, (index + 0.5) / count)
        }
      }
      draw(context, colours, em, dpr, sources, baseline, 0)
    },
  }
}
