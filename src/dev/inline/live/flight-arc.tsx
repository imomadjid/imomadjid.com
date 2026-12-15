import { play } from 'cuelume'
import { animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import {
  Chip,
  ChipRow,
  GlassLayer,
  JAKARTA,
  LAND_AT,
  Rolling,
  figures,
  haversine,
  previewCities,
  useAfter,
  useCalm,
  useCanHover,
  useVisitorStamp,
} from './shared'
import type { PreviewCity } from './shared'

// A dashed flight arc from Jakarta to the visitor, drawn as the paragraph lands with a paper plane
// riding its tip, and the distance between them counting up.

// The SVG is 3.2em by 1em: 16 units to the em.
const ARC = 'M3 12.5 Q25.6 -3.5 48.2 12.5'
const LANDING = 0.86

function Plane({
  progress,
  path,
}: {
  progress: MotionValue<number>
  path: RefObject<SVGPathElement | null>
}) {
  const group = useRef<SVGGElement>(null)
  // The plane sits on the path at `progress`, turned along it.
  const place = (p: number) => {
    const line = path.current
    if (!line || !group.current) return
    const length = line.getTotalLength()
    const at = line.getPointAtLength(p * length)
    const ahead = line.getPointAtLength(Math.min(length, p * length + 0.5))
    const behind = line.getPointAtLength(Math.max(0, p * length - 0.5))
    const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI
    group.current.setAttribute(
      'transform',
      `translate(${at.x.toFixed(2)} ${at.y.toFixed(2)}) rotate(${angle.toFixed(1)})`,
    )
  }
  useMotionValueEvent(progress, 'change', place)
  useEffect(() => place(progress.get()))
  return (
    <g ref={group} transform="translate(3 12.5)">
      {/* A folded paper plane, nose to the right. */}
      <path
        d="M3 0 L-2.6 -2.3 L-1.2 0 L-2.6 2.3 Z"
        className="fill-neutral-50 stroke-neutral-500 dark:fill-neutral-900 dark:stroke-neutral-400"
        strokeWidth={0.6}
        strokeLinejoin="round"
      />
      <path
        d="M3 0 L-1.2 0"
        className="stroke-neutral-500 dark:stroke-neutral-400"
        strokeWidth={0.4}
      />
    </g>
  )
}

function Flight({ city }: { city: { name: string; lat?: number; lon?: number } }) {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const path = useRef<SVGPathElement>(null)
  const drawn = useMotionValue(calm ? 1 : 0)
  // The plane lands just short of the visitor's dot, so the dot still shows.
  const plane = useMotionValue(calm ? LANDING : 0)
  const maskId = `live-arc-${useId().replaceAll(':', '')}`
  const km =
    city.lat === undefined || city.lon === undefined
      ? undefined
      : Math.round(haversine(JAKARTA, { lat: city.lat, lon: city.lon }) / 100) * 100
  const [shown, setShown] = useState(calm ? km : 0)
  const [tip, setTip] = useState(false)
  const counting = useRef(0)

  const fly = () => {
    if (calm) return
    drawn.jump(0)
    plane.jump(0)
    animate(drawn, 1, { duration: 0.7, ease: 'easeOut' })
    animate(plane, LANDING, { duration: 0.7, ease: 'easeOut' })
    if (km === undefined) return
    // Seven beats, each rolling the digits over on Scritto.
    window.clearInterval(counting.current)
    let beat = 0
    counting.current = window.setInterval(() => {
      beat += 1
      setShown(Math.round((km * beat) / 7 / 100) * 100)
      if (beat >= 7) window.clearInterval(counting.current)
    }, 100)
  }

  useEffect(() => {
    if (landed) fly()
    return () => window.clearInterval(counting.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as the paragraph lands
  }, [landed, km])

  const distance = km === undefined ? '' : `${(shown ?? km).toLocaleString('en-US')} km`
  const values = km === undefined ? [] : [`${km.toLocaleString('en-US')} km`]

  return (
    <>
      <button
        type="button"
        aria-label={`Replay the flight from Jakarta to ${city.name}`}
        className="relative inline-block h-[1em] w-[3.2em] cursor-pointer rounded-sm align-[-0.15em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && fly()}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'mouse' || !canHover || calm) return
          animate(plane, 0, { duration: 0.6, ease: 'easeInOut' })
        }}
        onClick={() => {
          play('select')
          fly()
        }}
      >
        <svg viewBox="0 0 51.2 16" className="block size-full overflow-visible" aria-hidden="true">
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse">
              <motion.path
                d={ARC}
                fill="none"
                stroke="white"
                strokeWidth={3}
                style={{ pathLength: drawn }}
              />
            </mask>
          </defs>
          <path
            ref={path}
            d={ARC}
            fill="none"
            strokeWidth={1}
            strokeDasharray="2 3"
            strokeLinecap="round"
            mask={`url(#${maskId})`}
            className="stroke-neutral-400 dark:stroke-neutral-500"
          />
          <circle cx={3} cy={12.5} r={1.5} className="fill-red-500" />
          <circle cx={48.2} cy={12.5} r={1.5} className="fill-neutral-900 dark:fill-neutral-100" />
          <Plane progress={plane} path={path} />
        </svg>
      </button>{' '}
      {km !== undefined && (
        <>
          <span className={cn('text-neutral-500 dark:text-neutral-400', figures)}>
            <Rolling value={distance} values={values} duration={260} />
          </span>{' '}
        </>
      )}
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
            'pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 isolate z-30 w-60 -translate-x-1/2 rounded-xl px-3 py-2 text-[12px] leading-[1.45] font-normal text-neutral-600 transition-[opacity,translate] duration-150 dark:text-neutral-300',
            tip ? 'opacity-100' : 'translate-y-0.5 opacity-0',
          )}
        >
          <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
          Cloudflare’s guess from your connection, the same place your postmark names. As the crow
          flies.
        </span>
      </button>
    </>
  )
}

type Choice = 'stamp' | PreviewCity['name'] | 'unknown'

export function FlightArcDemo() {
  const stamp = useVisitorStamp()
  const [choice, setChoice] = useState<Choice>('Berlin')
  const preview = previewCities.find((city) => city.name === choice)
  const city =
    choice === 'stamp' && stamp
      ? { name: stamp.place.name }
      : preview
        ? { name: preview.name, lat: preview.lat, lon: preview.lon }
        : undefined
  const home = choice === 'Jakarta' || (choice === 'stamp' && stamp?.place.name.includes('Jakarta'))

  return (
    <>
      <Lead>
        Hey, I’m Imo. I’m a software engineer based in Jakarta
        {home ? (
          <span className="text-neutral-500 dark:text-neutral-400"> (hey, so are you)</span>
        ) : (
          city && (
            <>
              , <Flight key={city.name} city={city} />
            </>
          )
        )}
        , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
        engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <ChipRow label="Preview city:">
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
