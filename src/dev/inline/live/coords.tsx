import { play } from 'cuelume'
import { useEffect, useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { LAND_AT, Rolling, mono, useCalm, useDepartureMono } from './shared'

// Jakarta's coordinates as a cartographer's footnote, raised off the line: they decode as the
// paragraph lands, and a click copies them.

const SHOWN = '6.21°S 106.85°E'
const COPIED = '-6.2088, 106.8456'
const OSM = 'https://www.openstreetmap.org/?mlat=-6.2088&mlon=106.8456#map=12/-6.2088/106.8456'
const digit = () => String(Math.floor(Math.random() * 10))

/** The text decoding: each digit cycles through random ones, settling left to right. */
function useDecode(text: string, start: number, calm: boolean) {
  const [shown, setShown] = useState(() => text.replace(/\d/g, '0'))
  useEffect(() => {
    if (calm) return
    const glyphs = text.split('')
    // Each digit settles after 3 to 5 ticks of 30 ms, 25 ms after the one before.
    const settle = glyphs.map((_, index) => index * 25 + (3 + Math.floor(Math.random() * 3)) * 30)
    let frame = 0
    let begun = 0
    const tick = (now: number) => {
      begun ||= now
      const elapsed = now - begun
      setShown(
        glyphs
          .map((glyph, index) => (/\d/.test(glyph) && elapsed < settle[index] ? digit() : glyph))
          .join(''),
      )
      if (elapsed < Math.max(...settle))
        frame = window.setTimeout(() => tick(performance.now()), 30)
    }
    const timer = window.setTimeout(() => tick(performance.now()), start)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(frame)
    }
  }, [text, start, calm])
  return calm ? text : shown
}

export function CoordinatesDemo() {
  useDepartureMono()
  const calm = useCalm()
  const shown = useDecode(SHOWN, LAND_AT, calm)
  const [copied, setCopied] = useState(false)
  const reset = useRef(0)
  const press = useRef(0)
  useEffect(() => () => window.clearTimeout(reset.current), [])

  const copy = () => {
    void navigator.clipboard?.writeText(COPIED).catch(() => {})
    play('select')
    setCopied(true)
    window.clearTimeout(reset.current)
    reset.current = window.setTimeout(() => setCopied(false), 1800)
  }
  const openMap = () => window.open(OSM, '_blank', 'noopener')

  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in Jakarta{' '}
      <button
        type="button"
        title="Copy Jakarta’s coordinates (Alt-click to open the map)"
        aria-label={`Jakarta, ${SHOWN}. Copy the coordinates`}
        className={cn(
          'group relative cursor-pointer rounded-sm align-super text-[11px] leading-none tracking-[0.02em] whitespace-nowrap text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-500',
          mono,
        )}
        onClick={(event) => {
          if (event.altKey || event.metaKey) openMap()
          else copy()
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== 'touch') return
          window.clearTimeout(press.current)
          press.current = window.setTimeout(openMap, 600)
        }}
        onPointerUp={() => window.clearTimeout(press.current)}
        onPointerCancel={() => window.clearTimeout(press.current)}
      >
        <span
          aria-hidden="true"
          className="underline decoration-transparent decoration-dotted underline-offset-2 transition-colors group-hover:decoration-neutral-300 dark:group-hover:decoration-neutral-600"
        >
          {shown}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            // Laid over what follows rather than beside it, so it never moves the line.
            'pointer-events-none absolute top-1/2 left-full ml-1 -translate-y-1/2 rounded-full bg-surface-1 py-px pr-1 pl-1 leading-[1.3] text-neutral-400 opacity-0 shadow-[0_0_0_1px_rgb(0_0_0/0.06)] transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-neutral-500 dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]',
            copied && 'text-emerald-600 opacity-100 dark:text-emerald-400',
          )}
        >
          <Rolling value={copied ? 'Copied' : 'Copy'} values={['Copied', 'Copy']} duration={320} />
        </span>
      </button>
      , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
      engineering, and product makes me worthy of being called a design engineer.
    </Lead>
  )
}
