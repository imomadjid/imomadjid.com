import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { companyLogos, labAsset, useFontFace } from '../kit'
import { LAND_AT, useAfter } from './shared'

import './b.css'

// Objects that could carry a job title in a sentence, for comparing against the label tape: a
// staff ID badge with the company's own band, a brass desk nameplate, and a woven name tape.

export const roleObjects = ['ID badge', 'nameplate', 'name tape', 'label tape'] as const
export type RoleObject = (typeof roleObjects)[number]

/** What each employer's badge and cloth take from its mark. */
const companies = {
  docdraft: {
    logo: companyLogos.docdraft,
    band: 'linear-gradient(#0791ff, #3aa8ff)',
    strap: '#0791ff',
    /** Its mark is a blue gradient, printed white on the band. */
    whiteMark: true,
    cloth: ['#1d4ed8', '#1e40af', '#1e3a8a'],
    tilt: -1.5,
    sway: 5.6,
  },
  meetingAi: {
    logo: companyLogos.meetingAi,
    band: 'linear-gradient(#18181b, #3f3f46)',
    strap: '#27272a',
    whiteMark: false,
    cloth: ['#dc2626', '#b91c1c', '#991b1b'],
    tilt: 1.2,
    sway: 6.7,
  },
} as const
export type Company = keyof typeof companies

// SAFETY: custom properties are valid in a style object; CSSProperties doesn't list them.
const vars = (values: Record<`--${string}`, string>) => values as CSSProperties

/** The badge swings when flicked: once at a time, so a run of presses is one swing. */
function IdBadge({ title, company }: { title: string; company: Company }) {
  const reduced = useReducedMotion() ?? false
  const { logo, band, strap, whiteMark, tilt, sway } = companies[company]
  const swing = useMotionValue(0)
  const swinging = useRef(false)
  const flick = () => {
    play('tap')
    if (reduced || swinging.current) return
    swinging.current = true
    void animate(swing, [0, 9, -6, 3.5, -1.8, 0.7, 0], { duration: 1.7, ease: 'easeInOut' }).then(
      () => {
        swinging.current = false
      },
    )
  }
  return (
    <motion.button
      type="button"
      className="stickers-b-role cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
      style={{ rotate: swing, transformOrigin: '50% -0.2em' }}
      onClick={flick}
    >
      <span
        className="stickers-b-badge relative"
        style={vars({
          '--stickers-b-band': band,
          '--stickers-b-strap': strap,
          '--stickers-b-tilt': `${tilt}deg`,
          '--stickers-b-sway-time': `${sway}s`,
        })}
      >
        <span className="stickers-b-badge-band">
          <img
            src={logo}
            alt=""
            width={16}
            height={16}
            draggable={false}
            className={cn(whiteMark && 'brightness-0 invert')}
          />
        </span>
        <span className="stickers-b-badge-text">{title}</span>
      </span>
    </motion.button>
  )
}

function Nameplate({ title, company }: { title: string; company: Company }) {
  return (
    <span
      className="stickers-b-role stickers-b-plate"
      style={vars({ '--stickers-b-sheen-time': `${companies[company].sway + 1.6}s` })}
    >
      {title}
    </span>
  )
}

function NameTape({ title, company }: { title: string; company: Company }) {
  const [cloth, deep, edge] = companies[company].cloth
  return (
    <span
      className="stickers-b-role stickers-b-patch"
      style={vars({
        '--stickers-b-cloth': cloth,
        '--stickers-b-cloth-deep': deep,
        '--stickers-b-cloth-edge': edge,
      })}
    >
      {title}
    </span>
  )
}

const departure = { display: 'swap' } satisfies FontFaceDescriptors

/** Clear label-maker tape in Departure Mono, printing itself; a press prints it again. */
function LabelTape({ title }: { title: string }) {
  useFontFace('Departure Mono', labAsset('fonts/departure-mono-regular.woff2'), departure)
  const reduced = useReducedMotion() ?? false
  const ready = useAfter(LAND_AT)
  const [take, setTake] = useState(0)
  const letters = title.length + 1
  const feeding = ready && !reduced
  return (
    <motion.button
      type="button"
      className="relative -my-[0.3em] inline-block cursor-pointer align-baseline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      style={{
        rotate: 0.6,
        transformPerspective: 200,
        originX: 0,
        filter: 'drop-shadow(0 1px 1px rgb(0 0 0 / 0.2))',
      }}
      whileHover={reduced ? undefined : { rotateY: -8 }}
      transition={toMotion(swiftui.snappy)}
      onClick={() => {
        play('select')
        setTake((n) => n + 1)
      }}
    >
      <span
        key={take}
        className="block"
        style={
          feeding
            ? { animation: `stickers-feed ${letters * 45}ms steps(${letters}) both` }
            : reduced
              ? undefined
              : { clipPath: 'inset(0 100% 0 0)' }
        }
      >
        <span
          className="relative flex items-center rounded-[2px] bg-white/45 pr-[0.5em] pl-[0.62em] font-['Departure_Mono',monospace] text-[0.78em] leading-none tracking-[0.08em] text-neutral-900 uppercase shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.32)] [text-shadow:0_1px_0_rgb(255_255_255/0.7)] dark:bg-white/8 dark:text-neutral-100 dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.34)] dark:[text-shadow:0_-1px_0_rgb(0_0_0/0.6)]"
          style={{
            height: 'calc(1.35em / 0.78)',
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 0.32em 50%)',
          }}
        >
          {/* The plastic's sheen. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/0.5),transparent_45%)] dark:bg-[linear-gradient(180deg,rgb(255_255_255/0.16),transparent_45%)]"
          />
          {title}
        </span>
      </span>
    </motion.button>
  )
}

/** A job title as one of the objects, for the company it was held at. */
export function Role({ as, title, company }: { as: RoleObject; title: string; company: Company }) {
  if (as === 'ID badge') return <IdBadge title={title} company={company} />
  if (as === 'nameplate') return <Nameplate title={title} company={company} />
  if (as === 'name tape') return <NameTape title={title} company={company} />
  return <LabelTape title={title} />
}
