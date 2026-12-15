import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset } from '../kit'
import { idleAttr, useIdle } from './idle'
import { intro } from './intro'
import {
  ChoiceChips,
  LAND_AT,
  Rolling,
  bandOf,
  bands,
  mono,
  sunPosition,
  useAfter,
  useCalm,
  useCanHover,
  useDepartureMono,
  useIsDark,
  useJakartaTime,
} from './shared'
import type { Band } from './shared'

import './live-b.css'

// The time of day in Jakarta, as a word painted in its sky with a die-cut sun or moon before it.
// The paint drifts through the word all the time, slowly.

// Each band's two colours, for a white page and for a near-black one: deep and saturated on
// white, bright and saturated on black, so neither reads as mud or as pastel.
const paints = {
  dawn: { light: ['#e03b78', '#ee7d12'], dark: ['#ff7aa8', '#ffb45c'] },
  morning: { light: ['#e07c00', '#0a84d6'], dark: ['#ffcf4d', '#5cc4ff'] },
  midday: { light: ['#0a74e0', '#0aa3b8'], dark: ['#4db2ff', '#45e0f0'] },
  afternoon: { light: ['#dd7f00', '#1a73d6'], dark: ['#ffc24d', '#5cb6ff'] },
  'golden hour': { light: ['#ee8a00', '#e2412b'], dark: ['#ffc247', '#ff7d5c'] },
  evening: { light: ['#e2365c', '#7440e0'], dark: ['#ff7590', '#b08cff'] },
  night: { light: ['#4338ca', '#a02ee0'], dark: ['#8f8bff', '#d98cff'] },
} satisfies Record<Band, { light: [string, string]; dark: [string, string] }>

const sunSticker = labAsset('stickers/sun-sticker.png')
const moonSticker = labAsset('stickers/crescent-moon-sticker.png')

const previews = ['now', ...bands] as const
type Preview = (typeof previews)[number]

/** Hours from now to a moment inside `band` in Jakarta, for the lab's previews. */
function shiftTo(preview: Preview, now: number) {
  if (preview === 'now') return 0
  const sun = sunPosition(new Date(now))
  const minute = 60_000
  const target = {
    dawn: sun.sunrise.getTime() + 5 * minute,
    morning: sun.sunrise.getTime() + 150 * minute,
    midday: sun.noon.getTime(),
    afternoon: sun.noon.getTime() + 180 * minute,
    'golden hour': sun.sunset.getTime() - 40 * minute,
    evening: sun.sunset.getTime() + 40 * minute,
    night: sun.sunset.getTime() + 300 * minute,
  }[preview]
  return (target - now) / 3_600_000
}

export function TimeWordDemo() {
  useDepartureMono()
  const calm = useCalm()
  const dark = useIsDark()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const [preview, setPreview] = useState<Preview>('now')
  const real = useJakartaTime()
  const time = useJakartaTime(real ? shiftTo(preview, real.now.getTime()) : 0)
  const [hover, setHover] = useState(false)
  const word = useRef<HTMLButtonElement>(null)
  const running = useIdle(word)

  if (!time)
    return (
      <Lead>
        {intro.untilCity}Jakarta{intro.afterCity}
      </Lead>
    )

  const band = bandOf(time.now)
  const [from, to] = paints[band][dark ? 'dark' : 'light']
  const sun = band !== 'evening' && band !== 'night'
  const shown = landed || calm

  return (
    <>
      <Lead>
        {intro.untilCity}Jakarta, where it’s{' '}
        <button
          ref={word}
          type="button"
          data-liveb-idle={idleAttr(running)}
          aria-label={`${band}: ${time.h24} in Jakarta`}
          className="relative cursor-default rounded-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHover(true)}
          onPointerLeave={() => setHover(false)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHover(true)}
          onBlur={() => setHover(false)}
          onClick={(event) => {
            if (event.detail > 0 && canHover) return
            setHover((was) => !was)
          }}
        >
          {/* The sticker's box is the line's own height, so its art can be larger than the line. */}
          <span aria-hidden="true" className="relative mr-[0.2em] inline-block h-[1em] w-[1.05em]">
            <motion.span
              className="absolute top-1/2 left-1/2 block size-[1.6em] -translate-1/2"
              initial={false}
              animate={
                shown
                  ? { scale: hover ? 1.12 : 1, opacity: 1, rotate: hover ? (sun ? 40 : -14) : 0 }
                  : { scale: 0.3, opacity: 0, rotate: -30 }
              }
              transition={calm ? { duration: 0 } : toMotion(swiftui.bouncy)}
            >
              <img
                key={sun ? 'sun' : 'moon'}
                src={sun ? sunSticker : moonSticker}
                alt=""
                draggable={false}
                className={cn(
                  'liveb-sticker block size-full select-none',
                  sun ? 'liveb-sun-turn' : 'liveb-moon-rock',
                )}
              />
            </motion.span>
          </span>
          <span
            aria-hidden="true"
            className={cn('liveb-tod', shown && !calm && 'liveb-tod-in')}
            // SAFETY: CSSProperties has no index for custom properties; both are colours.
            style={{ '--liveb-tod-a': from, '--liveb-tod-b': to } as CSSProperties}
          >
            <Rolling value={band} duration={480} />
          </span>
          <motion.span
            aria-hidden="true"
            className={cn(
              'liveb-tod-time pointer-events-none absolute bottom-[calc(100%-0.2em)] left-1/2 z-20 -translate-x-1/2 rounded-full px-2 py-1 text-[11px] leading-none font-normal whitespace-nowrap',
              mono,
            )}
            style={{ background: `linear-gradient(90deg, ${from}, ${to})` }}
            initial={false}
            animate={hover ? { opacity: 1, y: -4, scale: 1 } : { opacity: 0, y: 2, scale: 0.9 }}
            transition={
              calm ? { duration: 0.12 } : hover ? toMotion(swiftui.bouncy) : { duration: 0.12 }
            }
          >
            {time.h24} WIB
          </motion.span>
        </button>{' '}
        as you read this{intro.afterCity}
      </Lead>
      <ChoiceChips label="Lab only:" options={previews} value={preview} onChange={setPreview} />
    </>
  )
}
