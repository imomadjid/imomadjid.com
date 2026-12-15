import { useEffect, useState } from 'react'

const jakartaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
})

/** Jakarta's time now, `14:32`, ticking over on the minute. Empty until mounted. */
export function useJakartaTime() {
  const [time, setTime] = useState('')
  useEffect(() => {
    let timer = 0
    const tick = () => {
      const now = new Date()
      setTime(jakartaTime.format(now))
      timer = window.setTimeout(tick, 60_000 - (now.getTime() % 60_000) + 50)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [])
  return time
}

/** How Jakarta (UTC+7 all year) stands against the visitor's clock. */
export function jakartaVersusYou() {
  const yours = -new Date().getTimezoneOffset() / 60
  const ahead = Math.round((7 - yours) * 10) / 10
  if (ahead === 0) return 'same time as you'
  return ahead > 0 ? `${ahead}h ahead of you` : `${-ahead}h behind you`
}
