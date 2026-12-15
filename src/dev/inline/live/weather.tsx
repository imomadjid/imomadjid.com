import { play } from 'cuelume'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { cn } from '#/lib/utils'

import { aboutCopy, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import {
  Chip,
  ChipRow,
  GlassLayer,
  figures,
  sunPosition,
  useCanHover,
  useJakartaTime,
} from './shared'
import { skies, useJakartaWeather } from './weather-data'
import type { Sky, WeatherState } from './weather-data'

import './live-a.css'

// Jakarta's weather, happening on the word: the sun turning over it, clouds drifting across its
// top, rain falling through its letters, all the time, whatever the sky over Jakarta is doing now
// (Open-Meteo). The word takes the weather's colour. Everything is laid over the word, so the
// line it sits in never changes.

/** A repeatable 0 to 1 for the `index`th thing of a kind: the same on the server and the client. */
const scatter = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453
  return value - Math.floor(value)
}

/** How many drops are falling at once under `sky`: none unless it rains. */
function rainfall(sky: Sky) {
  if (sky === 'drizzle') return 7
  if (sky === 'rain') return 14
  if (sky === 'heavy rain') return 24
  if (sky === 'storm') return 20
  return 0
}

type Drop = { key: number; front: boolean; style: CSSProperties }
function dropsFor(count: number): Drop[] {
  return Array.from({ length: count }, (_, index) => {
    const duration = 720 + scatter(index, 1) * 380
    return {
      key: index,
      front: scatter(index, 2) < 0.4,
      // SAFETY: CSSProperties has no index for custom properties; these are strings.
      style: {
        '--x': `${(scatter(index, 3) * 104 - 2).toFixed(1)}%`,
        '--length': `${(0.2 + scatter(index, 4) * 0.16).toFixed(2)}em`,
        '--duration': `${duration.toFixed(0)}ms`,
        '--delay': `${(-scatter(index, 5) * duration * 3).toFixed(0)}ms`,
        '--still': scatter(index, 6).toFixed(2),
      } as CSSProperties,
    }
  })
}

function Rain({ drops, front }: { drops: Drop[]; front: boolean }) {
  return (
    <span className={cn('livea-wx-layer', front ? 'z-10' : '-z-10')}>
      {drops
        .filter((drop) => drop.front === front)
        .map((drop) => (
          <span key={drop.key} style={drop.style}>
            <span className="livea-drop" />
            <span className="livea-ripple" />
          </span>
        ))}
    </span>
  )
}

/** A soft cloud: three lobes on a flat base, shaded from `--livea-cloud-hi` down to `-lo`. */
function Cloud({
  fill,
  className,
  style,
}: {
  fill: string
  className?: string
  style: CSSProperties
}) {
  return (
    <svg viewBox="0 0 26 15" className={cn('livea-cloud', className)} style={style}>
      <g fill={`url(#${fill})`}>
        <circle cx="8" cy="9.6" r="4.6" />
        <circle cx="14" cy="6.8" r="6" />
        <circle cx="20" cy="10" r="4.2" />
        <rect x="3.4" y="9.6" width="20.8" height="4.6" rx="2.3" />
      </g>
    </svg>
  )
}

function Sun({ dim }: { dim: boolean }) {
  return (
    <svg viewBox="-12 -12 24 24" className={cn('livea-sun', dim && 'livea-sun-dim')}>
      {!dim && (
        <g className="livea-sun-rays">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
            <line key={turn} x1="0" y1="-7.6" x2="0" y2="-10.2" transform={`rotate(${turn})`} />
          ))}
        </g>
      )}
      <circle r="5.2" className="livea-sun-disc" />
    </svg>
  )
}

function Moon({ dim }: { dim: boolean }) {
  return (
    <svg viewBox="-12 -12 24 24" className={cn('livea-moon', dim && 'livea-sun-dim')}>
      <path d="M2.6-7.4A7.6 7.6 0 1 0 7.4 3.8 6.2 6.2 0 0 1 2.6-7.4Z" />
    </svg>
  )
}

const STAR = 'M0-4C.5-1.2 1.2-.5 4 0 1.2.5.5 1.2 0 4-.5 1.2-1.2.5-4 0-1.2-.5-.5-1.2 0-4Z'
const stars = [
  { left: '6%', bottom: '1.02em', size: '0.36em', period: '4.3s', delay: '-1s' },
  { left: '36%', bottom: '0.86em', size: '0.26em', period: '5.6s', delay: '-3s' },
  { left: '58%', bottom: '1.14em', size: '0.3em', period: '3.7s', delay: '-2s' },
]

// Clouds across the word's top, by how much of the sky they take: left edge, lift, width (em),
// and the seconds one drift takes.
const banks = {
  one: [{ left: '44%', lift: 0.76, width: 1.15, drift: 13 }],
  bank: [
    { left: '-4%', lift: 0.78, width: 1.2, drift: 14 },
    { left: '62%', lift: 0.74, width: 1.25, drift: 17 },
    { left: '28%', lift: 0.86, width: 1.45, drift: 11 },
  ],
} satisfies Record<string, { left: string; lift: number; width: number; drift: number }[]>

/** The sky over the word for `sky`, behind its letters and (rain, haze) in front of them. */
function Weather({ sky, day }: { sky: Sky; day: boolean }) {
  const id = `wx${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const drops = dropsFor(rainfall(sky))
  const clouds =
    sky === 'partly cloudy' ? banks.one : sky === 'clear' || sky === 'haze' ? [] : banks.bank
  const body = sky === 'clear' || sky === 'partly cloudy' || sky === 'haze'
  return (
    <span aria-hidden="true" className="contents">
      <span className="livea-wx-layer -z-10">
        <svg width="0" height="0" className="absolute">
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="1" y2="15">
            <stop offset="0" stopColor="var(--livea-cloud-hi)" />
            <stop offset="1" stopColor="var(--livea-cloud-lo)" />
          </linearGradient>
        </svg>
        {body && (day ? <Sun dim={sky === 'haze'} /> : <Moon dim={sky === 'haze'} />)}
        {!day &&
          sky === 'clear' &&
          stars.map((star) => (
            <svg
              key={star.left}
              viewBox="-4 -4 8 8"
              className="livea-star"
              style={{
                left: star.left,
                bottom: star.bottom,
                width: star.size,
                height: star.size,
                animationDuration: star.period,
                animationDelay: star.delay,
              }}
            >
              <path d={STAR} />
            </svg>
          ))}
        {clouds.map((cloud) => (
          <Cloud
            key={cloud.left}
            fill={id}
            style={{
              left: cloud.left,
              bottom: `${cloud.lift}em`,
              width: `${cloud.width}em`,
              animationDuration: `${cloud.drift}s`,
              animationDelay: `${-cloud.drift * 0.4}s`,
            }}
          />
        ))}
      </span>
      {sky === 'storm' && (
        <span className="livea-wx-layer z-10">
          <svg viewBox="0 0 10 16" className="livea-bolt">
            <path d="M6.2 0 1 8.6h3.3L2.9 16 9 6.6H5.5Z" />
          </svg>
        </span>
      )}
      {drops.length > 0 && <Rain drops={drops} front={false} />}
      {drops.length > 0 && <Rain drops={drops} front />}
      {sky === 'haze' && (
        <span className="livea-wx-layer z-10">
          <span className="livea-haze" style={{ bottom: '0.06em', animationDuration: '13s' }} />
          <span
            className="livea-haze"
            style={{ bottom: '0.34em', animationDuration: '17s', animationDelay: '-6s' }}
          />
          <span
            className="livea-haze"
            style={{ bottom: '0.66em', animationDuration: '11s', animationDelay: '-3s' }}
          />
        </span>
      )}
    </span>
  )
}

type Shown = { sky: Sky; day: boolean; says: string } | undefined

/** "Jakarta" under its own weather. `shown` undefined (still loading) is the plain word. */
function WeatherWord({ shown }: { shown: Shown }) {
  const canHover = useCanHover()
  const root = useRef<HTMLButtonElement>(null)
  const running = useAmbient(root)
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const open = hovered || pinned

  useEffect(() => {
    if (!pinned) return
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return
      setPinned(false)
    }
    const escape = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && setPinned(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [pinned])

  const rainy = shown !== undefined && rainfall(shown.sky) > 0
  return (
    <button
      ref={root}
      type="button"
      aria-label={shown ? `Jakarta: ${shown.says}` : 'Jakarta'}
      aria-expanded={open}
      data-sky={shown?.sky}
      data-day={shown ? shown.day : undefined}
      data-ambient={ambientAttr(running)}
      className="livea-wx relative isolate inline-block cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(true)}
      onBlur={() => {
        setHovered(false)
        setPinned(false)
      }}
      onClick={() => {
        play('select')
        setPinned((was) => !was)
      }}
    >
      {shown && <Weather key={`${shown.sky} ${shown.day}`} sky={shown.sky} day={shown.day} />}
      {/* The word keeps its wet width, so the line never moves as it gets wet and dries. */}
      <span aria-hidden="true" className="inline-grid [&>*]:[grid-area:1/1]">
        <span className="invisible font-[520]">Jakarta</span>
        <span className={cn('livea-wx-word', rainy && 'font-[520]')}>Jakarta</span>
      </span>
      {shown && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute bottom-[calc(100%+0.35em)] left-1/2 isolate z-30 -translate-x-1/2 rounded-full px-2.5 py-1 text-[12px] leading-4 font-medium whitespace-nowrap text-neutral-700 transition-[opacity,translate] duration-150 dark:text-neutral-200',
            figures,
            open ? 'opacity-100' : 'translate-y-0.5 opacity-0',
          )}
        >
          <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
          {shown.says}
        </span>
      )}
    </button>
  )
}

/** What the clock alone can say: the sun or the moon, with nothing claimed about the weather. */
function byTheClock(time: ReturnType<typeof useJakartaTime>): Shown {
  if (!time) return undefined
  return {
    sky: 'clear',
    day: sunPosition(time.now).elevation > -0.833,
    says: `${time.h12} in Jakarta`,
  }
}

function liveShown(state: WeatherState, time: ReturnType<typeof useJakartaTime>): Shown {
  if (state.status === 'loading') return undefined
  if (state.status === 'offline') return byTheClock(time)
  const { sky, day, temperature, label } = state.weather
  return { sky, day, says: `${temperature}° and ${label} right now` }
}

const [before, after] = aboutCopy.intro.split('Jakarta')

export function WeatherDemo() {
  const state = useJakartaWeather()
  const time = useJakartaTime()
  const [preview, setPreview] = useState<Sky | 'live'>('live')
  const [night, setNight] = useState(false)
  const shown: Shown =
    preview === 'live'
      ? liveShown(state, time)
      : { sky: preview, day: !night, says: `${preview}, ${night ? 'night' : 'day'} (a preview)` }
  const live =
    state.status === 'live'
      ? `${state.weather.temperature}°, ${state.weather.label}, ${state.weather.day ? 'day' : 'night'}`
      : state.status === 'offline'
        ? 'Open-Meteo unreachable: the clock’s sun or moon'
        : 'asking Open-Meteo'

  return (
    <>
      <Lead>
        {before}
        <WeatherWord shown={shown} />
        {after}
      </Lead>
      <ChipRow label="Lab only:">
        <Chip pressed={preview === 'live'} onClick={() => setPreview('live')}>
          live ({live})
        </Chip>
        {skies.map((sky) => (
          <Chip key={sky} pressed={preview === sky} onClick={() => setPreview(sky)}>
            {sky}
          </Chip>
        ))}
        <Chip pressed={night} onClick={() => setNight((was) => !was)}>
          at night
        </Chip>
      </ChipRow>
    </>
  )
}
