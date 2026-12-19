import { bind, play, setTheme, unlock } from 'cuelume'

// Interface sound is cuelume's `press` theme, used as cuelume intends (see AGENTS.md): controls
// carry `data-cuelume-*` attributes for `bind()`, and `play()` is only for what code decides.

/**
 * Starts audio from a gesture whose cue plays later, as the blind wand's ticks do from animation
 * frames: bound controls start it on the press, but audio sleeps a second after the last cue, and
 * Safari only wakes it in a gesture.
 */
export function wakeSound() {
  void unlock()
}

/** See more's run: three opens this far apart. */
const RUN_STEP_MS = 90

/**
 * See more opens every photo at once, so it plays three opens in a quick run, which the press
 * theme walks up a step each (A, C♯, F♯). The run waits for `unlock`: audio sleeps a second after
 * the last cue, and notes asked for while it wakes would play out of order. The walk carries on
 * from an open less than a second before, so a run that soon after one starts a step up.
 * Returns a function that stops the notes still to come, for a close that beats them.
 */
export function playOpenRun() {
  const timers: ReturnType<typeof setTimeout>[] = []
  let stopped = false
  void unlock().then((running) => {
    if (!running || stopped) return
    for (let note = 0; note < 3; note++)
      timers.push(setTimeout(() => play('open'), note * RUN_STEP_MS))
  })
  return () => {
    stopped = true
    for (const timer of timers) clearTimeout(timer)
  }
}

/**
 * How long after load the audio warm-up waits, past the homepage's entrance. A page opened on a
 * doohickey has no entrance to wait out, and its visitor scrolls the doohickey within a second or
 * two: at 2.5 s the warm-up, or the first cue's own context when it came first, held a frame for
 * about 150 ms in the middle of the model picker's first scroll (measured in Chrome on an M4 Pro),
 * so there it warms at the first idle moment instead.
 */
const WARM_AFTER_MS = 2500
const opensOnDoohickey = () => location.pathname.startsWith('/doohickeys/')

/**
 * Starts Chromium's audio service ahead of the first press. Its first AudioContext takes about
 * 200 ms to create, blocking the main thread, and without this that lands on the first tap, before
 * the press can show anything. A context made and closed while the page idles leaves the service
 * running, so cuelume's own takes about a millisecond. Nothing plays, and the context starts
 * suspended without a gesture, so the audio device isn't held. Other engines are left alone.
 */
function warmAudio(signal: AbortSignal) {
  if (!('userAgentData' in navigator) || !('AudioContext' in window)) return
  const warm = () => {
    if (signal.aborted) return
    try {
      void new AudioContext().close().catch(() => {})
    } catch {
      // Audio unavailable: cuelume finds the same and stays silent.
    }
  }
  const timer = setTimeout(
    () => {
      if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2000 })
      else warm()
    },
    opensOnDoohickey() ? 0 : WARM_AFTER_MS,
  )
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
}

/** Sets cuelume up for the site: the press theme and the bindings. */
export function startSounds() {
  setTheme('press')
  const unbind = bind()
  const warming = new AbortController()
  warmAudio(warming.signal)
  return () => {
    warming.abort()
    unbind()
  }
}
