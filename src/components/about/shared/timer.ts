/**
 * One timer at a time: `start` replaces whatever was waiting, and `stop` drops it, so an effect's
 * cleanup stops the slot whatever its handlers last set.
 */
export function timerSlot() {
  let id: ReturnType<typeof setTimeout> | undefined
  return {
    start(run: () => void, ms: number) {
      clearTimeout(id)
      id = setTimeout(run, ms)
    },
    stop() {
      clearTimeout(id)
    },
  }
}
