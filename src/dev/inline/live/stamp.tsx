import { play } from 'cuelume'
import { motion } from 'motion/react'
import { useId, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import jakartaMarkup from '../../../../public/inline-lab/map/osm-jakarta-outline.svg?raw'
import { Lead, useGoogleFonts } from '../kit'
import {
  LAND_AT,
  firstPath,
  useCalm,
  useCanHover,
  useDepartureMono,
  useJakartaTime,
} from './shared'

// A tiny postage stamp before "Jakarta", rhyming with the pile of visitors' postmarks at the
// homepage's foot: pressed onto the page as the pile's stamps are, cancelled on hover.

const jakarta = firstPath(jakartaMarkup)
const W = 50
const H = 64
const HOLE = 2.1
const STEP = 5

/** The perforations: a hole every STEP units around the paper's edge. */
function holes() {
  const dots: { x: number; y: number }[] = []
  for (let x = STEP / 2; x < W; x += STEP) dots.push({ x, y: 0 }, { x, y: H })
  for (let y = STEP / 2 + 0.4; y < H; y += STEP) dots.push({ x: 0, y }, { x: W, y })
  return dots
}
const perforations = holes()

function Paper({ id }: { id: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block size-full overflow-visible" aria-hidden="true">
      <defs>
        <mask id={`${id}-perf`}>
          <rect width={W} height={H} fill="white" />
          {perforations.map(({ x, y }) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={HOLE} fill="black" />
          ))}
        </mask>
      </defs>
      <rect width={W} height={H} mask={`url(#${id}-perf)`} className="live-stamp-paper" />
      <rect
        x={5.5}
        y={5.5}
        width={W - 11}
        height={H - 11}
        fill="none"
        strokeWidth={0.8}
        className="live-stamp-ink"
        stroke="currentColor"
      />
      <path
        d={jakarta}
        transform={`translate(${W / 2 - 15} 12) scale(0.3)`}
        fill="currentColor"
        fillRule="evenodd"
        className="live-stamp-ink"
        opacity={0.85}
      />
      <circle cx={W / 2 + 0.6} cy={12 + 15.6} r={1.6} className="fill-red-500" />
      <text
        x={W - 8}
        y={H - 8.5}
        textAnchor="end"
        fontSize={5}
        className="live-stamp-ink fill-current [font-family:'Departure_Mono',monospace]"
      >
        UTC+7
      </text>
      <text
        x={8}
        y={H - 8.5}
        fontSize={5}
        className="live-stamp-ink fill-current [font-family:'Departure_Mono',monospace]"
      >
        ID
      </text>
    </svg>
  )
}

/** The cancellation: five wavy lines and a date ring, drawn across the stamp. */
function Cancel({ id, shown, date }: { id: string; shown: boolean; date: string }) {
  const calm = useCalm()
  const draw = (index: number) => ({
    initial: false as const,
    animate: { pathLength: shown ? 1 : 0, opacity: shown ? 1 : 0 },
    transition: shown
      ? {
          duration: calm ? 0 : 0.36,
          delay: calm ? 0 : index * 0.04,
          ease: [0.3, 0, 0.2, 1] as const,
        }
      : { duration: 0.15 },
  })
  const wave = (y: number) => `M40 ${y} c4 -3 8 -3 12 0 s8 3 12 0 s8 -3 12 0 s4 2 6 1.5`
  return (
    <svg
      viewBox="0 0 120 64"
      aria-hidden="true"
      className="live-stamp-cancel pointer-events-none absolute top-0 -left-[0.5em] h-full w-[3em] overflow-visible"
    >
      <defs>
        <path id={`${id}-ring`} d="M14 32 a17 17 0 1 1 34 0 a17 17 0 1 1 -34 0" />
      </defs>
      <motion.circle cx={31} cy={32} r={21} fill="none" strokeWidth={1.6} {...draw(0)} />
      <motion.circle cx={31} cy={32} r={12} fill="none" strokeWidth={1.2} {...draw(1)} />
      <motion.text
        fontSize={6.4}
        letterSpacing={0.4}
        className="[font-family:'Departure_Mono',monospace]"
        stroke="none"
        initial={false}
        animate={{ opacity: shown ? 1 : 0 }}
        transition={{ duration: calm ? 0 : 0.2, delay: shown && !calm ? 0.18 : 0 }}
      >
        <textPath href={`#${id}-ring`} startOffset="2%">
          {date} · JAKARTA ·
        </textPath>
      </motion.text>
      <motion.text
        x={31}
        y={34.2}
        textAnchor="middle"
        fontSize={6}
        className="[font-family:'Departure_Mono',monospace]"
        stroke="none"
        initial={false}
        animate={{ opacity: shown ? 1 : 0 }}
        transition={{ duration: calm ? 0 : 0.2, delay: shown && !calm ? 0.22 : 0 }}
      >
        WIB
      </motion.text>
      {[16, 24, 32, 40, 48].map((y, index) => (
        <motion.path key={y} d={wave(y)} fill="none" strokeWidth={1.5} {...draw(index + 2)} />
      ))}
    </svg>
  )
}

export function StampDemo() {
  useDepartureMono()
  useGoogleFonts('Caveat:wght@400..700')
  const id = useId().replaceAll(':', '')
  const calm = useCalm()
  const canHover = useCanHover()
  const time = useJakartaTime()
  const [hover, setHover] = useState(false)
  const [lifted, setLifted] = useState(false)
  const cancelled = hover || lifted

  return (
    <Lead>
      Hey, I’m Imo. I’m a software engineer based in{' '}
      <span className="relative inline-block whitespace-nowrap">
        <button
          type="button"
          aria-label="A Jakarta stamp. Yours is at the bottom of the homepage."
          aria-pressed={lifted}
          className="relative mx-[0.15em] inline-block h-[1.6em] w-[1.25em] -rotate-3 cursor-pointer rounded-[2px] align-[-0.35em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHover(true)}
          onPointerLeave={(event) => event.pointerType === 'mouse' && canHover && setHover(false)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHover(true)}
          onBlur={() => setHover(false)}
          onClick={(event) => {
            // A first tap on a touch screen cancels it; the next one lifts it.
            if (!canHover && event.detail > 0 && !hover && !lifted) {
              setHover(true)
              return
            }
            play('select')
            setLifted((was) => !was)
          }}
        >
          <motion.span
            className="absolute inset-0 block animate-postmark-press"
            // SAFETY: CSSProperties has no index for custom properties.
            style={{ '--land-delay': `${LAND_AT}ms` } as CSSProperties}
          >
            <motion.span
              className="live-stamp absolute inset-0 block"
              initial={false}
              animate={lifted ? { y: -3, scale: 1.08, rotate: 2 } : { y: 0, scale: 1, rotate: 0 }}
              transition={calm ? { duration: 0 } : toMotion(swiftui.smooth)}
              data-lifted={lifted || undefined}
            >
              <Paper id={id} />
            </motion.span>
          </motion.span>
          {time && <Cancel id={id} shown={cancelled} date={time.stamp} />}
        </button>
        Jakarta
        <span
          aria-hidden="true"
          className={cn(
            'live-note pointer-events-none absolute bottom-[calc(100%-0.1em)] left-[1.7em] z-20 -rotate-3 text-[19px] leading-none whitespace-nowrap text-neutral-500 dark:text-neutral-400',
            lifted && 'live-note-in',
          )}
        >
          yours is at the bottom of the homepage ↓
        </span>
      </span>
      , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
      engineering, and product makes me worthy of being called a design engineer.
    </Lead>
  )
}
