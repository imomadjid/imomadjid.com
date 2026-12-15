import { play } from 'cuelume'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { pictorialStroke, pictorials } from '#/dev/postmark-pictorials'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead } from '../kit'
import { idleAttr, useIdle } from './idle'
import { intro } from './intro'
import { LAND_AT, useCalm, useCanHover, useDepartureMono, useJakartaTime } from './shared'

import './live-b.css'

// A tiny postage stamp before "Jakarta": Monas, the National Monument, as the site's own postmark
// die draws it, printed in the flag's red with a gold flame. Hovering picks it up, large enough
// to read, and franks it with today's date in Jakarta.

const monas = pictorials['jakarta-monas']
// The flame on top of Monas, from the same drawing, to print in a second ink.
const flame =
  'M46.8 16 C 45 12.5, 46.5 9.5, 49.5 5.2 C 50 8, 51 9, 52.3 10 C 52.4 9, 52.8 8.2, 53.4 7.6 C 55.4 10.6, 55.2 13.6, 53.2 16 Z'

const W = 50
const H = 64
const HOLE = 2.1
const STEP = 5
/** How much larger the stamp is in the hand. */
const ZOOM = 3.7

/** The perforations: a hole every STEP units around the paper's edge. */
function holes() {
  const dots: { x: number; y: number }[] = []
  for (let x = STEP / 2; x < W; x += STEP) dots.push({ x, y: 0 }, { x, y: H })
  for (let y = STEP / 2 + 0.4; y < H; y += STEP) dots.push({ x: 0, y }, { x: W, y })
  return dots
}
const perforations = holes()
const wave = (y: number) => `M33.4 ${y} q1.8 -2 3.6 0 t3.6 0 t3.6 0 t3.6 0`

function Stamp({ id, franked, date }: { id: string; franked: boolean; date: string }) {
  // `16 DEC 2026`, set as a date stamp sets it: the day over the year.
  const [dayOfMonth = '', month = '', year = ''] = date.split(' ')
  const day = `${dayOfMonth} ${month}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block size-full overflow-visible" aria-hidden="true">
      <defs>
        <mask id={`${id}-perf`}>
          <rect width={W} height={H} fill="white" />
          {perforations.map(({ x, y }) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={HOLE} fill="black" />
          ))}
        </mask>
        <linearGradient id={`${id}-red`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f04a36" />
          <stop offset="1" stopColor="#cf2338" />
        </linearGradient>
        <clipPath id={`${id}-panel`}>
          <rect x={5} y={5} width={W - 10} height={H - 10} rx={1} />
        </clipPath>
        <path id={`${id}-ring`} d="M6.2 45.5 a10.8 10.8 0 0 1 21.6 0" />
      </defs>
      <g mask={`url(#${id}-perf)`}>
        <rect width={W} height={H} className="liveb-stamp-paper" />
        <rect x={5} y={5} width={W - 10} height={H - 10} rx={1} fill={`url(#${id}-red)`} />
        <g clipPath={`url(#${id}-panel)`}>
          {/* A low sun behind the monument, a shade lighter than the field. */}
          <circle cx={25} cy={31} r={15} fill="#ff7a55" opacity={0.55} />
          <g transform="translate(8.4 7.5) scale(0.332)" className="liveb-stamp-line">
            <g {...pictorialStroke} strokeWidth={3.8}>
              {monas.draw(`${id}-monas`)}
            </g>
            <path
              d={flame}
              className="liveb-stamp-flame"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </g>
        </g>
        <text
          x={W / 2}
          y={H - 8.3}
          textAnchor="middle"
          fontSize={5.2}
          fontWeight={750}
          letterSpacing={0.9}
          className="liveb-stamp-letter"
        >
          JAKARTA
        </text>
        <text
          x={W - 7.5}
          y={12.2}
          textAnchor="end"
          fontSize={5}
          fontWeight={750}
          className="liveb-stamp-letter"
        >
          +7
        </text>
        {/* The cancellation: a date ring low on the stamp and wavy lines running off beside it. */}
        <g className={cn('liveb-stamp-cancel', franked && 'liveb-stamp-franked')}>
          <circle cx={17} cy={45.5} r={15} fill="none" strokeWidth={1.1} />
          <text fontSize={4.3} letterSpacing={0.5} stroke="none" className="liveb-stamp-date">
            <textPath href={`#${id}-ring`} startOffset="50%" textAnchor="middle">
              JAKARTA
            </textPath>
          </text>
          <text
            x={17}
            y={47.6}
            textAnchor="middle"
            fontSize={5.4}
            stroke="none"
            className="liveb-stamp-date"
          >
            {day}
          </text>
          <text
            x={17}
            y={54}
            textAnchor="middle"
            fontSize={4.6}
            stroke="none"
            className="liveb-stamp-date"
          >
            {year}
          </text>
          {[36.5, 41, 45.5, 50, 54.5].map((y) => (
            <path key={y} d={wave(y)} fill="none" strokeWidth={1} strokeLinecap="round" />
          ))}
        </g>
      </g>
    </svg>
  )
}

export function StampDemo() {
  useDepartureMono()
  const id = useId().replaceAll(':', '')
  const calm = useCalm()
  const canHover = useCanHover()
  const time = useJakartaTime()
  const [hover, setHover] = useState(false)
  const [held, setHeld] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const running = useIdle(button)
  const open = hover || held

  useEffect(() => {
    if (!held) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !button.current?.contains(event.target)) setHeld(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [held])

  return (
    <Lead>
      {intro.untilCity}
      <span className="whitespace-nowrap">
        {/* The slot is one em tall, so the stamp, taller than the line, can't change its height. */}
        <span className="relative mr-[0.3em] inline-block h-[1em] w-[1.3em]">
          <button
            ref={button}
            type="button"
            data-liveb-idle={idleAttr(running)}
            aria-label={`A Jakarta postage stamp: Monas, the National Monument${open && time ? `, franked ${time.dateLong}` : ''}`}
            aria-pressed={held}
            className={cn(
              'absolute -bottom-[0.36em] left-0 block h-[1.66em] w-[1.3em] cursor-pointer rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring',
              open && 'z-30',
            )}
            onPointerEnter={(event) => event.pointerType === 'mouse' && canHover && setHover(true)}
            onPointerLeave={() => setHover(false)}
            onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHover(true)}
            onBlur={() => {
              setHover(false)
              setHeld(false)
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              setHover(false)
              setHeld(false)
            }}
            onClick={() => {
              play('select')
              setHeld((was) => !was)
            }}
          >
            <span
              className="block size-full animate-postmark-press"
              // SAFETY: CSSProperties has no index for custom properties.
              style={{ '--land-delay': `${LAND_AT}ms` } as CSSProperties}
            >
              <motion.span
                className="block size-full origin-[50%_92%]"
                initial={false}
                animate={
                  open ? { scale: ZOOM, rotate: 3, y: '-0.5em' } : { scale: 1, rotate: 0, y: 0 }
                }
                transition={
                  calm ? { duration: 0 } : toMotion(open ? swiftui.snappy : swiftui.smooth)
                }
              >
                <span
                  className={cn(
                    'liveb-stamp block size-full',
                    !open && 'liveb-stamp-rock',
                    open && 'liveb-stamp-up',
                  )}
                >
                  <Stamp id={id} franked={open} date={time?.dateLong ?? ''} />
                </span>
              </motion.span>
            </span>
          </button>
        </span>
        Jakarta
      </span>
      {intro.afterCity}
    </Lead>
  )
}
