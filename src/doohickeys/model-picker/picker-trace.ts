import type { WheelKey } from '#/doohickeys/model-picker/picker-wheels'
import type { WheelInput, WheelOutput } from '#/doohickeys/model-picker/wheel-motion'

/**
 * What the model picker's wheels report to the dev tools' trace (`/dev/model-picker-trace`), for
 * reading a screen recording of a gesture: every wheel event as the browser sent it, what each
 * input did to its wheel's motion, the wheel's state each frame it's active, and the popover's
 * lean. Times are `performance.now()` ms. Only builds with the dev tools emit it (`emitTrace`).
 */
export type TraceEvent =
  | {
      kind: 'wheel-event'
      at: number
      key: WheelKey
      deltaX: number
      deltaY: number
      deltaMode: number
    }
  | {
      kind: 'input'
      at: number
      key: WheelKey
      input: WheelInput
      out: WheelOutput
      /** After it: whether its wheel events had let go (momentum), and the lean past an end. */
      letGo: boolean
      end: 'none' | 'push' | 'bump'
    }
  | {
      kind: 'frame'
      at: number
      key: WheelKey
      /** The scroll (rows), what the wheel shows, where the hold shows the scroll, the snap's offset. */
      raw: number
      shown: number
      target: number
      snap: number
      /** The row it holds, and how strongly (0 to 1), from the scroll's speed (rows a second). */
      row: number
      hold: number
      speed: number
      turning: boolean
      over: number
      flicked: boolean
      /** Past an end: a finger push or a momentum bump; the wheel events' momentum and push. */
      end: 'none' | 'push' | 'bump'
      letGo: boolean
      pushed: number
      /** The popover's lean now, in pt. */
      leaned: number
      out: WheelOutput
    }
  /** The lean set heading to `to` pt, from `from` pt moving at `velocity` pt a second. */
  | {
      kind: 'lean'
      at: number
      key?: WheelKey
      to: number
      quick: boolean
      from: number
      velocity: number
    }
  | { kind: 'open'; at: number; open: boolean }

/** The trace's listener: the trace page sets it while it's open. */
type PickerTrace = { listener: ((event: TraceEvent) => void) | null }
export const pickerTrace: PickerTrace = { listener: null }

export function emitTrace(event: TraceEvent) {
  if (import.meta.env.DEV_TOOLS) pickerTrace.listener?.(event)
}

/** Whether anything is listening, so a build with the dev tools builds events only then. */
export const tracing = () => import.meta.env.DEV_TOOLS && pickerTrace.listener !== null
