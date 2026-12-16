import { play } from 'cuelume'
import { Suspense, lazy, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, FocusEvent, KeyboardEvent, RefObject } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { cssSpring, cssTransition } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { faceStyle, faces, loadPickerFaces, nameOf, placeWidth, slants, widthOf } from './how-faces'

// Figma's selection on “how”: the word always sits in Figma's blue frame, handles at its corners,
// as if someone had it selected. Hovering or focusing it brings the face's name on the frame's
// blue tab and a small glass toolbar; a press, the arrow keys or the toolbar roll through eight
// faces. The word's place in the sentence is as wide as its widest face, so changing face moves
// nothing around it.

// The toolbar comes only once someone reaches for the word, and with it its icons.
const HowToolbar = lazy(() => import('./how-toolbar'))

type Shown = { index: number; weight: number; slanted: boolean; serial: number }

const roll = cssSpring(swiftui.snappy)
const hugTiming = cssTransition('width', roll)
const chromeTiming = ['opacity', 'scale'].map((prop) =>
  cssTransition(prop, cssSpring(swiftui.smooth)),
)
const rollVars = {
  '--type-roll-duration': `${roll.duration}s`,
  '--type-roll-easing': roll.easing,
}

const handles = [
  '-top-[3px] -left-[3px]',
  '-top-[3px] -right-[3px]',
  '-bottom-[3px] -left-[3px]',
  '-right-[3px] -bottom-[3px]',
]

/** “how” in one face, its letters rolling in or out one after another. */
function FaceWord({
  shown,
  direction,
  leaving,
  onGone,
}: {
  shown: Shown
  direction: 1 | -1
  leaving?: boolean
  onGone?: () => void
}) {
  const face = faces[shown.index] ?? faces[0]
  const still = shown.serial === 0 && !leaving
  return (
    // SAFETY: a custom property, which an inline style takes as a string value.
    <span className="whitespace-nowrap" style={{ '--type-roll': direction } as CSSProperties}>
      {['h', 'o', 'w'].map((char, index) => (
        <span
          key={char}
          className={cn(
            'inline-block leading-none',
            !still && (leaving ? 'type-roll-out' : 'type-roll-in'),
          )}
          style={{
            ...faceStyle(face, shown.weight, shown.slanted),
            animationDelay: `${index * 35}ms`,
          }}
          onAnimationEnd={index === 2 ? onGone : undefined}
        >
          {char}
        </span>
      ))}
    </span>
  )
}

/** The face at `index` as the B and I buttons set it, and its name. */
function faceAt(index: number, bold: boolean, italic: boolean) {
  const face = faces[index] ?? faces[0]
  const hasBold = face.weights[1] !== undefined
  const weight = bold && hasBold ? (face.weights[1] ?? face.weights[0]) : face.weights[0]
  // A face with one style is set in it, whatever the I button says.
  const slanted = slants(face) ? italic : !face.upright
  return { face, hasBold, weight, slanted, name: nameOf(face, weight, slanted) }
}

/** The face on show and the one rolling out: never more than the two, however fast the presses. */
function useRolling(index: number, weight: number, slanted: boolean) {
  const [shown, setShown] = useState<Shown>({ index, weight, slanted, serial: 0 })
  const [leaving, setLeaving] = useState<Shown | null>(null)
  if (shown.index !== index || shown.weight !== weight || shown.slanted !== slanted) {
    setLeaving(shown)
    setShown({ index, weight, slanted, serial: shown.serial + 1 })
  }
  return { shown, leaving, setLeaving }
}

/**
 * Whether the tab and toolbar show: with the pointer, keyboard focus, or a tap on a touch screen
 * until a tap outside `root`; Escape puts them away until the pointer or focus next arrives.
 * `reached` once anyone has reached for the word: until then there is no tab or toolbar to draw.
 */
function useChrome(root: RefObject<HTMLElement | null>) {
  const [hovered, setHovered] = useState(false)
  // Keyboard focus shows them; a mouse press doesn't, as the pointer already does.
  const [focused, setFocused] = useState(false)
  const [touched, setTouched] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [reached, setReached] = useState(false)
  const reach = () => {
    if (reached) return
    setReached(true)
    loadPickerFaces()
  }

  useEffect(() => {
    if (!touched) return
    const away = (event: PointerEvent) => {
      if (!(event.target instanceof Node && root.current?.contains(event.target))) setTouched(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [touched, root])

  return {
    shown: (hovered || focused || touched) && !dismissed,
    reached,
    reach,
    setHovered,
    setFocused,
    setTouched,
    setDismissed,
  }
}

export function FigmaHow() {
  const hint = useId()
  const root = useRef<HTMLSpanElement>(null)
  const word = useRef<HTMLButtonElement>(null)
  const calm = useCalm()
  const canHover = useCanHover()
  const inFocus = useInFocus(root)
  const [index, setIndex] = useState(0)
  const [bold, setBold] = useState(false)
  // Italic starts on, as most of the faces were picked for their italics.
  const [italic, setItalic] = useState(true)
  const { face, hasBold, weight, slanted, name } = faceAt(index, bold, italic)

  const [direction, setDirection] = useState<1 | -1>(1)
  const {
    shown: chromeShown,
    reached,
    reach,
    setHovered,
    setFocused,
    setTouched,
    setDismissed,
  } = useChrome(root)
  const { shown, leaving, setLeaving } = useRolling(index, weight, slanted)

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
    // Its face arrives after it does, and changes its width.
    observer.observe(el)
    return () => observer.disconnect()
  }, [reached, name])

  const within = (node: EventTarget | null) =>
    node instanceof Node && (root.current?.contains(node) ?? false)

  const step = (by: 1 | -1) => {
    reach()
    setDirection(by)
    setIndex((at) => (at + by + faces.length) % faces.length)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const by = event.key === 'ArrowRight' ? 1 : -1
      step(by)
      play('select', { direction: by > 0 ? 'forward' : 'back' })
    }
  }

  const chrome = cn(
    'transition-[opacity,scale] motion-reduce:transition-opacity',
    chromeShown
      ? 'opacity-100 starting:scale-96 starting:opacity-0'
      : 'pointer-events-none scale-96 opacity-0',
  )
  const chromeStyle = {
    transition: chromeTiming.map((timing) => `${timing} ${chromeShown ? 80 : 0}ms`).join(),
  }
  const hug = widthOf(face, weight, slanted)

  return (
    // It only follows hover and focus for the word's button and the toolbar inside it.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <span
      ref={root}
      className="relative inline-block text-center [--select:oklch(0.62_0.21_255)] dark:[--select:oklch(0.7_0.19_255)]"
      // SAFETY: custom properties, which an inline style takes as string values.
      style={{ width: placeWidth, ...(rollVars as CSSProperties) }}
      onPointerEnter={(event) => {
        if (!canHover || event.pointerType !== 'mouse') return
        reach()
        setHovered(true)
      }}
      onPointerLeave={() => {
        setHovered(false)
        setDismissed(false)
      }}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse') return
        reach()
        setTouched(true)
      }}
      onFocus={(event) => {
        reach()
        if (event.target.matches(':focus-visible')) setFocused(true)
      }}
      onBlur={(event: FocusEvent) => {
        if (within(event.relatedTarget)) return
        setFocused(false)
        setDismissed(false)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !chromeShown) return
        setDismissed(true)
        // Focus in the toolbar goes back to the word, as the toolbar goes.
        word.current?.focus()
      }}
    >
      <button
        ref={word}
        type="button"
        aria-label="how"
        aria-describedby={hint}
        data-cuelume-select
        className="w-full cursor-pointer rounded-[3px] outline-offset-[3px] focus-visible:outline-2 focus-visible:outline-focus-ring"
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
              direction={direction}
              leaving
              onGone={() => setLeaving((last) => (last?.serial === leaving.serial ? null : last))}
            />
          )}
          <FaceWord key={shown.serial} shown={shown} direction={direction} />
        </span>
        {/* The face and what a press does, read after the word rather than in the sentence. */}
        <span id={hint} hidden>
          {`Set in ${name}. Press, or use the arrow keys, for another typeface`}
        </span>
      </button>
      {/* Figma's selection: a hairline box and square handles, there once the word is. */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-[0.24em] bottom-[0.2em] left-1/2 -translate-x-1/2',
          calm || inFocus ? 'type-select-in' : 'opacity-0',
        )}
        style={{ width: `calc(${hug}em + 7px)`, transition: calm ? undefined : hugTiming }}
      >
        <span className="absolute inset-0 border border-(--select)" />
        {handles.map((corner) => (
          <span
            key={corner}
            className={cn('absolute size-[6px] border border-(--select) bg-white', corner)}
          />
        ))}
        {/* The face's name, as a selected layer's tab: with the pointer or focus. */}
        {reached && (
          <span
            ref={tab}
            className={cn(
              'absolute bottom-full mb-[3px] rounded-[2px] bg-(--select) px-1 py-px text-left text-[11px] leading-[13px] whitespace-nowrap text-white',
              tabFlips ? '-right-px origin-bottom-right' : '-left-px origin-bottom-left',
              chrome,
            )}
            style={{
              ...chromeStyle,
              fontFamily: "'About Departure Mono', ui-monospace, monospace",
            }}
          >
            {name}
          </span>
        )}
      </span>
      {reached && (
        <Suspense>
          <HowToolbar
            className={chrome}
            style={chromeStyle}
            shown={chromeShown}
            bold={weight >= 700}
            canBold={hasBold}
            slanted={slanted}
            canSlant={slants(face)}
            onStep={step}
            onBold={() => setBold(!bold)}
            onSlant={() => setItalic(!slanted)}
          />
        </Suspense>
      )}
    </span>
  )
}
