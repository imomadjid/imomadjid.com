import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { Fragment, useEffect, useId, useRef, useState } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { Para, aboutCopy, useGoogleFonts } from '../kit'
import { useReduced } from './round2'
import { ALLO_EX, ChoiceChips, LAND_AT, axes, useCanHover, useDark } from './shared'

const PHRASE = 'lasting impression'
const words = PHRASE.split(' ')
const split = (text: string, phrase: string) => {
  const at = text.indexOf(phrase)
  return [text.slice(0, at), text.slice(at + phrase.length)] as const
}

const lightings = ['light above', 'dark above'] as const
type Lighting = (typeof lightings)[number]
const pressFaces = ['Allo 700', 'Young Serif'] as const
type PressFace = (typeof pressFaces)[number]

/**
 * How strong each part of the impression is, as opacities: the letters' fill, a touch darker
 * than the page (black over it, so it follows whatever the page's colour is), the light inner
 * edge and the dark one. `deep` is what a hover adds. On a light page the dark edge draws the
 * letters and on a dark page the light one does, so each theme leans on its own.
 */
type Tone = { fill: number; light: number; shade: number; deep: [number, number, number] }
const tones = {
  light: { fill: 0.28, light: 0.6, shade: 0.9, deep: [0.07, 0.2, 0.1] },
  dark: { fill: 0.42, light: 0.8, shade: 0.95, deep: [0.14, 0.2, 0.05] },
} satisfies Record<'light' | 'dark', Tone>

const share = (value: number) => Math.min(1, Math.max(0, value)).toFixed(3)

export function Letterpress() {
  useGoogleFonts('Young Serif')
  const reduced = useReduced()
  const dark = useDark()
  const canHover = useCanHover()
  const filterId = `type-press-${useId().replaceAll(':', '')}`
  const [lighting, setLighting] = useState<Lighting>('light above')
  const [face, setFace] = useState<PressFace>('Allo 700')
  // 0 is flat ink on the page, 1 the finished impression.
  const pressed = useMotionValue(0)
  const deep = useMotionValue(0)
  const lift = useMotionValue(1)
  const filter = useRef<SVGFilterElement>(null)
  const stamps = useRef(0)
  // How far the inner edges reach: a pixel down and across at 1x; on denser screens three
  // quarters of one down and one device pixel across, since Chromium rounds an feOffset under a
  // device pixel to none or one. The light leans in from the left, so upright stems get an edge
  // on each side as well, not only strokes that run across.
  useEffect(() => {
    const el = filter.current
    if (!el) return
    const density = window.devicePixelRatio
    const x = 1 / Math.max(1, Math.round(density))
    const y = density >= 2 ? 0.75 : 1
    for (const [part, sign] of [
      ['down', 1],
      ['up', -1],
    ] satisfies [string, number][]) {
      const offset = el.querySelector(`[data-part="${part}"]`)
      offset?.setAttribute('dx', String(sign * x))
      offset?.setAttribute('dy', String(sign * y))
    }
  }, [])

  // The filter's opacities follow the press, the hover, the theme and the lighting.
  useEffect(() => {
    const el = filter.current
    if (!el) return
    const tone = tones[dark ? 'dark' : 'light']
    const lightAbove = lighting === 'light above'
    const paint = () => {
      const p = Math.min(1, Math.max(0, pressed.get()))
      const d = deep.get()
      const light = p * (tone.light + d * tone.deep[1])
      const shade = p * (tone.shade + d * tone.deep[2])
      const set = (part: string, name: string, value: string) =>
        el.querySelector(`[data-part="${part}"]`)?.setAttribute(name, value)
      set('fill', 'flood-opacity', share(p * (tone.fill + d * tone.deep[0])))
      set('ink', 'slope', share(1 - p))
      set('top', 'flood-color', lightAbove ? '#fff' : '#000')
      set('top', 'flood-opacity', share(lightAbove ? light : shade))
      set('bottom', 'flood-color', lightAbove ? '#000' : '#fff')
      set('bottom', 'flood-opacity', share(lightAbove ? shade : light))
    }
    paint()
    const stops = [pressed.on('change', paint), deep.on('change', paint)]
    return () => {
      for (const stop of stops) stop()
    }
  }, [dark, deep, lighting, pressed])

  // Stamped once as the paragraph lands: the plate comes down and the ink goes into the page.
  useEffect(() => {
    if (reduced) {
      pressed.set(1)
      return
    }
    const timer = window.setTimeout(() => {
      lift.set(1.05)
      void animate(lift, 1, toMotion(spring(0.4, 0.3)))
      void animate(pressed, 1, toMotion(spring(0.32)))
    }, LAND_AT)
    return () => window.clearTimeout(timer)
  }, [lift, pressed, reduced])

  // Stamping it again lifts the plate and brings it down once, however fast the clicks come:
  // each click only holds it up a little longer.
  const stamp = async () => {
    const stampNo = ++stamps.current
    if (reduced) {
      play('tap')
      return
    }
    await Promise.all([
      animate(lift, 1.05, toMotion(spring(0.16))),
      animate(pressed, 0.25, toMotion(spring(0.16))),
    ])
    if (stampNo !== stamps.current) return
    play('tap')
    void animate(lift, 1, toMotion(spring(0.4, 0.3)))
    void animate(pressed, 1, toMotion(spring(0.32)))
  }
  const press = (on: boolean) => {
    if (reduced) deep.set(on ? 1 : 0)
    else void animate(deep, on ? 1 : 0, toMotion(swiftui.smooth))
  }

  const serif = face === 'Young Serif'
  const [before, after] = split(aboutCopy.taste, PHRASE)
  return (
    <div>
      {/* The impression: the letters' fill, the ink they had before the press, and two inner
          edges, each the part of a letter that a copy of it moved down or up leaves showing. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter
          ref={filter}
          id={filterId}
          x="-8%"
          y="-10%"
          width="116%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feFlood data-part="fill" floodColor="#000" floodOpacity="0" />
          <feComposite in2="SourceAlpha" operator="in" result="fill" />
          <feComponentTransfer in="SourceGraphic" result="ink">
            <feFuncA data-part="ink" type="linear" slope="1" />
          </feComponentTransfer>
          <feOffset data-part="down" in="SourceAlpha" dx="1" dy="1" result="down" />
          <feComposite in="SourceAlpha" in2="down" operator="out" />
          <feGaussianBlur stdDeviation="0.25" result="topEdge" />
          <feFlood data-part="top" floodColor="#fff" floodOpacity="0" />
          <feComposite in2="topEdge" operator="in" />
          <feComposite in2="SourceAlpha" operator="in" result="top" />
          <feOffset data-part="up" in="SourceAlpha" dx="-1" dy="-1" result="up" />
          <feComposite in="SourceAlpha" in2="up" operator="out" />
          <feGaussianBlur stdDeviation="0.25" result="bottomEdge" />
          <feFlood data-part="bottom" floodColor="#000" floodOpacity="0" />
          <feComposite in2="bottomEdge" operator="in" />
          <feComposite in2="SourceAlpha" operator="in" result="bottom" />
          <feMerge>
            <feMergeNode in="fill" />
            <feMergeNode in="ink" />
            <feMergeNode in="bottom" />
            <feMergeNode in="top" />
          </feMerge>
        </filter>
      </svg>
      <Para>
        {before}
        <button
          type="button"
          aria-label={`${PHRASE}, pressed into the page. Press to stamp it again`}
          className="cursor-pointer rounded-sm text-neutral-600 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-400"
          style={{
            fontFamily: serif ? "'Young Serif', serif" : undefined,
            fontSizeAdjust: serif ? `ex-height ${ALLO_EX}` : undefined,
            fontVariationSettings: serif ? undefined : axes({ wght: 700 }),
          }}
          onPointerEnter={(event) => {
            if (canHover && event.pointerType === 'mouse') press(true)
          }}
          onPointerLeave={() => press(false)}
          onClick={() => void stamp()}
        >
          {words.map((word, index) => (
            <Fragment key={word}>
              {index > 0 && ' '}
              <motion.span
                className="inline-block"
                style={{ scale: lift, filter: `url(#${filterId})` }}
              >
                {word}
              </motion.span>
            </Fragment>
          ))}
        </button>
        {after}
      </Para>
      <ChoiceChips label="Lighting" options={lightings} value={lighting} onChange={setLighting} />
      <ChoiceChips label="Face" options={pressFaces} value={face} onChange={setFace} />
    </div>
  )
}
