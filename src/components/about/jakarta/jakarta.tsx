import { JakartaGlobe } from './globe'
import { WeatherWord } from './weather-word'

/**
 * “Jakarta” in the intro, as one unit that never breaks across lines: led by a small globe that
 * dives into a map of the city when pressed, and standing in Jakarta's weather now. Set it as the
 * intro's `Jakarta` anchor.
 */
export function Jakarta() {
  return (
    <span className="whitespace-nowrap">
      <JakartaGlobe />
      <WeatherWord />
    </span>
  )
}
