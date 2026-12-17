import { wobbleLine } from './work-sketch'

// The pen timeline under “before, during, and after”: a tick where it starts, a line under the
// words with a red recording light under “during”, and a circled check at its end. It runs under
// the descenders, as one line when the three words share one and else as a stroke under each,
// read end to end. A ripple travels along it; `along` says where a letter falls on the way.

/** A word's box and baseline, in the paragraph's pixels, and its font size. */
export type WordBox = { left: number; right: number; baseline: number; size: number }

/** How far under the baseline the line runs, in em: under the descenders, never through a g. */
const DROP = 0.42
/** The check's size against the pen's first, smaller one. */
const CHECK = 1.25

/** A stretch of the line under one row of words; `start` is how far along the whole it begins. */
type Run = { left: number; right: number; y: number; start: number }
type Track = { oneLine: boolean; runs: Run[]; length: number }

/** The line as a reader follows it, under before, during and after. */
export function trackOf(words: readonly [WordBox, WordBox, WordBox]): Track {
  const [first, , last] = words
  const end = (word: WordBox) => word.right + 1
  const oneLine = words.every((word) => Math.abs(word.baseline - first.baseline) < 2)
  const spans = oneLine
    ? [{ left: first.left, right: end(last), y: first.baseline + first.size * DROP }]
    : words.map((word, index) => ({
        left: word.left,
        right: index === 2 ? end(word) : word.right,
        y: word.baseline + word.size * DROP,
      }))
  let start = 0
  const runs = spans.map((span) => {
    const run = { ...span, start }
    start += span.right - span.left
    return run
  })
  return { oneLine, runs, length: start }
}

/** How far along `track` the point (x, y) is: on the nearest run of its own row. */
export function along(track: Track, x: number, y: number) {
  let best = track.runs[0]
  let nearest = Number.POSITIVE_INFINITY
  for (const run of track.runs) {
    const offRow = Math.abs(run.y - y) > 14 ? 1000 : 0
    const distance = offRow + Math.max(run.left - x, 0, x - run.right)
    if (distance < nearest) {
      nearest = distance
      best = run
    }
  }
  return best.start + (x - best.left)
}

/** How much a ripple whose crest is `distance` away lifts, for a crest `width` wide. */
export const bell = (distance: number, width: number) =>
  Math.exp(-(distance * distance) / (2 * width * width))

/** The drawing: every stroke's path, and where its marks sit along the track. */
type TimelineDrawing = {
  track: Track
  /** The line's strokes, and which run of the track each lies on. */
  segments: { d: string; run: number }[]
  tick: { d: string; at: number }
  light: { x: number; y: number; at: number }
  check: { circle: string; tick: string; at: number }
}

export function timelineDrawing(words: readonly [WordBox, WordBox, WordBox]): TimelineDrawing {
  const track = trackOf(words)
  const [, middle, last] = words
  const first = track.runs[0]
  const middleRun = track.runs[track.oneLine ? 0 : 1]
  const lastRun = track.runs[track.oneLine ? 0 : 2]
  const markAt = (run: Run, x: number) => run.start + (x - run.left)
  const dotX = (middle.left + middle.right) / 2 - middle.size * 0.2
  const dotY = middleRun.y
  const checkX = lastRun.right
  const checkY = lastRun.y
  const lineEnd = checkX - 4.4 * CHECK
  const segments = track.oneLine
    ? [
        wobbleLine([first.left, first.y], [dotX, dotY + 0.4], 3),
        wobbleLine([dotX, dotY + 0.4], [last.left + 2, checkY - 0.2], 4),
        wobbleLine([last.left + 2, checkY - 0.2], [lineEnd, checkY], 5),
      ].map((d) => ({ d, run: 0 }))
    : track.runs.map((run, index) => ({
        d: wobbleLine([run.left, run.y], [index === 2 ? lineEnd : run.right, run.y], 3 + index),
        run: index,
      }))
  // The start: a short down-tick, as on a ruler.
  const tickX = first.left + 0.5
  const k = CHECK
  const x = checkX
  const y = checkY
  return {
    track,
    segments,
    tick: {
      d: `M${tickX} ${first.y - 3.2} L${tickX + 0.4} ${first.y + 3.2}`,
      at: markAt(first, tickX),
    },
    light: { x: dotX, y: dotY, at: markAt(middleRun, dotX) },
    check: {
      circle: `M${x + 3.6 * k} ${y - k} C${x + 4.2 * k} ${y + 3 * k} ${x - 3.8 * k} ${y + 4 * k} ${x - 3.7 * k} ${y - 0.3 * k} C${x - 3.6 * k} ${y - 4.4 * k} ${x + 3.2 * k} ${y - 4.6 * k} ${x + 4 * k} ${y - 0.2 * k}`,
      tick: `M${x - 1.8 * k} ${y + 0.1 * k} L${x - 0.4 * k} ${y + 1.7 * k} L${x + 2.6 * k} ${y - 2.4 * k}`,
      at: markAt(lastRun, checkX),
    },
  }
}
