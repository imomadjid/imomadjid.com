/**
 * Calls `redraw` whenever the canvas's backing store needs a new size: its box resized, or the
 * pixel ratio changed (another display, or a zoom step that keeps the CSS size).
 */
export function watchCanvasPixels(
  canvas: HTMLCanvasElement,
  redraw: () => void,
  signal: AbortSignal,
) {
  const observer = new ResizeObserver(redraw)
  // The device-pixel box also changes with the pixel ratio; Safari only has the content box.
  try {
    observer.observe(canvas, { box: 'device-pixel-content-box' })
  } catch {
    observer.observe(canvas)
  }
  signal.addEventListener('abort', () => observer.disconnect(), { once: true })
  // Where the observer can't see a pixel ratio change, this can.
  const watchPixelRatio = () => {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        redraw()
        watchPixelRatio()
      },
      { once: true, signal },
    )
  }
  watchPixelRatio()
}
