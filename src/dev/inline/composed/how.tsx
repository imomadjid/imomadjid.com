import { play } from 'cuelume'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { cssSpring } from '#/lib/flight-springs'
import { glassSurface } from '#/lib/glass'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { labAsset, useFontFace, useGoogleFonts } from '../kit'
import {
  FaceWord,
  avara,
  cuts,
  faceStyle,
  faces,
  handles,
  instrumentItalic,
  instrumentUpright,
  katagami,
  nameOf,
  plainFace,
  selectionTones,
  slants,
  toolButton,
} from '../type/figma-how'
import type { Shown } from '../type/figma-how'
import { LAND_AT, cssVars, useCanHover, useSessionValue, useSpringTransition } from '../type/shared'

import '../type/type-a.css'

/**
 * Figma's selection on “how”, with its font picker (type-figma-how), as the word alone. The
 * concept's own component holds its whole paragraph, so this is its body with the paragraph taken
 * off it; the faces, their cuts and the word's letters are the concept's own, imported. It shares
 * the concept's session picks, so both show the same face.
 */
export function FigmaHowWord() {
  useGoogleFonts(
    'Averia Serif Libre:ital,wght@0,300;0,400;0,700;1,300;1,400;1,700',
    'Fraunces:ital,opsz,wght,SOFT,WONK@0,9..144,100..900,0..100,0..1;1,9..144,100..900,0..100,0..1',
    'Corben:wght@400;700',
  )
  useFontFace('Instrument Serif', labAsset('fonts/instrument-serif-italic.woff2'), instrumentItalic)
  useFontFace(
    'Instrument Serif',
    labAsset('fonts/instrument-serif-regular.woff2'),
    instrumentUpright,
  )
  useFontFace('Avara', labAsset('fonts/avara-bold-italic.woff2'), avara)
  useFontFace('Katagami Serif', labAsset('fonts/katagami-serif.woff2'), katagami)
  useFontFace('kaeru kaeru', labAsset('fonts/kaerukaeru-regular.woff2'), plainFace)
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), plainFace)
  const canHover = useCanHover()
  const [faceRaw, setFace] = useSessionValue('figma-face', '0')
  const [boldRaw, setBold] = useSessionValue('figma-bold', '0')
  // Italic starts on, as most of the faces were picked for their italics.
  const [italicRaw, setItalic] = useSessionValue('figma-italic', '1')
  const index = Math.min(Math.max(Number(faceRaw) || 0, 0), faces.length - 1)
  const face = faces[index] ?? faces[0]
  const bold = boldRaw === '1' && face.weights[1] !== undefined
  const weight = bold ? (face.weights[1] ?? face.weights[0]) : face.weights[0]
  // A face with one style is set in it, whatever the I button says.
  const slanted = slants(face) ? italicRaw === '1' : !face.upright
  const name = nameOf(face, weight, slanted)
  const [roll, setRoll] = useState<1 | -1>(1)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const chromeShown = hovered || focused

  // The face on show and the one rolling out: never more than the two, however fast the clicks.
  const [serial, setSerial] = useState(0)
  const [shown, setShown] = useState<Shown>({ index, weight, slanted, serial: 0 })
  const [leaving, setLeaving] = useState<Shown | null>(null)
  if (shown.index !== index || shown.weight !== weight || shown.slanted !== slanted) {
    setLeaving(shown)
    setShown({ index, weight, slanted, serial: serial + 1 })
    setSerial(serial + 1)
  }

  // Every cut's width, measured from hidden copies: the widest sets the word's place for good,
  // and the frame hugs the one on show.
  const rulers = useRef<HTMLSpanElement>(null)
  const [widths, setWidths] = useState<number[] | null>(null)
  useLayoutEffect(() => {
    const el = rulers.current
    if (!el) return
    const measure = () => {
      const next = Array.from(el.children, (child) => child.getBoundingClientRect().width)
      setWidths((last) =>
        last && last.every((width, at) => Math.abs(width - (next[at] ?? 0)) < 0.1) ? last : next,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const child of el.children) observer.observe(child)
    return () => observer.disconnect()
  }, [])
  const place = widths ? Math.ceil(Math.max(...widths)) : undefined
  const hug =
    widths?.[
      cuts.findIndex(
        (cut) => cut.index === index && cut.weight === weight && cut.slanted === slanted,
      )
    ]

  // The name's tab hangs off the frame's left corner. Where the word sits too near the page's
  // right edge for it, as at a line's end in a phone's column, it hangs off the right corner
  // instead: unseen or not, a tab past the edge would let the page scroll sideways.
  const tab = useRef<HTMLSpanElement>(null)
  const [tabFlips, setTabFlips] = useState(false)
  useLayoutEffect(() => {
    const el = tab.current
    const frame = el?.parentElement
    if (!el || !frame) return
    const measure = () => {
      const left = frame.getBoundingClientRect().left
      setTabFlips(left + el.offsetWidth > document.documentElement.clientWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(document.documentElement)
    return () => observer.disconnect()
  }, [name, hug])

  const step = (direction: 1 | -1) => {
    setRoll(direction)
    setFace(String((index + direction + faces.length) % faces.length))
    play('select', { direction: direction > 0 ? 'forward' : 'back' })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      step(event.key === 'ArrowRight' ? 1 : -1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      step(1)
    }
  }

  const rolling = useMemo(() => cssSpring(swiftui.snappy), [])
  const chrome = cn(
    'pointer-events-none transition-[opacity,scale] motion-reduce:transition-opacity',
    chromeShown ? 'opacity-100' : 'scale-96 opacity-0',
  )
  const chromeTiming = useSpringTransition(swiftui.smooth, 'opacity', 'scale')
  const hugTiming = useSpringTransition(swiftui.snappy, 'width')
  const chromeStyle = { transition: chromeTiming, transitionDelay: chromeShown ? '80ms' : '0ms' }

  return (
    <span
      className={cn('relative inline-block text-center', selectionTones)}
      style={{
        width: place,
        ...cssVars({ '--roll-duration': `${rolling.duration}s`, '--roll-ease': rolling.easing }),
      }}
      onPointerEnter={(event) => {
        if (canHover && event.pointerType === 'mouse') setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
    >
      <button
        type="button"
        aria-label={`how, set in ${name}. Click or press the arrow keys for another typeface`}
        className="w-full cursor-pointer outline-none"
        onClick={() => step(1)}
        onKeyDown={onKeyDown}
      >
        <span
          aria-hidden="true"
          className="inline-grid items-baseline justify-items-center text-neutral-900 dark:text-neutral-100 [&>*]:[grid-area:1/1]"
        >
          {leaving && (
            <FaceWord
              key={leaving.serial}
              shown={leaving}
              roll={roll}
              leaving
              onGone={() => setLeaving((last) => (last?.serial === leaving.serial ? null : last))}
            />
          )}
          <FaceWord key={shown.serial} shown={shown} roll={roll} />
        </span>
      </button>
      {/* Hidden copies of the word in every cut, to measure. */}
      <span ref={rulers} aria-hidden="true" className="invisible absolute top-0 left-0">
        {cuts.map((cut) => (
          <span
            key={`${cut.index}-${cut.weight}-${cut.slanted}`}
            className="absolute whitespace-nowrap"
            style={faceStyle(cut.face, cut.weight, cut.slanted)}
          >
            how
          </span>
        ))}
      </span>
      {/* Figma's selection: a hairline box and square handles, there from the start. */}
      <span
        aria-hidden="true"
        className="type-select-in pointer-events-none absolute top-[0.24em] bottom-[0.2em] left-1/2 -translate-x-1/2 motion-reduce:transition-none"
        style={{
          width: hug === undefined ? 'calc(100% + 6px)' : hug + 7,
          transition: hugTiming,
          animationDelay: `${LAND_AT}ms`,
        }}
      >
        <span className="absolute inset-0 border border-[var(--select)]" />
        {handles.map((corner) => (
          <span
            key={corner}
            className={cn('absolute size-[6px] border border-[var(--select)] bg-white', corner)}
          />
        ))}
        {/* The face's name, as a selected layer's tab: with the pointer or focus. */}
        <span
          ref={tab}
          className={cn(
            'absolute bottom-full mb-[3px] rounded-[2px] bg-[var(--select)] px-1 py-px text-left text-[11px] leading-[13px] whitespace-nowrap text-white',
            tabFlips ? '-right-px origin-bottom-right' : '-left-px origin-bottom-left',
            chrome,
          )}
          style={{ ...chromeStyle, fontFamily: "'Departure Mono', monospace" }}
        >
          {name}
        </span>
      </span>
      {/* A glass toolbar under the selection: step the face, or make it bold. */}
      <span
        className={cn(
          'absolute top-full left-1/2 z-10 [transform-origin:50%_0%] -translate-x-1/2 pt-1',
          chrome,
          chromeShown && 'pointer-events-auto',
        )}
        style={chromeStyle}
      >
        <span className="group relative isolate flex h-7 items-center gap-0.5 rounded-full px-0.5 text-xs leading-none whitespace-nowrap">
          {/* The lab has no wall light to refract, so the glass frosts what it covers. */}
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 rounded-[inherit] bg-white/95 backdrop-blur-md dark:bg-neutral-800/95"
          />
          <span
            aria-hidden="true"
            className={cn('absolute -z-10 rounded-[inherit]', glassSurface.rest)}
          />
          <button
            type="button"
            aria-label="Previous typeface"
            tabIndex={chromeShown ? 0 : -1}
            className={toolButton}
            onClick={() => step(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next typeface"
            tabIndex={chromeShown ? 0 : -1}
            className={toolButton}
            onClick={() => step(1)}
          >
            ›
          </button>
          <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-neutral-500/25" />
          {/* Each shows what the word is set in, so a face with only a bold or only an italic
              shows it pressed, and can't be turned off. */}
          <button
            type="button"
            aria-label="Bold"
            aria-pressed={weight >= 700}
            tabIndex={chromeShown ? 0 : -1}
            disabled={face.weights[1] === undefined}
            className={cn(toolButton, 'font-bold')}
            onClick={() => {
              setBold(bold ? '0' : '1')
              play('toggle', { direction: bold ? 'back' : 'forward', emphasis: 'subtle' })
            }}
          >
            B
          </button>
          <button
            type="button"
            aria-label="Italic"
            aria-pressed={slanted}
            tabIndex={chromeShown ? 0 : -1}
            disabled={!slants(face)}
            className={cn(toolButton, 'font-serif italic')}
            onClick={() => {
              setItalic(slanted ? '0' : '1')
              play('toggle', { direction: slanted ? 'back' : 'forward', emphasis: 'subtle' })
            }}
          >
            I
          </button>
        </span>
      </span>
    </span>
  )
}
