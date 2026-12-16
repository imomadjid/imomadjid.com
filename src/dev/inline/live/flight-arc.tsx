import Scritto from '@scritto/react'
import { play } from 'cuelume'
import { useEffect, useId, useRef, useState } from 'react'

import { figuresClass } from '#/lib/figures'
import { cn } from '#/lib/utils'

import { aboutCopy, Lead } from '../kit'
import { useAmbient } from './ambient'
import {
  Chip,
  ChipRow,
  GlassLayer,
  JAKARTA,
  LAND_AT,
  haversine,
  previewCities,
  useAfter,
  useCalm,
  useCanHover,
  useVisitorStamp,
} from './shared'
import type { PreviewCity } from './shared'

import './live-a.css'
import './flight-arc.css'

// A flight from Jakarta to the visitor: a plane crossing a dashed arc again and again, slowly,
// leaving a coloured trail that runs from Jakarta's red into the visitor's blue, beside the
// distance between them, in miles for an American and kilometres for everyone else.

// The SVG is 3.4em by 1em, 16 units to the em.
const BOX = { width: 54.4, height: 16 }
const FROM = { x: 3.5, y: 13 }
const TO = { x: 50.9, y: 13 }
const ARC = `M${FROM.x} ${FROM.y} Q27.2 -5 ${TO.x} ${TO.y}`
// An airliner from above, nose to the right, about 10.6 units long.
const PLANE =
  'M5.3 0C5.3-.6 4.5-.95 3.6-.95H1.5L-1.15-5.1H-2.4L-1-.95H-3.3L-4.4-2.4H-5.3L-4.7 0L-5.3 2.4H-4.4L-3.3.95H-1L-2.4 5.1H-1.15L1.5.95H3.6C4.5.95 5.3.6 5.3 0Z'

// One crossing, in ms: the flight, a rest on landing while the trail fades, a pause, and again.
const CRUISE = 5200
const FIRST = 1500
const REST = 1500
const FADE = 700
const PAUSE = 500
// A plane hovered over hurries, this many times faster.
const HURRY = 2.6
// Where the still frame (reduced motion) holds the plane.
const STILL = 0.6

const easeInOut = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2
const clamp = (value: number) => Math.max(0, Math.min(1, value))

/** United States time zones, for a visitor whose country isn't known. */
const usZone =
  /^(America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Menominee|Indiana\/|Kentucky\/|North_Dakota\/)|Pacific\/Honolulu)/

/** Whether to give the distance in miles: for a visitor in the United States. */
function readsMiles(countryCode: string | undefined) {
  if (countryCode) return countryCode === 'US'
  return usZone.test(Intl.DateTimeFormat().resolvedOptions().timeZone)
}

/** `10,800 km` or `6,700 miles`, to the nearest hundred. */
function distanceLabel(km: number, miles: boolean) {
  const value = Math.round((miles ? km * 0.621_371 : km) / 100) * 100
  return `${value.toLocaleString('en-US')} ${miles ? 'miles' : 'km'}`
}

/**
 * The distance, rolling in once on Scritto as the plane takes off. Its box is the final value's
 * from the start (a hidden copy that Scritto is laid over), so the line never moves.
 */
function Distance({ label, shown }: { label: string; shown: boolean }) {
  const calm = useCalm()
  return (
    <span className={cn('livea-distance relative inline-block font-medium', figuresClass)}>
      <span
        aria-hidden="true"
        className="invisible [font-kerning:none] [font-variant-ligatures:none]"
      >
        {label}
      </span>
      {/* Laid over the hidden copy, so nothing Scritto does can change the box by a hair. */}
      <span aria-hidden="true" className="absolute top-0 left-0 w-max whitespace-pre">
        <Scritto
          value={shown || calm ? label : ''}
          trend={1}
          transition={{ duration: 620 }}
          animated={!calm}
        />
      </span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

type City = { name: string; lat?: number; lon?: number; countryCode?: string }

function Flight({ city }: { city: City }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const root = useRef<HTMLButtonElement>(null)
  const running = useAmbient(root)
  const path = useRef<SVGPathElement>(null)
  const trail = useRef<SVGPathElement>(null)
  const plane = useRef<SVGGElement>(null)
  const ping = useRef<SVGCircleElement>(null)
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [tip, setTip] = useState(false)

  // The crossing's clock: ms into this crossing, how long its flight takes, and how fast time runs.
  const clock = useRef({ at: 0, flight: FIRST, speed: 1, hurry: false })

  // Puts the plane `progress` of the way along the arc with its trail behind it.
  const place = (progress: number, shown: number, trailShown: number, ring: number) => {
    const line = path.current
    if (!line || !plane.current || !trail.current || !ping.current) return
    const length = line.getTotalLength()
    const here = line.getPointAtLength(progress * length)
    const ahead = line.getPointAtLength(Math.min(length, progress * length + 0.5))
    const behind = line.getPointAtLength(Math.max(0, progress * length - 0.5))
    const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI
    // It sets down into the visitor's dot over the last of the way.
    const landing = clamp((1 - progress) / 0.08)
    plane.current.setAttribute(
      'transform',
      `translate(${here.x.toFixed(2)} ${here.y.toFixed(2)}) rotate(${angle.toFixed(1)}) scale(${(0.55 + 0.45 * landing).toFixed(3)})`,
    )
    plane.current.style.opacity = (shown * landing).toFixed(3)
    // The trail stops just short of the tail.
    trail.current.style.strokeDasharray = `${Math.max(0, progress - 0.07 * landing).toFixed(4)} 1`
    trail.current.style.opacity = trailShown.toFixed(3)
    ping.current.setAttribute('r', (1.6 + ring * 4).toFixed(2))
    ping.current.style.opacity = (ring > 0 ? 0.7 * (1 - ring) : 0).toFixed(3)
  }
  // The crossing `at` ms in: the plane comes in over the first quarter second, the visitor's dot
  // rings as it lands, and the trail fades at the end of the rest.
  const draw = (at: number, flight: number) =>
    place(
      at < flight ? easeInOut(at / flight) : 1,
      clamp(at / 250),
      clamp((flight + REST - at) / FADE),
      clamp((at - flight) / 900),
    )

  useEffect(() => {
    if (calm) {
      // The still frame: the plane most of the way over, its trail behind it.
      place(STILL, 1, 1, 0)
      return
    }
    if (!landed) {
      draw(0, FIRST)
      return
    }
    if (!running) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const state = clock.current
      const step = Math.min(64, now - last)
      last = now
      // Time eases towards its pace, so a hover speeds the plane up without a jolt.
      const pace = state.hurry ? HURRY : 1
      state.speed += (pace - state.speed) * Math.min(1, step / 180)
      state.at += step * state.speed
      if (state.at > state.flight + REST + PAUSE) {
        state.at = 0
        state.flight = CRUISE
      }
      draw(state.at, state.flight)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the drawing reads refs only
  }, [calm, landed, running])

  /** A press sends the plane off again, quickly; one already hurrying across is left to it. */
  const send = () => {
    play('select')
    if (calm) return
    const state = clock.current
    if (state.flight === FIRST && state.at < FIRST) return
    state.at = 0
    state.flight = FIRST
  }

  const km =
    city.lat === undefined || city.lon === undefined
      ? undefined
      : haversine(JAKARTA, { lat: city.lat, lon: city.lon })
  const label = km === undefined ? undefined : distanceLabel(km, readsMiles(city.countryCode))

  return (
    <>
      <span className="whitespace-nowrap">
        <button
          ref={root}
          type="button"
          aria-label={`A flight from Jakarta to ${city.name}: send the plane again`}
          className="livea-flight relative inline-block h-[1em] w-[3.4em] cursor-pointer rounded-sm align-[-0.15em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse' && canHover) clock.current.hurry = true
          }}
          onPointerLeave={() => {
            clock.current.hurry = false
          }}
          onClick={send}
        >
          <svg
            viewBox={`0 0 ${BOX.width} ${BOX.height}`}
            className="block size-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={`${id}trail`}
                gradientUnits="userSpaceOnUse"
                x1={FROM.x}
                x2={TO.x}
                y1="0"
                y2="0"
              >
                <stop offset="0" stopColor="var(--livea-from)" />
                <stop offset="0.36" stopColor="var(--livea-via-1)" />
                <stop offset="0.68" stopColor="var(--livea-via-2)" />
                <stop offset="1" stopColor="var(--livea-to)" />
              </linearGradient>
            </defs>
            {/* The route, dotted in the trail's colours, so it is never grey even between flights. */}
            <path
              ref={path}
              d={ARC}
              fill="none"
              stroke={`url(#${id}trail)`}
              strokeWidth={1.1}
              strokeDasharray="0.1 2.9"
              strokeLinecap="round"
              opacity={0.75}
            />
            <path
              ref={trail}
              d={ARC}
              pathLength={1}
              fill="none"
              stroke={`url(#${id}trail)`}
              strokeWidth={1.7}
              strokeLinecap="round"
              style={{ strokeDasharray: '0 1' }}
            />
            <circle
              ref={ping}
              cx={TO.x}
              cy={TO.y}
              r={1.6}
              fill="none"
              className="livea-flight-ping"
            />
            <circle cx={FROM.x} cy={FROM.y} r={2} className="livea-flight-from" />
            <circle cx={TO.x} cy={TO.y} r={2} className="livea-flight-to" />
            <g ref={plane} style={{ opacity: 0 }}>
              {/* The plane's rim, as a die-cut sticker has: the same outline, stroked (white on the
                  light page, the page's own dark on the dark one). */}
              <path d={PLANE} className="livea-flight-rim" />
              <path d={PLANE} className="livea-flight-plane" />
            </g>
          </svg>
        </button>{' '}
        {label !== undefined && <Distance label={label} shown={landed} />}
      </span>{' '}
      from you in{' '}
      <button
        type="button"
        className="relative inline-block cursor-help rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onPointerEnter={() => setTip(true)}
        onPointerLeave={() => setTip(false)}
        onFocus={() => setTip(true)}
        onBlur={() => setTip(false)}
        onClick={() => play('select')}
      >
        {city.name}
        <span
          role="tooltip"
          className={cn(
            'pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 isolate z-30 w-56 -translate-x-1/2 rounded-xl px-3 py-2 text-[12px] leading-[1.45] font-normal text-neutral-600 transition-[opacity,translate] duration-150 dark:text-neutral-300',
            tip ? 'opacity-100' : 'translate-y-0.5 opacity-0',
          )}
        >
          <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
          As the crow flies, from where your connection says you are.
        </span>
      </button>
    </>
  )
}

type Choice = 'stamp' | PreviewCity['name'] | 'unknown'

const [before, after] = aboutCopy.intro.split('Jakarta')

export function FlightArcDemo() {
  const stamp = useVisitorStamp()
  const [choice, setChoice] = useState<Choice>('Berlin')
  const preview = previewCities.find((each) => each.name === choice)
  const city: City | undefined =
    choice === 'stamp' && stamp
      ? { name: stamp.place.name, countryCode: stamp.place.countryCode }
      : preview
  const home = choice === 'Jakarta' || (choice === 'stamp' && stamp?.place.name.includes('Jakarta'))

  return (
    <>
      <Lead>
        {before}Jakarta
        {home ? (
          <span className="text-neutral-500 dark:text-neutral-400"> (hey, so are you)</span>
        ) : (
          city && (
            <>
              , <Flight key={city.name} city={city} />
            </>
          )
        )}
        {after}
      </Lead>
      <ChipRow label="Lab only, preview city:">
        {stamp && (
          <Chip pressed={choice === 'stamp'} onClick={() => setChoice('stamp')}>
            your stamp ({stamp.place.name})
          </Chip>
        )}
        {previewCities.map((each) => (
          <Chip key={each.name} pressed={choice === each.name} onClick={() => setChoice(each.name)}>
            {each.name}
          </Chip>
        ))}
        <Chip pressed={choice === 'unknown'} onClick={() => setChoice('unknown')}>
          unknown
        </Chip>
      </ChipRow>
    </>
  )
}
