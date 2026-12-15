import { play } from 'cuelume'
import { useEffect, useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { aboutCopy, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import { LAND_AT, Rolling, mono, useCalm, useDepartureMono } from './shared'

import './live-a.css'

// Jakarta's coordinates as a surveyor's tag after the city: a teal chip in Departure Mono with a
// beacon that keeps pinging. They decode digit by digit as the paragraph lands; a click copies
// them, the chip saying so in the same box.

const SHOWN = '6.21°S 106.85°E'
const COPIED = '-6.2088, 106.8456'
const SAID = 'Copied'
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
  const root = useRef<HTMLButtonElement>(null)
  const running = useAmbient(root)
  const [copied, setCopied] = useState(false)
  const reset = useRef(0)
  const press = useRef(0)
  useEffect(
    () => () => {
      window.clearTimeout(reset.current)
      window.clearTimeout(press.current)
    },
    [],
  )

  // Pressing again while it says so only keeps it saying so a little longer.
  const copy = () => {
    void navigator.clipboard?.writeText(COPIED).catch(() => {})
    play('select')
    setCopied(true)
    window.clearTimeout(reset.current)
    reset.current = window.setTimeout(() => setCopied(false), 1600)
  }
  const openMap = () => window.open(OSM, '_blank', 'noopener')
  const [before, after] = aboutCopy.intro.split('Jakarta')
  // While the digits are still cycling they are set plainly; Scritto takes over once they rest.
  const settled = shown === SHOWN

  return (
    <Lead>
      {before}Jakarta{' '}
      <button
        ref={root}
        type="button"
        title="Copy Jakarta’s coordinates (Alt-click opens the map)"
        aria-label={`Jakarta, ${SHOWN}. Copy the coordinates`}
        data-ambient={ambientAttr(running)}
        data-copied={copied || undefined}
        className={cn(
          'livea-coords inline-flex cursor-copy items-center gap-[0.5em] rounded-full py-[0.36em] pr-[0.72em] pl-[0.6em] align-[0.1em] text-[0.7em] leading-none tracking-[0.02em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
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
        <span aria-hidden="true" className="livea-beacon" />
        {/* The coordinates' own width holds the box, whatever it says. */}
        <span aria-hidden="true" className="inline-grid [&>*]:[grid-area:1/1]">
          <span className="invisible">{SHOWN}</span>
          {settled ? (
            <Rolling value={copied ? SAID : SHOWN} trend={copied ? 1 : -1} duration={360} />
          ) : (
            <span>{shown}</span>
          )}
        </span>
      </button>
      {after}
    </Lead>
  )
}
