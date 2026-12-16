import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { useCalm, useCanHover } from '#/components/about/shared/media'
import { CompanyPill } from '#/components/about/work/pill'
import { cssSpring } from '#/lib/flight-springs'
import { spring, swiftui } from '#/lib/transition'
import { tw } from '#/lib/tw'

import type { ClarusSticker } from './clarus-sticker'
import type { HelloHandle, HelloSticker } from './hello-sticker'

// The Academy pill with two of WWDC25's stickers on its corner: “hellllllo”, which the pen writes
// as it lands, and pixel Clarus, who lands just after. They go on once the pill's pen sketch has
// given way to the glass pill. Hovering the pill fans them apart; pressing “hellllllo” writes it
// again, and pressing Clarus turns her round, as she turned in the Page Setup dialog. The two
// drawings load after the page has hydrated, as they show only once the pill has been drawn.

/** Clarus lands this long after “hellllllo” (ms). */
const CLARUS_AFTER = 240
/** Each sticker's width (em); academy.css tilts them. */
const HELLO_WIDTH = 5
const CLARUS_WIDTH = 2.3

const timing = (config: Parameters<typeof cssSpring>[0]) => {
  const { duration, easing } = cssSpring(config)
  return `${duration.toFixed(3)}s ${easing}`
}
// They slap on with a little give; the fan and the flip on `.snappy`, a press on `.interactive`.
const springs: CSSProperties & Record<`--academy-${string}`, string> = {
  '--academy-slap': timing(spring(0.45, 0.25)),
  '--academy-fan': timing(swiftui.snappy),
  '--academy-press': timing(swiftui.interactive),
}

const face = tw(
  'academy-face block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring',
)

type Art = { Hello: typeof HelloSticker; Clarus: typeof ClarusSticker }

/** The two stickers' drawings, once their modules have loaded. */
function useArt() {
  const [art, setArt] = useState<Art | null>(null)
  useEffect(() => {
    let live = true
    Promise.all([import('./hello-sticker'), import('./clarus-sticker')])
      .then(([hello, clarus]) => {
        if (live) setArt({ Hello: hello.HelloSticker, Clarus: clarus.ClarusSticker })
      })
      .catch(() => {
        // A chunk that won't load leaves the pill without its stickers.
      })
    return () => {
      live = false
    }
  }, [])
  return art
}

/** True `ms` after `on` turns true. */
function useAfter(on: boolean, ms: number) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!on) return
    const timer = window.setTimeout(() => setDone(true), ms)
    return () => window.clearTimeout(timer)
  }, [on, ms])
  return done
}

/**
 * “the Apple Developer Academy”: the Academy's glass pill, sketched in by the pen as the work
 * package draws it, with the WWDC25 stickers on its corner. The anchor for that phrase: “the”
 * stays on the line with the pill, so where the pill wraps, as in a phone's column, “hellllllo”
 * doesn't stand over the end of the line above. Its browser window opens under the pill, clear of
 * the stickers.
 */
export function AcademyPill() {
  const calm = useCalm()
  const canHover = useCanHover()
  const [shipped, setShipped] = useState(false)
  const clarusLate = useAfter(shipped, CLARUS_AFTER)
  const [fanned, setFanned] = useState(false)
  const [turned, setTurned] = useState(false)
  const hello = useRef<HelloHandle>(null)
  const art = useArt()
  const helloIn = shipped || calm
  const clarusIn = clarusLate || calm

  // The pen writes “hellllllo” as it lands.
  useEffect(() => {
    if (shipped && !calm && art) hello.current?.write()
  }, [shipped, calm, art])

  return (
    <span className="whitespace-nowrap">
      the{' '}
      <span
        className="relative mr-[0.14em] inline-block"
        style={springs}
        data-fanned={fanned || undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && canHover) setFanned(true)
        }}
        onPointerLeave={() => setFanned(false)}
      >
        <CompanyPill company="apple" windowBelow onShipped={() => setShipped(true)} />
        {art && (
          <>
            <span
              className="academy-sticker academy-hello absolute -top-[1.12em] right-[1.55em]"
              data-shown={helloIn || undefined}
              inert={!helloIn}
            >
              <button
                type="button"
                aria-label="hello, written again"
                data-cuelume-tap
                className={face}
                onClick={() => {
                  if (!calm) hello.current?.write()
                }}
              >
                <art.Hello
                  ref={hello}
                  width={HELLO_WIDTH}
                  still={calm}
                  className="academy-cut block h-auto"
                />
              </button>
            </span>
            <span
              className="academy-sticker academy-clarus absolute -top-[1.2em] -right-[0.85em]"
              data-shown={clarusIn || undefined}
              inert={!clarusIn}
            >
              <button
                type="button"
                aria-label="Clarus the dogcow, turned round"
                aria-pressed={turned}
                data-cuelume-select
                className={face}
                onClick={() => setTurned((now) => !now)}
              >
                <span className="academy-flip block">
                  <art.Clarus width={CLARUS_WIDTH} className="academy-cut block h-auto" />
                </span>
              </button>
            </span>
          </>
        )}
      </span>
    </span>
  )
}
