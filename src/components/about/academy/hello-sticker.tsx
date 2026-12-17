import { animate } from 'motion/react'
import type { AnimationPlaybackControls } from 'motion/react'
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import type { Ref } from 'react'

// WWDC25's “hellllllo” sticker, from the set Apple gave developers at WWDC25 (in the Developer
// app, and as pins for those who went), redrawn by hand from Apple's own pictures of it: the
// Macintosh “hello” with its l's run out into a rainbow. No Apple artwork file is used: every
// path here was drawn for this page, checked against the pictures at four times their size. A
// monoline script, each letter in its colour with a black hairline round it, all on one thick
// black outline, die-cut in white vinyl.

/** The pen's width, the hairline round each letter, the black outline and the white vinyl. */
const INK = 12.4
const HAIR = 1.6
const OUTLINE = 5.6
const VINYL = 6.4
/** The box the sticker's vinyl fills, in the drawing's units. */
const BOX = '0.6 -0.4 386 104'

const grey = '#d1d0ce'
const black = '#0b0b0c'
/** The l's in the order the sticker runs them: the six colours of Apple's old logo. */
const rainbow = ['#75ba21', '#fec529', '#fd671d', '#df261b', '#b01caa', '#009fde']
/** How far each l sits from the one before. */
const L_STEP = 33.2

type Stroke = {
  /** The pen's path. */
  d: string
  color: string
  /** How far right of the first l this one sits. */
  dx?: number
  /** A black wedge laid over the stroke once written, where the l's loop meets its stem. */
  cut?: string
  /** A flat-ended piece laid over where the stroke joins the one before, hiding the hairline. */
  bridge?: string
}

const lLoop = {
  d: 'M137 78C137 69 137.2 61 137.8 54C138.6 46 142.7 36 142.7 27C142.7 22 139.7 19 136.7 19C132.7 19 129.7 23 127.7 29C125.7 35 123.7 43 122.7 50',
  cut: 'M129.6 74.8L146.6 43.6L158 80Z',
}
const lStem = {
  d: 'M122.7 50C121.7 57 121.7 66 123.7 72C125.7 78 129.7 82 135.7 82C140.7 82 144.7 80 148.7 78C151.7 77 154.2 76 156.9 76',
  bridge: 'M124.9 39C124 43 123.3 46.5 122.7 50C122.1 54 121.9 58 121.9 62',
}

/** The strokes in the order the pen writes them. */
const strokes: Stroke[] = [
  {
    d: 'M19 80.5C24 78 29 74 32.5 70C36 66 39 61 40.8 56C42.5 51 43 46 43.7 40C44.3 34 45 28 47 23.5C49 19.5 52 18 55.5 18C59 18 61 21.5 61.2 26C61.4 32 59.5 37 56.5 43C52.5 51 46 60 43 68C41.5 73 40 78 39 84',
    color: grey,
  },
  {
    d: 'M39 84C39 79 39.5 73 41 67C42.5 61 47 55.5 52 52.5C55 51.2 58.5 51 61 52.5C63.5 54.5 64 58 64 62C64 68 63 75 65 80C67 84 72 85 77 83C86 80 95 74 99 68C102 63 103 55 99 51C95.5 48 89 50 86 56C84.2 59.5 84 62 84.3 65',
    color: grey,
  },
  {
    d: 'M84.3 65C84.8 71.5 87.5 78 92.5 81.5C97.5 84.5 104 84.5 109 82C113 80 118 77.5 123 76',
    color: grey,
    bridge: 'M84.3 56C83.9 60 84 62.5 84.3 65C84.6 68 85.5 71 87 74',
  },
  ...rainbow.flatMap((color, index): Stroke[] => [
    { ...lLoop, color, dx: index * L_STEP },
    { ...lStem, color, dx: index * L_STEP },
  ]),
  {
    d: 'M349.5 58C350 66 349 74 345 78.5C341 83 333 84 328 81.5C323 79 321.5 73 321.5 67C321.5 60 324 54 329 51.5C331.5 50.5 334 50.3 336.5 50.4',
    color: grey,
  },
  {
    d: 'M336.5 50.4C341 50.6 345 52.5 349 53.3C353 54 357 53.5 360.5 52C363 51 365.5 49.5 367 49',
    color: grey,
    bridge: 'M327 52.6C330 51 333 50.4 336.5 50.4C340 50.5 343 51.6 346 52.6',
  },
]
/** The o's counter, black inside the grey ring. */
const oCounter =
  'M335.5 54C343 54 346 61 345.5 68C345 75 341 79 335 79C329 79 326 73 326.5 66C327 59 330 54 335.5 54Z'
/** Which stroke closes the o, so its counter fills as that stroke ends. */
const O_CLOSES = strokes.length - 2

const round = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const
const shift = (dx = 0) => (dx ? `translate(${dx} 0)` : undefined)
/** How the pen writes it: 1.6 s, easing in and out. */
const writing = { duration: 1.6, ease: [0.45, 0, 0.25, 1] } as const

export type HelloHandle = {
  /** Writes it again from nothing; a call while the pen is writing is left alone. */
  write: () => void
}

/**
 * The “hellllllo” sticker, `width` em wide. It rests written out; `still` holds it so, and
 * otherwise it is unwritten until `write()`: the white vinyl is always there, and the black
 * outline and the letters come in behind the pen.
 */
export function HelloSticker({
  width,
  still,
  className,
  ref,
}: {
  width: number
  still: boolean
  className?: string
  ref?: Ref<HelloHandle>
}) {
  const id = `academy-hello-${useId().replaceAll(/[^\w-]/g, '')}`
  // Per stroke: the pen that uncovers it, the wider pen that uncovers the outline under it, and
  // the black inside it once it closes.
  const pens = useRef<(SVGPathElement | null)[]>([])
  const widePens = useRef<(SVGPathElement | null)[]>([])
  const closes = useRef<(SVGPathElement | null)[]>([])
  const letters = useRef<(SVGGElement | null)[]>([])
  const outline = useRef<SVGGElement>(null)
  const paint = useRef<(drawn: number) => void>(() => {})
  const pen = useRef<AnimationPlaybackControls | null>(null)

  // The pen goes through the strokes in turn, each for its share of the whole length. A mask
  // follows it per stroke, so a stroke shows only as far as it is written; the outline under
  // them all shows as far as any is, and the black inside a loop fills as the loop closes.
  // Once all is written the masks come off, so the sticker at rest is exactly the drawing.
  useLayoutEffect(() => {
    const lengths = pens.current.map((each) => each?.getTotalLength() ?? 1)
    const total = lengths.reduce((sum, length) => sum + length, 0)
    const starts = lengths.map((_, index) => lengths.slice(0, index).reduce((a, b) => a + b, 0))
    paint.current = (drawn: number) => {
      const done = drawn >= 1
      for (const [index, length] of lengths.entries()) {
        const share = Math.min(Math.max((drawn * total - (starts[index] ?? 0)) / length, 0), 1)
        for (const each of [pens.current[index], widePens.current[index]]) {
          each?.setAttribute('stroke-dashoffset', String(1 - share))
          // A round cap leaves a dot where an unwritten stroke starts.
          each?.setAttribute('visibility', share > 0 ? 'visible' : 'hidden')
        }
        closes.current[index]?.setAttribute('visibility', share >= 1 ? 'visible' : 'hidden')
        const letter = letters.current[index]
        if (done) letter?.removeAttribute('mask')
        else letter?.setAttribute('mask', `url(#${id}-pen-${index})`)
      }
      if (done) outline.current?.removeAttribute('mask')
      else outline.current?.setAttribute('mask', `url(#${id}-pen)`)
    }
  }, [id])

  useLayoutEffect(() => {
    pen.current?.stop()
    pen.current = null
    paint.current(still ? 1 : 0)
  }, [still])
  useEffect(() => () => pen.current?.stop(), [])

  useImperativeHandle(
    ref,
    () => ({
      write: () => {
        if (pen.current) return
        pen.current = animate(0, 1, {
          ...writing,
          onUpdate: (drawn) => paint.current(drawn),
          onComplete: () => {
            pen.current = null
          },
        })
      },
    }),
    [],
  )

  const all = strokes.map((stroke, index) => (
    <path key={index} d={stroke.d} transform={shift(stroke.dx)} />
  ))
  const penProps = (stroke: Stroke, strokeWidth: number) =>
    ({
      d: stroke.d,
      transform: shift(stroke.dx),
      pathLength: 1,
      strokeDasharray: '1 2',
      stroke: '#fff',
      strokeWidth,
      visibility: 'hidden',
      ...round,
    }) as const
  return (
    <svg
      viewBox={BOX}
      aria-hidden="true"
      className={className}
      style={{ width: `${width}em`, overflow: 'visible' }}
    >
      <defs>
        {strokes.map((stroke, index) => (
          <mask key={index} id={`${id}-pen-${index}`} maskUnits="userSpaceOnUse">
            <path
              ref={(element) => {
                pens.current[index] = element
              }}
              {...penProps(stroke, INK + 2 * HAIR + 2)}
            />
          </mask>
        ))}
        <mask id={`${id}-pen`} maskUnits="userSpaceOnUse">
          {strokes.map((stroke, index) => (
            <g key={index}>
              <path
                ref={(element) => {
                  widePens.current[index] = element
                }}
                {...penProps(stroke, INK + 2 * OUTLINE + 2)}
              />
              <path
                ref={(element) => {
                  closes.current[index] = element
                }}
                d={index === O_CLOSES ? `${stroke.d}${oCounter}` : stroke.d}
                transform={shift(stroke.dx)}
                fill="#fff"
                visibility="hidden"
              />
            </g>
          ))}
        </mask>
      </defs>
      {/* The white vinyl, cut round the outline. */}
      <g stroke="#fff" strokeWidth={INK + 2 * (OUTLINE + VINYL)} {...round}>
        {all}
      </g>
      {/* The black outline, and black where a stroke closes on itself. */}
      <g ref={outline}>
        <g stroke={black} strokeWidth={INK + 2 * OUTLINE} {...round}>
          {all}
        </g>
        <path d={oCounter} fill={black} />
        <g fill={black}>{all}</g>
      </g>
      {strokes.map((stroke, index) => (
        <g
          key={index}
          ref={(element) => {
            letters.current[index] = element
          }}
        >
          <g transform={shift(stroke.dx)} {...round}>
            <path d={stroke.d} stroke={black} strokeWidth={INK + 2 * HAIR} />
            <path d={stroke.d} stroke={stroke.color} strokeWidth={INK} />
            {stroke.cut && <path d={stroke.cut} fill={black} stroke="none" />}
            {stroke.bridge && (
              <path
                d={stroke.bridge}
                stroke={stroke.color}
                strokeWidth={INK}
                strokeLinecap="butt"
              />
            )}
          </g>
        </g>
      ))}
    </svg>
  )
}
