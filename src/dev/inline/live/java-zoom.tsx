import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'

import indonesiaMarkup from '../../../../public/inline-lab/map/ne-indonesia.svg?raw'
import javaMarkup from '../../../../public/inline-lab/map/ne-java.svg?raw'
import { Lead } from '../kit'
import { LAND_AT, firstPath, useAfter, useCalm, useCanHover } from './shared'

// Java's outline as a long, flat ink glyph before "Jakarta". Hovering zooms the SVG's viewBox out
// to the whole archipelago inside the same inline box, so only its content shrinks.

// Both files are Natural Earth land, equirectangular with a cos(latitude) scale. Indonesia's
// spans 94.5° to 141.5° E and 6.5° N to 11.5° S in 480 x 184; Java's 105.1° to 114.7° E and
// 5.7° S to 8.9° S in 480 x 161, which in Indonesia's units is this box.
const WORLD = { x: 0, y: 0, width: 480, height: 184 }
const perLon = 480 / 47
const perLat = 184 / 18
const JAVA = {
  x: (105.1 - 94.5) * perLon,
  y: (6.5 + 5.7) * perLat,
  width: 9.6 * perLon,
  height: 3.2 * perLat,
}
const DOT = { x: 126.1, y: 129.9 }
// The glyph's box, in em: Java's own proportions, a touch wider.
const BOX = { width: 2.6, height: 0.9 }

// Indonesia's islands, split into their own outlines, then grouped west to east so they can
// focus in one after another. Java's own outlines are left out: the finer Java file draws it.
type Island = { d: string; x: number }
const islands: Island[] = firstPath(indonesiaMarkup)
  .split(/(?=M)/)
  .map((d) => {
    const xs = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((match) => Number(match[1]))
    const ys = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((match) => Number(match[2]))
    const x = (Math.min(...xs) + Math.max(...xs)) / 2
    const y = (Math.min(...ys) + Math.max(...ys)) / 2
    const inJava =
      x > JAVA.x && x < JAVA.x + JAVA.width && y > JAVA.y - 2 && y < JAVA.y + JAVA.height + 2
    return { d, x, inJava }
  })
  .filter((island) => !island.inJava)
// Sumatra, Borneo, Sulawesi and Papua, with the small islands between them: about 90 units of
// longitude each.
const bands = [0, 1, 2, 3, 4, 5].map((band) =>
  islands
    .filter((island) => Math.min(5, Math.floor(island.x / 85)) === band)
    .map((island) => island.d)
    .join(''),
)
const javaPath = firstPath(javaMarkup)

function Band({ d, focus, blurAt }: { d: string; focus: MotionValue<number>; blurAt: number }) {
  // 2px of blur on screen, in the zoomed-out viewBox's units.
  const deviation = useTransform(focus, (value) => (1 - value) * 2 * blurAt)
  const id = `live-java-band-${d.length}`
  return (
    <>
      <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
        <motion.feGaussianBlur stdDeviation={deviation} />
      </filter>
      <motion.path d={d} fill="currentColor" filter={`url(#${id})`} style={{ opacity: focus }} />
    </>
  )
}

const viewBoxOf = (box: typeof WORLD) => `${box.x} ${box.y} ${box.width} ${box.height}`

export function JavaGlyph() {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const [out, setOut] = useState(false)

  const x = useMotionValue(JAVA.x)
  const y = useMotionValue(JAVA.y)
  const width = useMotionValue(JAVA.width)
  const height = useMotionValue(JAVA.height)
  const viewBox = useTransform(() => `${x.get()} ${y.get()} ${width.get()} ${height.get()}`)
  // Units per screen pixel: the glyph is about 42px wide.
  const unitsPerPx = useTransform(width, (value) => value / (BOX.width * 16))
  const dotRadius = useTransform(unitsPerPx, (value) => value * 1.5)
  const focuses = [
    useMotionValue(0),
    useMotionValue(0),
    useMotionValue(0),
    useMotionValue(0),
    useMotionValue(0),
    useMotionValue(0),
  ]

  useEffect(() => {
    if (calm) return
    const to = out ? WORLD : JAVA
    const motion = toMotion(swiftui.smooth)
    const runs = [
      animate(x, to.x, motion),
      animate(y, to.y, motion),
      animate(width, to.width, motion),
      animate(height, to.height, motion),
      ...focuses.map((focus, index) =>
        animate(
          focus,
          out ? 1 : 0,
          out
            ? { duration: 0.35, delay: 0.08 + index * 0.04, ease: 'easeOut' }
            : { duration: 0.18, ease: 'easeIn' },
        ),
      ),
    ]
    return () => {
      for (const run of runs) run.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- motion values are stable
  }, [out, calm])

  // The one ring Jakarta sends out as the paragraph lands, in screen pixels.
  const ring = useMotionValue(0)
  const ringRadius = useTransform(() => (3 + ring.get() * 6) * unitsPerPx.get())
  const ringOpacity = useTransform(ring, (value) => (value === 0 ? 0 : 0.5 * (1 - value)))
  useEffect(() => {
    if (!landed || calm) return
    const run = animate(ring, 1, { duration: 0.9, ease: 'easeOut' })
    return () => run.stop()
  }, [landed, calm, ring])

  const glyph = (box: { viewBox: string | MotionValue<string>; zoomedOut: boolean }) => (
    <motion.svg
      viewBox={box.viewBox}
      aria-hidden="true"
      className="block h-full w-full overflow-hidden"
      preserveAspectRatio="xMidYMid meet"
    >
      {!calm &&
        bands.map((d, index) => (
          <Band
            key={d.length}
            d={d}
            focus={focuses[index]}
            blurAt={WORLD.width / (BOX.width * 16)}
          />
        ))}
      {calm && box.zoomedOut && <path d={bands.join('')} fill="currentColor" />}
      <path
        d={javaPath}
        fill="currentColor"
        transform={`translate(${JAVA.x} ${JAVA.y}) scale(${JAVA.width / 480} ${JAVA.height / 161})`}
      />
      <motion.circle
        cx={DOT.x}
        cy={DOT.y}
        r={calm ? (box.zoomedOut ? 1.5 * 11.5 : 1.5 * 2.36) : dotRadius}
        className="fill-red-500"
      />
      {!calm && (
        <motion.circle
          cx={DOT.x}
          cy={DOT.y}
          r={ringRadius}
          fill="none"
          strokeWidth={unitsPerPx}
          className="stroke-red-500"
          style={{ opacity: ringOpacity }}
        />
      )}
    </motion.svg>
  )

  return (
    <button
      type="button"
      aria-label="Java, Indonesia: zoom out to the archipelago"
      aria-pressed={out}
      className="relative inline-block cursor-default rounded-sm align-baseline text-neutral-300 transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring aria-pressed:text-neutral-400 dark:text-neutral-700 dark:aria-pressed:text-neutral-500"
      style={{ width: `${BOX.width}em`, height: `${BOX.height}em` }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setOut(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && canHover && setOut(false)}
      onFocus={() => setOut(true)}
      onBlur={() => setOut(false)}
      onClick={(event) => {
        if (event.detail > 0 && canHover) return
        setOut((was) => !was)
      }}
    >
      {calm ? (
        <span className="relative block size-full">
          <span
            className="absolute inset-0 transition-opacity duration-150"
            style={{ opacity: out ? 0 : 1 }}
          >
            {glyph({ viewBox: viewBoxOf(JAVA), zoomedOut: false })}
          </span>
          <span
            className="absolute inset-0 transition-opacity duration-150"
            style={{ opacity: out ? 1 : 0 }}
          >
            {glyph({ viewBox: viewBoxOf(WORLD), zoomedOut: true })}
          </span>
        </span>
      ) : (
        glyph({ viewBox, zoomedOut: out })
      )}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute top-[calc(100%+6px)] left-1/2 z-30 rounded-full border border-neutral-500/15 bg-surface-1 px-2 py-0.5 text-[12px] leading-4 whitespace-nowrap text-neutral-500 shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
        initial={false}
        animate={out ? { opacity: 1, x: '-50%', y: 0 } : { opacity: 0, x: '-50%', y: -3 }}
        transition={
          out ? { ...toMotion(swiftui.smooth), delay: calm ? 0 : 0.15 } : { duration: 0.1 }
        }
      >
        Java, Indonesia
      </motion.span>
    </button>
  )
}

export function JavaZoomDemo() {
  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in <JavaGlyph /> Jakarta, but in the fast-paced,
      messy world of tech we’re in, I like to think my love for design, engineering, and product
      makes me worthy of being called a design engineer.
    </Lead>
  )
}
