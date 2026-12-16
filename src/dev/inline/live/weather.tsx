import { play } from 'cuelume'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { cn } from '#/lib/utils'

import { aboutCopy, labAsset, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import { Chip, ChipRow, GlassLayer, figures, useCanHover } from './shared'
import { skies, useJakartaWeather } from './weather-data'
import type { Sky, WeatherState } from './weather-data'

import './weather.css'

// Jakarta's weather, happening on the word: one small 3D illustration per sky (Fluent UI Emoji
// 3D, in layers), parked over the word and moving calmly, all the time, whatever the sky over
// Jakarta is doing now (Open-Meteo). A cloud's rain falls behind the letters. The word takes the
// weather's colour. Everything is laid over the word, so the line it sits in never changes.

const art = {
  sun: labAsset('weather/layer-sun.png'),
  cloud: labAsset('weather/layer-cloud.png'),
  stormCloud: labAsset('weather/layer-cloud-storm.png'),
  bolt: labAsset('weather/layer-bolt.png'),
} as const

/** A repeatable 0 to 1 for the `index`th thing of a kind: the same on the server and the client. */
const scatter = (index: number, salt: number) => {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43_758.5453
  return value - Math.floor(value)
}

/** What each sky is made of: its clouds, how many drops fall at once and how long one takes. */
const scenes = {
  clear: {
    sun: true,
    cloud: undefined,
    behind: false,
    drops: 0,
    fall: 0,
    bolt: false,
    mist: false,
  },
  'partly cloudy': {
    sun: true,
    cloud: 'pale',
    behind: false,
    drops: 0,
    fall: 0,
    bolt: false,
    mist: false,
  },
  overcast: {
    sun: false,
    cloud: 'pale',
    behind: true,
    drops: 0,
    fall: 0,
    bolt: false,
    mist: false,
  },
  haze: { sun: false, cloud: 'pale', behind: false, drops: 0, fall: 0, bolt: false, mist: true },
  drizzle: {
    sun: false,
    cloud: 'pale',
    behind: false,
    drops: 4,
    fall: 1500,
    bolt: false,
    mist: false,
  },
  rain: {
    sun: false,
    cloud: 'pale',
    behind: false,
    drops: 7,
    fall: 1100,
    bolt: false,
    mist: false,
  },
  'heavy rain': {
    sun: false,
    cloud: 'storm',
    behind: false,
    drops: 11,
    fall: 900,
    bolt: false,
    mist: false,
  },
  storm: {
    sun: false,
    cloud: 'storm',
    behind: false,
    drops: 9,
    fall: 950,
    bolt: true,
    mist: false,
  },
} satisfies Record<
  Sky,
  {
    sun: boolean
    cloud: 'pale' | 'storm' | undefined
    behind: boolean
    drops: number
    fall: number
    bolt: boolean
    mist: boolean
  }
>

type Drop = { key: number; style: CSSProperties }
/** `count` drops spread evenly under the cloud, each on its own beat. */
function dropsFor(count: number, fall: number): Drop[] {
  return Array.from({ length: count }, (_, index) => {
    const duration = fall * (0.92 + scatter(index, 1) * 0.2)
    // Even slots across the cloud's base, shuffled a little, so drops never bunch up.
    const slot = (index + 0.5) / count + (scatter(index, 3) - 0.5) * (0.4 / count)
    // Every other beat of the golden ratio, so neighbours never fall side by side.
    const beat = (index * 0.618) % 1
    return {
      key: index,
      // SAFETY: CSSProperties has no index for custom properties; these are strings.
      style: {
        '--x': `${(slot * 1.04 - 0.4).toFixed(2)}em`,
        '--length': `${(0.24 + scatter(index, 4) * 0.12).toFixed(2)}em`,
        '--duration': `${duration.toFixed(0)}ms`,
        '--delay': `${(-beat * duration).toFixed(0)}ms`,
        '--still': (0.12 + ((index * 0.382 + 0.1) % 1) * 0.6).toFixed(2),
      } as CSSProperties,
    }
  })
}

// Fog's bars of mist, lying across the foot of the cloud: from the cloud's middle (em), up from
// the cloud's base (em), their width (em) and the seconds one slide takes.
const mist = [
  { x: -1.02, y: 0.04, width: 1.36, duration: 11, delay: 0 },
  { x: -0.3, y: 0.24, width: 1.18, duration: 13, delay: -5 },
  { x: -0.86, y: 0.44, width: 0.94, duration: 9, delay: -2 },
]

function Layer({ src, className }: { src: string; className: string }) {
  return (
    <span className={cn('wx-art', className)}>
      <img src={src} alt="" draggable={false} decoding="async" />
    </span>
  )
}

/** The sky over the word for `sky`: its rain, and over that its sun, clouds, mist and bolt. */
function Weather({ sky }: { sky: Sky }) {
  const scene = scenes[sky]
  return (
    <span aria-hidden="true" className="contents">
      {scene.drops > 0 && (
        <span className="wx-sky -z-30">
          {dropsFor(scene.drops, scene.fall).map((drop) => (
            <span key={drop.key} className="wx-drop" style={drop.style} />
          ))}
        </span>
      )}
      <span className="wx-sky -z-10">
        {scene.sun && (
          <span className="wx-art wx-sun">
            <img src={art.sun} alt="" draggable={false} decoding="async" className="wx-sun-rays" />
            <img src={art.sun} alt="" draggable={false} decoding="async" className="wx-sun-disc" />
          </span>
        )}
        {scene.behind && <Layer src={art.stormCloud} className="wx-cloud wx-cloud-behind" />}
        {scene.cloud && (
          <Layer
            src={scene.cloud === 'storm' ? art.stormCloud : art.cloud}
            className={cn('wx-cloud', scene.cloud === 'pale' && 'wx-pale')}
          />
        )}
        {scene.mist &&
          mist.map((bar) => (
            <span
              key={bar.y}
              className="wx-mist"
              // SAFETY: CSSProperties has no index for custom properties; these are strings.
              style={
                {
                  '--x': `${bar.x}em`,
                  '--y': `${bar.y}em`,
                  '--w': `${bar.width}em`,
                  '--duration': `${bar.duration}s`,
                  '--delay': `${bar.delay}s`,
                } as CSSProperties
              }
            />
          ))}
        {scene.bolt && <Layer src={art.bolt} className="wx-bolt" />}
      </span>
    </span>
  )
}

type Shown = { sky: Sky; says: string } | undefined

/** "Jakarta" under its own weather. `shown` undefined (loading, or offline) is the plain word. */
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

  const rainy = shown !== undefined && scenes[shown.sky].drops > 0
  return (
    <button
      ref={root}
      type="button"
      aria-label={shown ? `Jakarta: ${shown.says}` : 'Jakarta'}
      aria-expanded={open}
      data-sky={shown?.sky}
      data-ambient={ambientAttr(running)}
      className="wx relative isolate inline-block cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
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
      {shown && <Weather key={shown.sky} sky={shown.sky} />}
      {/* The word keeps its wet width, so the line never moves as it gets wet and dries. */}
      <span aria-hidden="true" className="inline-grid [&>*]:[grid-area:1/1]">
        <span className="invisible font-[520]">Jakarta</span>
        <span className={cn('wx-word', rainy && 'font-[520]')}>Jakarta</span>
      </span>
      {shown && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute bottom-[calc(100%+0.75em)] left-1/2 isolate z-30 -translate-x-1/2 rounded-full px-2.5 py-1 text-[12px] leading-4 font-medium whitespace-nowrap text-neutral-700 transition-[opacity,translate] duration-150 dark:text-neutral-200',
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

/** Live weather as the word shows it; nothing while it loads, and nothing claimed offline. */
function liveShown(state: WeatherState): Shown {
  if (state.status !== 'live') return undefined
  const { sky, temperature, label } = state.weather
  return { sky, says: `${temperature}° and ${label} right now` }
}

const [before, after] = aboutCopy.intro.split('Jakarta')

export function WeatherDemo() {
  const state = useJakartaWeather()
  const [preview, setPreview] = useState<Sky | 'live'>('live')
  const shown: Shown =
    preview === 'live' ? liveShown(state) : { sky: preview, says: `${preview} (a preview)` }
  const live =
    state.status === 'live'
      ? `${state.weather.temperature}°, ${state.weather.label}`
      : state.status === 'offline'
        ? 'Open-Meteo unreachable: the plain word'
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
      </ChipRow>
    </>
  )
}
