import { play } from 'cuelume'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { sleepPath } from '#/lib/sleep-focus'
import type { SleepState } from '#/lib/sleep-focus'
import { cn } from '#/lib/utils'

import { Lead, labAsset, useFontFace } from '../kit'
import {
  GlassLayer,
  LAND_AT,
  PreviewAsleep,
  Rolling,
  mono,
  useAfter,
  useCalm,
  useDepartureMono,
  useJakartaTime,
} from './shared'

// The site's real Sleep Focus endpoint, set in the sentence as an engineer's aside: honest live
// data. A click really calls it and types the response in.

const katagami = labAsset('fonts/katagami-mono.woff2')
const katagamiAxes = { weight: '100 700' }

/** `text` typed in at `every` ms a character once `start` is true. */
function useTyped(text: string, start: boolean, every: number, calm: boolean) {
  const [count, setCount] = useState(calm ? text.length : 0)
  useEffect(() => {
    if (!start) return
    if (calm) return
    // oxlint-disable-next-line react/set-state-in-effect -- the typing restarts with its text
    setCount(0)
    let index = 0
    const timer = window.setInterval(() => {
      index += 1
      setCount(index)
      if (index >= text.length) window.clearInterval(timer)
    }, every)
    return () => window.clearInterval(timer)
  }, [text, start, every, calm])
  const shown = calm ? text.length : count
  return { typed: text.slice(0, shown), done: shown >= text.length }
}

export function ApiChipDemo() {
  useFontFace('Katagami Mono', katagami, katagamiAxes)
  useDepartureMono()
  const calm = useCalm()
  const time = useJakartaTime()
  const landed = useAfter(LAND_AT)
  const [preview, setPreview] = useState(false)
  const [state, setState] = useState<SleepState | null>(null)
  const [checked, setChecked] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<number | null>(null)
  const [tip, setTip] = useState(false)
  const flash = useRef(0)

  const call = async () => {
    try {
      const response = await fetch(sleepPath, { cache: 'no-store' })
      setStatus(response.status)
      window.clearTimeout(flash.current)
      flash.current = window.setTimeout(() => setStatus(null), 1100)
      if (!response.ok) return
      // SAFETY: a 200 from /api/sleep is a SleepState (src/lib/sleep-focus.ts).
      setState((await response.json()) as SleepState)
      setChecked(Date.now())
    } catch {
      // Offline: keep what we had.
    }
  }
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- asks the real endpoint once on mount
    void call()
    return () => window.clearTimeout(flash.current)
  }, [])

  const asleep = preview || state?.asleep === true
  const value = asleep ? 'asleep' : 'awake'
  const path = useTyped(' /api/sleep', landed, 28, calm)
  const arrow = useTyped(` → ${value}`, path.done && state !== null, 28, calm)
  const comment = asleep
    ? '// sleeping, try poking the Z’s'
    : `// he’s up, it’s ${time?.h24 ?? '--:--'} in Jakarta`
  const response = useTyped(`{ "asleep": ${asleep} }  ${comment}`, open, 12, calm)
  // The response's parts as far as they've been typed: the boolean takes its own tint.
  const parts = ['{ "asleep": ', String(asleep), ' }  ', comment]
  let left = response.typed.length
  const typed = parts.map((part) => {
    const shown = part.slice(0, Math.max(0, left))
    left -= part.length
    return shown
  })
  const ago = checked && time ? Math.max(0, Math.floor((time.now.getTime() - checked) / 60_000)) : 0

  const toggle = () => {
    play('select')
    if (open) {
      setOpen(false)
      return
    }
    void call()
    setOpen(true)
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    toggle()
  }

  return (
    <>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta{' '}
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <button> can't wrap across lines as this chip must
          role="button"
          tabIndex={0}
          aria-expanded={open}
          aria-label={`GET /api/sleep: ${value}. ${open ? 'Hide' : 'Show'} the response`}
          className="live-api relative cursor-pointer rounded-[0.35em] [box-decoration-break:clone] px-[0.4em] align-[0.05em] text-[0.82em] text-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          onClick={toggle}
          onKeyDown={onKey}
          onPointerEnter={() => setTip(true)}
          onPointerLeave={() => setTip(false)}
          onFocus={() => setTip(true)}
          onBlur={() => setTip(false)}
        >
          <span aria-hidden="true">
            <span className="whitespace-nowrap">
              <span className="font-semibold text-neutral-900 dark:text-neutral-100">GET</span>
              {path.typed}
              {!path.done && landed && <span className="live-caret" />}
            </span>
            {arrow.typed.slice(0, 1)}
            {arrow.typed.length > 1 && (
              <span className="whitespace-nowrap">
                {arrow.typed.slice(1, 3)}
                <span
                  className={cn(
                    'mr-[0.3em] inline-block size-1.5 rounded-full align-[0.1em]',
                    asleep ? 'live-api-asleep' : 'live-api-awake',
                  )}
                />
                {arrow.typed.length > 3 && (
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {arrow.typed.slice(3)}
                  </span>
                )}
              </span>
            )}
            {open && (
              <>
                {' → '}
                <span className="text-neutral-700 dark:text-neutral-300">
                  {typed[0]}
                  <span className={asleep ? 'live-api-asleep-ink' : 'live-api-awake-ink'}>
                    {typed[1]}
                  </span>
                  {typed[2]}
                </span>
                <span className="text-neutral-400 dark:text-neutral-600">{typed[3]}</span>
              </>
            )}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -top-[1.1em] left-0 text-[9px] leading-none text-emerald-600 transition-opacity duration-300 dark:text-emerald-400',
              mono,
              status === null ? 'opacity-0' : 'opacity-100',
            )}
          >
            {status ?? 200}
          </span>
          {checked && time && (
            <span
              role="tooltip"
              className={cn(
                'pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 isolate z-30 -translate-x-1/2 rounded-full px-2.5 py-1 text-[11px] leading-4 whitespace-nowrap text-neutral-500 transition-[opacity,translate] duration-150 dark:text-neutral-400',
                mono,
                tip && status === null ? 'opacity-100' : 'translate-y-0.5 opacity-0',
              )}
            >
              <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
              checked <Rolling value={String(ago)} /> min ago · {time.h24} WIB
            </span>
          )}
        </span>
        , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
        engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <PreviewAsleep value={preview} onChange={setPreview} />
    </>
  )
}
