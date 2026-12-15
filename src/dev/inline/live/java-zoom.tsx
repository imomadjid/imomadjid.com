import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'

import indonesiaMarkup from '../../../../public/inline-lab/map/ne-indonesia.svg?raw'
import javaMarkup from '../../../../public/inline-lab/map/ne-java.svg?raw'
import { aboutCopy, Lead } from '../kit'
import { ambientAttr, useAmbient } from './ambient'
import { LAND_AT, firstPath, useAfter, useCalm, useCanHover } from './shared'

import './live-a.css'

// Java as a little die-cut island before "Jakarta": green land, a white rim, Jakarta a red dot
// that sends out a slow ring. Hovering the island or the word zooms the SVG's viewBox out to the
// whole archipelago in the same inline box, so only its content shrinks. Nothing clips it: the
// SVG overflows its box, so the islands focus in whole.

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
const BOX = { width: 3.1, height: 1.05 }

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
// Java with Madura, without the islets off its coast: at this size each is under a pixel, and
// the die-cut rim would turn it into a white blob.
const javaPath = firstPath(javaMarkup)
  .split(/(?=M)/)
  .filter((d) => {
    const points = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)]
    const xs = points.map((match) => Number(match[1]))
    const ys = points.map((match) => Number(match[2]))
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) > 40
  })
  .join('')

function Band({
  d,
  focus,
  blurAt,
  rim,
}: {
  d: string
  focus: MotionValue<number>
  blurAt: number
  rim: MotionValue<number>
}) {
  // 2px of blur on screen, in the zoomed-out viewBox's units.
  const deviation = useTransform(focus, (value) => (1 - value) * 2 * blurAt)
  // One filter a band and a glyph: two glyphs on a page would otherwise share the first one's.
  const id = `live-java-band-${useId().replaceAll(/[^a-zA-Z0-9]/g, '')}`
  return (
    <>
      <filter id={id} x="-30%" y="-30%" width="160%" height="160%">
        <motion.feGaussianBlur stdDeviation={deviation} />
      </filter>
      <motion.path
        d={d}
        className="livea-java-land"
        strokeWidth={rim}
        filter={`url(#${id})`}
        style={{ opacity: focus }}
      />
    </>
  )
}

const viewBoxOf = (box: typeof WORLD) => `${box.x} ${box.y} ${box.width} ${box.height}`
// Java's own file is drawn through this scale, so its rim is set in that file's units.
const JAVA_SCALE = JAVA.width / 480
// Units per screen pixel for a view box fitted into the glyph's box (at the lab's 16px).
const pxPer = (box: { width: number; height: number }) =>
  Math.max(box.width / (BOX.width * 16), box.height / (BOX.height * 16))
// The die-cut rim, in screen px: thinner zoomed out, where the islands are a few px across.
const RIM = { near: 1.1, far: 0.45 }

export function JavaGlyph() {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(LAND_AT)
  const [out, setOut] = useState(false)
  const root = useRef<HTMLButtonElement>(null)
  const running = useAmbient(root)

  const x = useMotionValue(JAVA.x)
  const y = useMotionValue(JAVA.y)
  const width = useMotionValue(JAVA.width)
  const height = useMotionValue(JAVA.height)
  const viewBox = useTransform(() => `${x.get()} ${y.get()} ${width.get()} ${height.get()}`)
  const unitsPerPx = useTransform(() => pxPer({ width: width.get(), height: height.get() }))
  const dotRadius = useTransform(unitsPerPx, (value) => value * 1.6)
  const dotRing = useTransform(unitsPerPx, (value) => value * 1.6)
  const rim = useTransform(() => {
    const zoomed = (width.get() - JAVA.width) / (WORLD.width - JAVA.width)
    return (RIM.near + (RIM.far - RIM.near) * zoomed) * 2 * unitsPerPx.get()
  })
  const javaRim = useTransform(rim, (value) => value / JAVA_SCALE)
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

  // The ring Jakarta sends out, in screen pixels: once as the paragraph lands, then slowly again
  // and again while the glyph is on screen.
  const ring = useMotionValue(0)
  const ringRadius = useTransform(() => (2.5 + ring.get() * 6.5) * unitsPerPx.get())
  const ringOpacity = useTransform(ring, (value) => (value === 0 ? 0 : 0.7 * (1 - value)))
  useEffect(() => {
    if (!landed || !running) return
    ring.jump(0)
    const run = animate(ring, 1, {
      duration: 1.6,
      ease: 'easeOut',
      repeat: Infinity,
      repeatDelay: 2.2,
    })
    return () => {
      run.stop()
      ring.jump(0)
    }
  }, [landed, running, ring])

  const glyph = (box: { viewBox: string | MotionValue<string>; zoomedOut: boolean }) => {
    // With reduced motion each still glyph has its own fixed scale.
    const still = pxPer(box.zoomedOut ? WORLD : JAVA)
    const stillRim = (box.zoomedOut ? RIM.far : RIM.near) * 2 * still
    return (
      <motion.svg
        viewBox={box.viewBox}
        aria-hidden="true"
        className="livea-java-glyph block h-full w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        {!calm &&
          bands.map((d, index) => (
            <Band key={d.length} d={d} focus={focuses[index]} blurAt={pxPer(WORLD)} rim={rim} />
          ))}
        {calm && box.zoomedOut && (
          <path d={bands.join('')} className="livea-java-land" strokeWidth={stillRim} />
        )}
        <motion.path
          d={javaPath}
          className="livea-java-land"
          strokeWidth={calm ? stillRim / JAVA_SCALE : javaRim}
          transform={`translate(${JAVA.x} ${JAVA.y}) scale(${JAVA_SCALE} ${JAVA.height / 161})`}
        />
        {!calm && (
          <motion.circle
            cx={DOT.x}
            cy={DOT.y}
            r={ringRadius}
            fill="none"
            strokeWidth={unitsPerPx}
            className="livea-java-ring"
            style={{ opacity: ringOpacity }}
          />
        )}
        <motion.circle
          cx={DOT.x}
          cy={DOT.y}
          r={calm ? 1.6 * still : dotRadius}
          strokeWidth={calm ? 1.6 * still : dotRing}
          className="livea-java-dot"
        />
      </motion.svg>
    )
  }

  return (
    <button
      ref={root}
      type="button"
      aria-label="Jakarta, on Java: zoom out to the archipelago"
      aria-pressed={out}
      data-ambient={ambientAttr(running)}
      className="livea-java cursor-default rounded-md whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setOut(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && canHover && setOut(false)}
      onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOut(true)}
      onBlur={() => setOut(false)}
      onClick={(event) => {
        // A mouse is already hovering it; a tap or a key toggles.
        if (event.detail > 0 && canHover) return
        setOut((was) => !was)
      }}
    >
      <span
        aria-hidden="true"
        className="relative inline-block align-baseline"
        style={{ width: `${BOX.width}em`, height: `${BOX.height}em` }}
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
      </span>{' '}
      Jakarta
    </button>
  )
}

const [before, after] = aboutCopy.intro.split('Jakarta')

export function JavaZoomDemo() {
  return (
    <Lead>
      {before}
      <JavaGlyph />
      {after}
    </Lead>
  )
}
