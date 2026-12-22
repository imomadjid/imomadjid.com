// How often the Sunlit renderer draws while only its leaves drift.

// Shortest time between frames of the drift alone, in milliseconds. On a 120 Hz display it drops
// every other frame, for 60 a second; 60 and 90 Hz displays, whose frames are farther apart, keep
// their own rate. The drift is too slow to tell apart at more.
const DRIFT_INTERVAL = 10

/**
 * Whether to skip a frame `sinceDrawn` milliseconds after the last drawn one. `lively` is whether
 * anything but the drift moves: a gust, the light's aim, phone tilt, a theme change or the
 * entrance, all of which draw at the display's rate.
 */
export function skipsFrame(sinceDrawn: number, lively: boolean) {
  return !lively && sinceDrawn < DRIFT_INTERVAL
}
