import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { prepareShader } from '@vgpu/wgsl/prepare'
import { effect, frame, init, sampler, target } from 'vgpu/node'

import {
  HANG_Y,
  HOLE_RADIUS,
  HOLE_Y,
  PIVOT_ABOVE,
  ROD_RADIUS,
  ROD_START,
  TAPER_START,
  TIP_CORNER,
  TIP_START,
} from '#/components/blind-wand-shape'
import { defaultAmbientSettings } from '#/lib/ambient-settings'

import lightingSource from './ambient-light.wgsl'

const FOLIAGE_SIZE = 1024
const FOLIAGE_MIPS = 5
const TOLERANCE = 0.0005
const SKIPS = ['nearReaches', 'farReaches', 'wandReaches'] as const

type View = { size: [number, number]; frameHeight: number }

/** The light's target and the height of the frame it stands for, in CSS pixels. */
const DESKTOP: View = { size: [160, 100], frameHeight: 900 }
const PHONE: View = { size: [60, 130], frameHeight: 844 }

const NO_WAND = {
  wandX: 0,
  wandY: 0,
  wandAngle: 0,
  wandHang: 0,
  wandTipStart: 0,
  wandTipWidth: 0,
  wandTipCorner: 0,
  wandTaperStart: 0,
  wandRodStart: 0,
  wandHoleY: 0,
  wandHoleWidth: 0,
  wandHoleHeight: 0,
  wandLength: 0,
  wandRadius: 0,
  wandOpacity: 0,
}

/** The wand as its engine publishes it, half the frame long and hung near the light's middle. */
function wand(
  { size, frameHeight }: View,
  { angle = 0, opacity = 1, tipWidth = 11.6, holeWidth = HOLE_RADIUS } = {},
) {
  const frameWidth = (frameHeight * size[0]) / size[1]
  return {
    wandX: 0.6 - (Math.sin(angle) * HANG_Y) / frameWidth,
    wandY: (HANG_Y - PIVOT_ABOVE - Math.cos(angle) * HANG_Y) / frameHeight,
    wandAngle: angle,
    wandHang: HANG_Y / frameHeight,
    wandTipStart: TIP_START / frameHeight,
    wandTipWidth: tipWidth / frameHeight,
    wandTipCorner: TIP_CORNER / frameHeight,
    wandTaperStart: TAPER_START / frameHeight,
    wandRodStart: ROD_START / frameHeight,
    wandHoleY: HOLE_Y / frameHeight,
    wandHoleWidth: holeWidth / frameHeight,
    wandHoleHeight: HOLE_RADIUS / frameHeight,
    wandLength: 0.5,
    wandRadius: ROD_RADIUS / frameHeight,
    wandOpacity: opacity,
  }
}

/** The resting light by day, with the default settings. */
function restingLight(view: View) {
  const { light, blinds, foliage, wand: hung } = defaultAmbientSettings
  return {
    ...wand(view),
    wandDepth: hung.depth,
    time: 7,
    night: 0,
    aspect: view.size[0] / view.size[1],
    angle: light.angle,
    softness: light.softness,
    progressiveSoftness: light.progressiveSoftness,
    opening: blinds.opening,
    spacing: blinds.spacing,
    railWidth: blinds.railWidth,
    railX: 0.85,
    blindDepth: blinds.distance,
    movement: foliage.movement,
    density: foliage.density,
    casterDepth: foliage.depth,
    foliageScale: foliage.scale,
    pointerX: 0.8,
    pointerY: 0.5,
    nearSway: 0,
    farSway: 0,
    rustle: 0,
    rustleSpread: 0.12,
    rustlePhase: 0,
    aimX: 1.08,
    aimY: 0.45,
    beamWidth: light.beamWidth,
    phoneTiltX: 0,
    phoneTiltY: 0,
    phoneTiltZ: 0,
    viewTop: 0,
    viewSpan: 1,
  }
}

type LightParams = ReturnType<typeof restingLight>

function cases(view: View): [string, Partial<LightParams>][] {
  const gust = { rustle: 1, rustleSpread: 0.3, rustlePhase: 2 }
  return [
    ['day', {}],
    ['night', { night: 1 }],
    ['halfway', { night: 0.5 }],
    ['time 0', { time: 0 }],
    ['time 40', { time: 40 }],
    ['time 40 at night', { time: 40, night: 1 }],
    ['swung clockwise', { ...gust, nearSway: 0.3, farSway: 0.3 }],
    ['swung back', { ...gust, nearSway: -0.3, farSway: -0.3 }],
    ['swung apart at night', { ...gust, nearSway: 0.3, farSway: -0.3, night: 1 }],
    ['tilted about x', { phoneTiltX: 0.05 }],
    ['tilted about y', { phoneTiltY: -0.05 }],
    ['tilted about z', { phoneTiltZ: 0.05 }],
    ['tilted at night', { phoneTiltX: -0.05, phoneTiltY: 0.05, phoneTiltZ: -0.05, night: 1 }],
    ['no wand', NO_WAND],
    ['wand swung clockwise', wand(view, { angle: 0.35 })],
    ['wand swung back', wand(view, { angle: -0.35 })],
    ['wand edge-on', wand(view, { tipWidth: 4.4, holeWidth: 0 })],
    ['wand half faded in', wand(view, { opacity: 0.5 })],
    ['wand at night', { ...wand(view, { angle: 0.35 }), night: 1 }],
    ['overscanned', { viewTop: -0.07, viewSpan: 1.14 }],
    ['overscanned at night', { viewTop: -0.07, viewSpan: 1.14, night: 1 }],
  ]
}

/** A leafy pattern that stays dense up to the texture's edges, where the bounds cut it off. */
function foliageLevels() {
  let size = FOLIAGE_SIZE
  let level = new Uint8Array(size * size)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const wave = Math.sin(x * 0.11 + y * 0.037) + Math.sin(y * 0.083 - x * 0.021)
      level[y * size + x] = Math.max(0, Math.min(255, Math.round(160 + wave * 200)))
    }
  }
  const levels = [level]
  while (levels.length < FOLIAGE_MIPS) {
    const from = level
    const fromSize = size
    size /= 2
    level = new Uint8Array(size * size)
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const at = y * 2 * fromSize + x * 2
        const sum = from[at] + from[at + 1] + from[at + fromSize] + from[at + fromSize + 1]
        level[y * size + x] = Math.round(sum / 4)
      }
    }
    levels.push(level)
  }
  return levels
}

/** The shader with each skip test in `names` replaced by `value`. */
function withSkips(names: readonly (typeof SKIPS)[number][], value: boolean) {
  let source = lightingSource.wgsl
  for (const name of names) {
    const statement = new RegExp(`let ${name} = [^;]+;`, 'g')
    assert.equal(source.match(statement)?.length, 1, `${name} is a single let`)
    source = source.replace(statement, `let ${name} = ${value};`)
  }
  return source
}

/** Draws variants of the lighting shader over the same foliage. */
async function lightShaders<Name extends string>(sources: Record<Name, string>) {
  const gpu = await init()
  const foliage = gpu.gpu.createTexture({
    size: [FOLIAGE_SIZE, FOLIAGE_SIZE],
    mipLevelCount: FOLIAGE_MIPS,
    format: 'r8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  for (const [mipLevel, level] of foliageLevels().entries()) {
    const size = FOLIAGE_SIZE >> mipLevel
    gpu.gpu.queue.writeTexture({ texture: foliage, mipLevel }, level, { bytesPerRow: size }, [
      size,
      size,
    ])
  }
  const linearSampler = sampler(gpu, {
    minFilter: 'linear',
    magFilter: 'linear',
    mipmapFilter: 'linear',
  })
  const shader = (source: string) =>
    effect(gpu, prepareShader(source), {
      set: { params: restingLight(DESKTOP), foliage, linearSampler },
    })
  return {
    gpu,
    render: async (name: Name, view: View, params: LightParams) => {
      const lighting = shader(sources[name])
      const output = target(gpu, { size: view.size, format: 'rgba16float' })
      await lighting.compile({ colors: [output.format] })
      lighting.set({ params })
      frame(gpu, (current) => {
        current.pass({ target: output }, (pass) => pass.draw(lighting))
      })
      return output.color.readFloats({ mipLevel: 0, region: 'all' })
    },
  }
}

function largestDifference(a: ArrayLike<number>, b: ArrayLike<number>) {
  assert.equal(a.length, b.length)
  let largest = 0
  for (let index = 0; index < a.length; index += 1) {
    const difference = Math.abs(a[index] - b[index])
    // A NaN on either side counts as a difference.
    if (!(difference <= largest)) largest = Number.isNaN(difference) ? Infinity : difference
  }
  return largest
}

void test('skipping casters that cannot touch a pixel changes no pixel', async () => {
  const { gpu, render } = await lightShaders({
    written: lightingSource.wgsl,
    unskipped: withSkips(SKIPS, true),
  })
  try {
    for (const view of [DESKTOP, PHONE]) {
      for (const [name, overrides] of cases(view)) {
        const params = { ...restingLight(view), ...overrides }
        const difference = largestDifference(
          await render('written', view, params),
          await render('unskipped', view, params),
        )
        assert.ok(
          difference <= TOLERANCE,
          `${name} at ${view.size.join('x')}: differs by ${difference}`,
        )
      }
    }
  } finally {
    gpu.dispose()
  }
})

void test('each caster shades part of the wall and is skipped on the rest', async () => {
  const outputs = 'return vec4f(visibility, irradiance, 0.0, 1.0);'
  const reaches = `return vec4f(${SKIPS.map((name) => `f32(${name})`).join(', ')}, 1.0);`
  assert.ok(lightingSource.wgsl.includes(outputs))
  const { gpu, render } = await lightShaders({
    written: lightingSource.wgsl,
    nearReaches: withSkips(['nearReaches'], false),
    farReaches: withSkips(['farReaches'], false),
    wandReaches: withSkips(['wandReaches'], false),
    reaches: lightingSource.wgsl.replace(outputs, reaches),
  })
  try {
    // The near canopy covers the whole wall by day and leaves most of it by night.
    for (const [name, night] of [
      ['farReaches', 0],
      ['wandReaches', 0],
      ['nearReaches', 1],
    ] as const) {
      const params = { ...restingLight(DESKTOP), night }
      const written = await render('written', DESKTOP, params)
      const without = await render(name, DESKTOP, params)
      assert.ok(
        largestDifference(written, without) > 0.05,
        `the picture without ${name} should lose its shadow`,
      )
      const mask = await render('reaches', DESKTOP, params)
      const drawn = Array.from(mask).filter((_, index) => index % 4 === SKIPS.indexOf(name))
      const share = drawn.reduce((sum, value) => sum + value, 0) / drawn.length
      assert.ok(share > 0 && share < 1, `${name} holds over ${share} of the wall`)
    }
  } finally {
    gpu.dispose()
  }
})
