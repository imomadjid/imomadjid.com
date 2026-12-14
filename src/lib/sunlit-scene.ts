// Shared between the Sunlit renderer and the blind wand, which sit side by side in the scene.
// The renderer publishes the light it draws each frame; the wand publishes its pose so the
// renderer can cast its shadow, and glass panes (the Doohickeys cards) where they are. Both sides
// keep working when the other is absent.

/** Scene lighting as the renderer last drew it. Colors are sRGB channels from 0 to 1. */
export type SceneLight = {
  night: number
  direction: number
  entrance: number
  entranceNight: number
  aimX: number
  aimY: number
  /** How far phone tilt has turned the room against the sun, as a rotation in the wall's frame. */
  phoneTilt: [number, number, number]
  /** The angle the wand hangs at to stay plumb as the phone rolls, radians clockwise on screen. */
  plumb: number
  surface: [number, number, number]
}

/**
 * The wand in canvas UV space (0 to 1, y down). (x, y) is the origin of its axis, `hang`
 * above the point where it hangs on the hook, and `angle` swings the wand around that point in
 * radians. Lengths are fractions of the canvas height, measured along the axis from the origin;
 * widths are half-widths as seen.
 */
export type WandPose = {
  x: number
  y: number
  angle: number
  /** How much of the wand and its shadow shows, 0 to 1: it fades in as it enters. */
  opacity: number
  /** Where it hangs on the hook; the hook's wire runs straight up from here. */
  hang: number
  tipStart: number
  tipWidth: number
  tipCorner: number
  /** The tip narrows from `taperStart` into the rod, which is full width from `rodStart`. */
  taperStart: number
  rodStart: number
  holeY: number
  holeWidth: number
  holeHeight: number
  length: number
  radius: number
}

/** A glass pane standing off the wall, in client CSS pixels, as it shows on screen now. */
export type GlassPane = {
  x: number
  y: number
  width: number
  height: number
  radius: number
  /**
   * How lit the pane is, 0 to 1 (1 if left out): its shadow shows so much, and its face shows the
   * plain surface where it is unlit. A card landing from full screen, unlit above the light,
   * relights so.
   */
  strength?: number
}

/**
 * Glass panes in front of the wall, which the renderer reads as it draws each frame (so it reads
 * where they are in that frame, not where they were when they last moved): at most four, and
 * the client x's between which they fade out to the left, or null where they don't.
 */
export type GlassPanes = {
  read: () => { panes: GlassPane[]; fade: [number, number] | null }
}

function channel<T>() {
  let value: T | null = null
  const listeners = new Set<(next: T | null) => void>()
  return {
    get: () => value,
    set(next: T | null) {
      value = next
      for (const listener of listeners) listener(next)
    },
    subscribe(listener: (next: T | null) => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const sceneLight = channel<SceneLight>()
export const wandPose = channel<WandPose>()
/** The glass panes in view; set again (the same source) whenever they move, to wake the renderer. */
export const glassPanes = channel<GlassPanes>()
/**
 * The plain wall's colour as the renderer paints it under the light (CSS), through theme changes
 * and the sunrise and sunset glow; null without the renderer, where the wall is `--surface-1`.
 * What paints in it under the light layer is lit as the wall is, so it reads as a cut to the wall.
 */
export const wallColor = channel<string>()
