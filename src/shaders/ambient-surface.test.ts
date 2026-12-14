import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { effect, frame, init, sampler, target } from 'vgpu/node'

import { glowBackdrop } from '#/lib/sunlit-backdrop'

import surfaceSource from './ambient-surface.wgsl'

type SurfaceParams = {
  surfaceColor: number[]
  night: number
  intensity: number
  warmth: number
  direction: number
  entranceDawn: number
  entranceDusk: number
  overlay: number
  viewTop: number
  viewSpan: number
  backdrop: number[]
}

const noPane = [0, 0, 0, 0]

/** The glass pane fields (src/components/use-glass-panes.ts), with no panes in view. */
const noGlass = {
  aspect: 1,
  pixel: 0.001,
  source: [2.6, -2.66, 5],
  aimX: 1.08,
  aimY: 0.45,
  softness: 0.65,
  progressiveSoftness: 3,
  transmission: 0.5,
  surfaceShare: 0.51,
  frost: 0.02,
  scatter: 0.003,
  glint: 1,
  shadowSpread: 0.6,
  shadowEdge: 0.016,
  paneCount: 0,
  paneFade: [-1000, -999],
  paneRect0: noPane,
  paneProfile0: noPane,
  paneRect1: noPane,
  paneProfile1: noPane,
  paneRect2: noPane,
  paneProfile2: noPane,
  paneRect3: noPane,
  paneProfile3: noPane,
}

/** Renders the material shader into one pixel from a one-pixel lighting texture. */
async function surfaceShader(params: SurfaceParams, glass: Partial<typeof noGlass> = {}) {
  const gpu = await init()
  const lighting = gpu.gpu.createTexture({
    size: [1, 1],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  })
  const shader = effect(gpu, surfaceSource, {
    set: {
      params: { ...noGlass, ...glass, ...params },
      lighting,
      linearSampler: sampler(gpu, { minFilter: 'linear', magFilter: 'linear' }),
    },
  })
  const output = target(gpu, { size: [1, 1], format: 'rgba16float' })
  await shader.compile({ colors: [output.format] })
  return {
    gpu,
    /** Sets the lighting texel: visibility and irradiance, as 8-bit levels. */
    light: (visibility: number, irradiance: number) => {
      gpu.gpu.queue.writeTexture(
        { texture: lighting },
        new Uint8Array([visibility, irradiance, 0, 255]),
        { bytesPerRow: 4 },
        [1, 1],
      )
    },
    render: async () => {
      shader.set({ params: { ...noGlass, ...glass, ...params } })
      frame(gpu, (current) => {
        current.pass({ target: output }, (pass) => pass.draw(shader))
      })
      const pixels = await output.color.readFloats({ mipLevel: 0, region: 'all' })
      return Array.from(pixels.slice(0, 3))
    },
  }
}

void test('zero light intensity preserves the surface throughout theme transitions', async () => {
  const params: SurfaceParams = {
    surfaceColor: [250 / 255, 250 / 255, 250 / 255],
    night: 0,
    intensity: 0,
    warmth: 0.55,
    direction: 0,
    entranceDawn: 0,
    entranceDusk: 0,
    overlay: 0,
    viewTop: 0,
    viewSpan: 1,
    backdrop: [0, 0, 0],
  }
  const { gpu, light, render } = await surfaceShader(params)
  try {
    light(255, 255)
    for (const channel of [23 / 255, 0.5, 250 / 255]) {
      for (const night of [0, 0.25, 0.5, 0.75, 1]) {
        for (const direction of [0, 0.5, 1]) {
          Object.assign(params, { surfaceColor: [channel, channel, channel], night, direction })
          for (const actual of await render()) {
            assert.ok(
              Math.abs(actual - channel) < 0.001,
              `surface ${channel}, phase ${night}, direction ${direction}: received ${actual}`,
            )
          }
        }
      }
    }
  } finally {
    gpu.dispose()
  }
})

// CSS hard-light in sRGB, per channel: multiply by 2s below 0.5, screen with 2s - 1 above it.
const hardLight = (backdrop: number, source: number) =>
  source <= 0.5 ? backdrop * 2 * source : backdrop + (2 * source - 1) - backdrop * (2 * source - 1)

void test('the overlay over the plain surface reproduces the lit wall', async () => {
  const params: SurfaceParams = {
    surfaceColor: [0, 0, 0],
    night: 0,
    intensity: 0.7,
    warmth: 0.55,
    direction: 0,
    entranceDawn: 0,
    entranceDusk: 0,
    overlay: 0,
    viewTop: 0,
    viewSpan: 1,
    backdrop: [0, 0, 0],
  }
  const { gpu, light, render } = await surfaceShader(params)
  try {
    let brightened = 0
    let darkened = 0
    // Shade and sun, by day, at the sunset glow, and by night, on light and dark surfaces.
    for (const visibility of [0, 128, 255]) {
      light(visibility, 255)
      for (const [night, surface] of [
        [0, 250 / 255],
        [0.3, 200 / 255],
        [1, 23 / 255],
      ] as const) {
        Object.assign(params, {
          night,
          direction: night > 0 ? 1 : 0,
          surfaceColor: [surface, surface, surface],
          backdrop: [surface, surface, surface],
          overlay: 0,
        })
        const wall = await render()
        params.overlay = 1
        const encoded = await render()
        for (const [index, expected] of wall.entries()) {
          const actual = hardLight(surface, encoded[index] ?? 0.5)
          if (expected > surface + 0.002) brightened += 1
          if (expected < surface - 0.002) darkened += 1
          assert.ok(
            Math.abs(actual - expected) < 1.5 / 255,
            `visibility ${visibility}, phase ${night}, channel ${index}: wall ${expected}, overlay gives ${actual}`,
          )
        }
      }
    }
    assert.ok(brightened > 0 && darkened > 0, 'both the multiply and screen branches ran')
  } finally {
    gpu.dispose()
  }
})

void test('content under the overlay keeps its contrast through the sunrise and sunset glow', async () => {
  const params: SurfaceParams = {
    surfaceColor: [0, 0, 0],
    night: 0,
    intensity: 0.7,
    warmth: 0.55,
    direction: 0,
    entranceDawn: 0,
    entranceDusk: 0,
    overlay: 0,
    viewTop: 0,
    viewSpan: 1,
    backdrop: [0, 0, 0],
  }
  const { gpu, light, render } = await surfaceShader(params)
  try {
    let worst = 1
    // Full sun, at the light's resting peak on the text column and at its brightest.
    for (const irradiance of [107, 255]) {
      light(255, irradiance)
      for (const direction of [0, 1]) {
        for (let night = 0.05; night < 0.74; night += 0.05) {
          // The surface moves with the light, from the day surface to the night one.
          const surface = (250 + (23 - 250) * night) / 255
          const backdrop = glowBackdrop({
            surface: [surface * 255, surface * 255, surface * 255],
            night,
            direction,
            warmth: params.warmth,
            intensity: params.intensity,
          }).map((channel) => channel / 255)
          Object.assign(params, { night, direction, surfaceColor: [surface, surface, surface] })
          params.overlay = 0
          const wall = await render()
          Object.assign(params, { overlay: 1, backdrop })
          const encoded = await render()
          // Body text stays dark until the tone crossover.
          const ink = 82 / 255
          for (const [index, source = 0.5] of encoded.entries()) {
            const base = backdrop[index] ?? 0
            const shownWall = hardLight(base, source)
            assert.ok(
              Math.abs(shownWall - (wall[index] ?? 0)) < 1.5 / 255,
              `phase ${night}, channel ${index}: wall ${wall[index]}, overlay gives ${shownWall}`,
            )
            const kept = Math.abs(shownWall - hardLight(ink, source)) / Math.abs(surface - ink)
            worst = Math.min(worst, kept)
          }
        }
      }
    }
    // Screening the glow over dark text kept none of its contrast in the beam.
    assert.ok(worst > 0.8, `body text kept ${worst.toFixed(2)} of its contrast in the glow`)
  } finally {
    gpu.dispose()
  }
})

void test('a glass pane shades the wall behind it and keeps its own front lit', async () => {
  const params: SurfaceParams = {
    surfaceColor: [250 / 255, 250 / 255, 250 / 255],
    night: 0,
    intensity: 0.7,
    warmth: 0.55,
    direction: 0,
    entranceDawn: 0,
    entranceDusk: 0,
    overlay: 0,
    viewTop: 0,
    viewSpan: 1,
    backdrop: [0, 0, 0],
  }
  // The one pixel is the wall's middle, (-0.5, 0.5) with an aspect of 1. The sun lies off to its
  // right at the depth it lies away, so a ray from it rises one unit across for each unit out.
  const here = [-0.5, 0.5]
  const depth = 0.05
  const glass = { source: [here[0] + 5, here[1], 5], paneCount: 1 }
  const render = async (rect: number[]) => {
    const shader = await surfaceShader(params, {
      ...glass,
      paneRect0: rect,
      // Full strength: the last value fades a pane in (data-glass-light).
      paneProfile0: [0.005, depth, 0.003, 1],
    })
    try {
      shader.light(255, 255)
      return await shader.render()
    } finally {
      shader.gpu.dispose()
    }
  }
  const [bare] = await render(noPane)
  const plain = await surfaceShader(params)
  plain.light(255, 255)
  const [wall] = await plain.render()
  plain.gpu.dispose()
  assert.ok(Math.abs(bare - wall) < 0.001, `a pane of no size changes nothing: ${bare} vs ${wall}`)
  // A pane out toward the sun, where the ray from here crosses its plane: here is in its shadow.
  const [shaded] = await render([here[0] + depth, here[1], 0.02, 0.02])
  assert.ok(shaded < wall - 0.05, `the shadow darkens the lit wall: ${shaded} vs ${wall}`)
  // A small pane over here, in even light: its front is lit as the wall is, and the wall behind
  // it is out of its shadow, which falls a depth away.
  const [front] = await render([here[0], here[1], 0.02, 0.02])
  assert.ok(
    Math.abs(front - wall) < 0.002,
    `the pane's front is lit as the wall: ${front} vs ${wall}`,
  )
  // A wide pane over here: the wall seen through it lies in its shadow, so it looks dimmer than
  // the wall but brighter than the shadow, its front being lit.
  const [wide] = await render([here[0], here[1], 0.2, 0.2])
  assert.ok(
    wide < wall - 0.01 && wide > shaded + 0.01,
    `a wide pane shows its shadow through it: ${shaded} < ${wide} < ${wall}`,
  )
})
