import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { Fragment, useEffect, useId, useRef } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { HOVER, share, tones } from '../type/press'
import { useReduced } from '../type/round2'
import { LAND_AT, axes, useCanHover, useDark } from '../type/shared'

const PHRASE = 'lasting impression'
const words = PHRASE.split(' ')

/**
 * “lasting impression”, debossed (type-letterpress), as the phrase alone and in its default
 * setting, a blind impression in Allo: the concept's own component holds its whole paragraph and
 * its chips, so this is that component with both taken off it.
 */
export function PressedPhrase() {
  const reduced = useReduced()
  const dark = useDark()
  const canHover = useCanHover()
  const filterId = `type-press-${useId().replaceAll(':', '')}`
  const impression = 'blind'
  // 0 is flat ink on the page, 1 the finished impression.
  const pressed = useMotionValue(0)
  const deep = useMotionValue(0)
  const lift = useMotionValue(1)
  const filter = useRef<SVGFilterElement>(null)
  const stamps = useRef(0)

  // The filter follows the press, the hover, the theme and the impression chosen.
  useEffect(() => {
    const el = filter.current
    if (!el) return
    const tone = tones[impression][dark ? 'dark' : 'light']
    const set = (part: string, name: string, value: string | number) =>
      el.querySelector(`[data-part="${part}"]`)?.setAttribute(name, String(value))
    // The wall and the rim are one device pixel across, whatever the screen: at 1x a letter's
    // stem is two pixels wide, and a wall of one leaves a pixel of bed. Chromium rounds an
    // feOffset to whole device pixels, so they are given as such.
    const density = Math.max(1, Math.round(window.devicePixelRatio))
    const hair = 1 / density
    // On a 1x screen the wall is half of every stem, so it is drawn fainter.
    const thin = density === 1 ? 0.7 : 1
    set('wall', 'dx', hair)
    set('wall', 'dy', density === 1 ? 1 : 2 * hair)
    set('reach', 'dx', tone.reach[0])
    set('reach', 'dy', tone.reach[1])
    set('spread', 'stdDeviation', tone.spread)
    set('floor', 'flood-color', tone.floor[0])
    set('lip', 'flood-color', tone.lip[0])
    const paint = () => {
      const p = Math.min(1, Math.max(0, pressed.get()))
      const more = deep.get() * HOVER
      set('floor', 'flood-opacity', share(p * (tone.floor[1] + more)))
      set('ink', 'slope', share(1 - p))
      set('soft', 'flood-opacity', share(p * (tone.soft + more)))
      set('crisp', 'flood-opacity', share(p * thin * (tone.crisp + more)))
      set('lip', 'flood-opacity', share(p * tone.lip[1]))
    }
    paint()
    const stops = [pressed.on('change', paint), deep.on('change', paint)]
    return () => {
      for (const stop of stops) stop()
    }
  }, [dark, deep, pressed])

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

  return (
    <>
      {/* The impression, bottom layer first: the bed, the ink the letters had before the press,
          the shadow the upper wall throws on the bed, the wall, and the lit rim below. A wall or
          a shadow is the part of a letter that a copy of it moved down and right leaves showing;
          the rim is the part of that copy the letter leaves showing. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter
          ref={filter}
          id={filterId}
          x="-4%"
          y="-20%"
          width="108%"
          height="150%"
          colorInterpolationFilters="sRGB"
        >
          <feFlood data-part="floor" floodColor="#000" floodOpacity="0" />
          <feComposite in2="SourceAlpha" operator="in" result="floor" />
          <feComponentTransfer in="SourceGraphic" result="ink">
            <feFuncA data-part="ink" type="linear" slope="1" />
          </feComponentTransfer>
          <feGaussianBlur data-part="spread" in="SourceAlpha" stdDeviation="0.8" />
          <feOffset data-part="reach" dx="0.5" dy="1.5" result="thrown" />
          <feComposite in="SourceAlpha" in2="thrown" operator="out" result="softEdge" />
          <feFlood data-part="soft" floodColor="#000" floodOpacity="0" />
          <feComposite in2="softEdge" operator="in" result="soft" />
          <feOffset data-part="wall" in="SourceAlpha" dx="0.5" dy="1" result="down" />
          <feComposite in="SourceAlpha" in2="down" operator="out" result="wallEdge" />
          <feFlood data-part="crisp" floodColor="#000" floodOpacity="0" />
          <feComposite in2="wallEdge" operator="in" result="crisp" />
          <feComposite in="down" in2="SourceAlpha" operator="out" result="rim" />
          <feFlood data-part="lip" floodColor="#fff" floodOpacity="0" />
          <feComposite in2="rim" operator="in" result="lip" />
          <feMerge>
            <feMergeNode in="floor" />
            <feMergeNode in="ink" />
            <feMergeNode in="soft" />
            <feMergeNode in="crisp" />
            <feMergeNode in="lip" />
          </feMerge>
        </filter>
      </svg>
      <button
        type="button"
        aria-label={`${PHRASE}, pressed into the page. Press to stamp it again`}
        className="cursor-pointer rounded-sm text-neutral-600 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-400"
        style={{ fontVariationSettings: axes({ wght: 700 }) }}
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
    </>
  )
}
