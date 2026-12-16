import { play } from 'cuelume'
import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { useSceneDark } from '#/components/about/shared/scene-dark'
import type { Sky } from '#/lib/about/jakarta-weather'
import { wallColor } from '#/lib/sunlit-scene'
import { cn } from '#/lib/utils'

import { FloatingLabel } from './floating-label'
import type { WeatherScene } from './weather-scene'
import { shownFor, useJakartaWeather } from './weather-store'

// “Jakarta”, standing in Jakarta's weather now: the word takes the sky's colours and a small sky
// of clouds, sun, rain, haze or lightning plays round it (weather-scene.tsx). Hovering, focusing
// or tapping it says what the weather is. At rest, until the weather and its sky have loaded once
// the word has come into focus, it is the plain word, at the width it keeps through every sky.

const loadScene = () => import('./weather-scene')

/** Skies the word is wet in: its letters swell a little, as wet ink does. */
const wet = new Set<Sky>(['drizzle', 'rain', 'heavy rain', 'storm'])

/** Loads the sky's scene into `setScene` once `wanted`. */
function useLoadScene(wanted: boolean, setScene: (scene: () => typeof WeatherScene) => void) {
  useEffect(() => {
    if (!wanted) return
    let live = true
    loadScene()
      .then((module) => live && setScene(() => module.WeatherScene))
      .catch(() => {
        // A chunk that won't load leaves the plain word.
      })
    return () => {
      live = false
    }
  }, [wanted, setScene])
}

/** Keeps `--jakarta-wall` on `root` the wall's colour, as the Sunlit renderer paints it. */
function useWallColour(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current
    if (!element) return
    const paint = (colour: string | null) =>
      colour
        ? element.style.setProperty('--jakarta-wall', colour)
        : element.style.removeProperty('--jakarta-wall')
    paint(wallColor.get())
    return wallColor.subscribe(paint)
  }, [root])
}

/** While the label is pinned, a press outside `root` or Escape puts it away. */
function useUnpin(
  pinned: boolean,
  setPinned: (pinned: boolean) => void,
  root: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!pinned) return
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return
      setPinned(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      play('close', { emphasis: 'subtle' })
      setPinned(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [pinned, setPinned, root])
}

export function WeatherWord() {
  const calm = useCalm()
  const canHover = useCanHover()
  const root = useRef<HTMLButtonElement>(null)
  const word = useRef<HTMLSpanElement>(null)
  const dark = useSceneDark(root)
  const inFocus = useInFocus(root)
  const shown = shownFor(useJakartaWeather(inFocus))
  const running = useOnScreen(root) && !calm
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const weather = useId()

  // The sky loads with the weather, once the word has come into focus, and comes in with it.
  const [Scene, setScene] = useState<typeof WeatherScene | null>(null)
  useLoadScene(inFocus, setScene)
  const sky = Scene && shown ? shown.sky : undefined
  // The letters' cut-out ring is the wall's colour.
  useWallColour(root)
  useUnpin(pinned, setPinned, root)

  return (
    <button
      ref={root}
      type="button"
      // Named by its word, so the sentence reads as written; the weather is its description.
      aria-label="Jakarta"
      aria-describedby={shown ? weather : undefined}
      data-sky={sky}
      data-cuelume-open={shown && !pinned ? '' : undefined}
      data-cuelume-close={pinned ? '' : undefined}
      data-cuelume-emphasis="subtle"
      className="jakarta-weather relative isolate inline-block cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(true)}
      onBlur={() => {
        setHovered(false)
        setPinned(false)
      }}
      onClick={() => shown && setPinned((was) => !was)}
    >
      {Scene && sky && (
        <Scene key={sky} sky={sky} running={running} calm={calm} dark={dark} word={word} />
      )}
      <WeatherLetters sky={sky} word={word} />
      {shown && (
        <WeatherSays anchor={root} open={hovered || pinned} says={shown.says} id={weather} />
      )}
    </button>
  )
}

/** The word's letters in the sky's colours, wet in a wet sky. */
function WeatherLetters({
  sky,
  word,
}: {
  sky: Sky | undefined
  word: RefObject<HTMLSpanElement | null>
}) {
  const wetNow = sky !== undefined && wet.has(sky)
  return (
    // The word keeps its wet width, so the line never moves as it gets wet and dries.
    <span aria-hidden="true" className="inline-grid *:[grid-area:1/1]">
      <span className="invisible font-[520]">Jakarta</span>
      {/* A ring of the wall's colour round the letters, so where a cloud, the sun or rain lies
          behind them they are cut out of it, as the sleeping avatar's Z's are. */}
      {sky && <span className={cn('jakarta-weather-halo', wetNow && 'font-[520]')}>Jakarta</span>}
      <span ref={word} className={cn('jakarta-weather-word', wetNow && 'font-[520]')}>
        Jakarta
      </span>
    </span>
  )
}

/** What the weather is: a glass label over the word while it is open, and the word's description. */
function WeatherSays({
  anchor,
  open,
  says,
  id,
}: {
  anchor: RefObject<HTMLElement | null>
  open: boolean
  says: string
  id: string
}) {
  return (
    <>
      <FloatingLabel
        anchor={anchor}
        open={open}
        gap={12}
        className="isolate rounded-full px-2.5 py-1 text-[12px] leading-4 font-medium whitespace-nowrap text-neutral-700 [font-variant-numeric:tabular-nums_slashed-zero] transition-[opacity,translate] duration-150 motion-reduce:transition-none dark:text-neutral-200 starting:translate-y-0.5 starting:opacity-0"
        closed="translate-y-0.5 opacity-0"
      >
        <span className="shadow-glass glass-surface pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-surface-1/80 backdrop-blur-md [@media(prefers-reduced-transparency:reduce)]:bg-surface-1 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none" />
        {says}
      </FloatingLabel>
      <span id={id} hidden>
        {says}
      </span>
    </>
  )
}
