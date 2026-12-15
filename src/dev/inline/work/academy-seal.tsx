import { play } from 'cuelume'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { springOf, stepSprings } from '#/lib/flight-springs'
import { swiftui } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { AcademyPara } from './copy'
import { useLive } from './live'
import { appleMark } from './logo-paths'
import { Pill, PillGlass, relRect, useCalm, useHoverCard } from './shared'

// The Academy pill wears a small gold seal where its logo was, a glint turning on its foil.
// Hovering the pill lifts its glass off the words, which stay put and crisp: the glass rises,
// gathers into a circle and becomes the seal grown large, lettered with the Academy, the cohort
// and the year.

/** The open seal's diameter on screen, its drawing's own box, and the size it rests at. */
const SEAL = 84
const BOX = 78
const HOME = 24
const GAP = 12
const LETTER_R = 26.2
// Over the top, read clockwise; along the foot, read left to right. Degrees of the ring each.
const lettering = [
  { text: 'APPLE DEVELOPER ACADEMY', span: 196, foot: false },
  { text: 'COHORT 8 · 2025', span: 122, foot: true },
]
// The two stops between them, in degrees round from the top.
const stops = [(196 / 2 + 180 - 122 / 2) / 2, 360 - (196 / 2 + 180 - 122 / 2) / 2]

const apple = appleMark.join(' ')

/** A scalloped disc's edge: `count` round bumps on a circle of radius `r` about (c, c). */
function scallops(c: number, r: number, count: number) {
  const at = (index: number) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2
    return `${(c + r * Math.cos(angle)).toFixed(2)},${(c + r * Math.sin(angle)).toFixed(2)}`
  }
  const bump = ((2 * Math.PI * r) / count) * 0.62
  let d = `M${at(0)}`
  for (let index = 1; index <= count; index++)
    d += ` A${bump.toFixed(2)},${bump.toFixed(2)} 0 0 1 ${at(index)}`
  return `${d}Z`
}
const edge = scallops(BOX / 2, 36.4, 22)

/**
 * The seal's face: gold foil with a scalloped edge, a beaded ring, the apple pressed into its
 * middle, and its lettering, which shows by `--seal-lettered` (too small to read in the pill).
 */
function SealFace({ turning }: { turning: boolean }) {
  const id = useId()
  const c = BOX / 2
  const r = LETTER_R
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${BOX} ${BOX}`} className="block size-full">
      <defs>
        <linearGradient id={`${id}-foil`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#fdeeb0" />
          <stop offset="0.34" stopColor="#ecc65c" />
          <stop offset="0.68" stopColor="#cf9a26" />
          <stop offset="1" stopColor="#f1d27e" />
        </linearGradient>
        <linearGradient id={`${id}-field`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#f7dc86" />
          <stop offset="0.55" stopColor="#e3b647" />
          <stop offset="1" stopColor="#d8a534" />
        </linearGradient>
        <linearGradient id={`${id}-glint`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-edge`}>
          <path d={edge} />
        </clipPath>
        {/* Two rings for the lettering to run on, each with its middle where the words centre:
            from the foot clockwise (its middle at the top), and from the top anticlockwise (its
            middle at the foot, where letters then stand upright). */}
        <path id={`${id}-over`} d={`M ${c} ${c + r} a ${r} ${r} 0 1 1 0.01 0`} />
        <path id={`${id}-under`} d={`M ${c} ${c - r} a ${r} ${r} 0 1 0 0.01 0`} />
      </defs>
      <path d={edge} fill={`url(#${id}-foil)`} stroke="#a8791a" strokeWidth={0.6} />
      <circle
        cx={c}
        cy={c}
        r={33.4}
        fill={`url(#${id}-field)`}
        stroke="#fff3c2"
        strokeWidth={0.5}
      />
      {/* A beaded ring, which is the seal's texture at the size it rests at. */}
      <circle
        cx={c}
        cy={c}
        r={31.2}
        fill="none"
        stroke="#a8791a"
        strokeWidth={1}
        strokeLinecap="round"
        strokeDasharray="0.01 2.45"
      />
      {/* The lettering, engraved: a light edge under each dark letter. */}
      <g className="work-seal-lettering">
        <g className={cn(turning && 'work-seal-turn')} style={{ transformOrigin: `${c}px ${c}px` }}>
          {[
            { dy: 0.5, fill: '#fff6cf' },
            { dy: 0, fill: '#6f4a08' },
          ].map((pass) => (
            <g key={pass.fill} fill={pass.fill} transform={`translate(0 ${pass.dy})`}>
              {lettering.map((line) => (
                <text
                  key={line.text}
                  fontSize={5.9}
                  fontWeight={650}
                  textAnchor="middle"
                  dominantBaseline="central"
                  textLength={(line.span / 180) * Math.PI * r}
                  lengthAdjust="spacing"
                >
                  <textPath href={`#${id}-${line.foot ? 'under' : 'over'}`} startOffset="50%">
                    {line.text}
                  </textPath>
                </text>
              ))}
              {stops.map((turn) => (
                <circle
                  key={turn}
                  cx={c + r * Math.sin((turn * Math.PI) / 180)}
                  cy={c - r * Math.cos((turn * Math.PI) / 180)}
                  r={0.85}
                />
              ))}
            </g>
          ))}
        </g>
      </g>
      {/* The apple on its own field, pressed in. Small in the pill, it fills the seal's middle. */}
      <g className="work-seal-core" style={{ transformOrigin: `${c}px ${c}px` }}>
        <circle cx={c} cy={c} r={20.4} fill="none" stroke="#a8791a" strokeWidth={0.7} />
        <circle cx={c} cy={c} r={19.2} fill={`url(#${id}-foil)`} />
        <g transform={`translate(${c - 11.3} ${c - 12.2}) scale(0.31)`}>
          <path d={apple} fill="#fff6cf" transform="translate(0 2)" />
          <path d={apple} fill="#6f4a08" />
        </g>
      </g>
      {/* A glint crossing the foil as it catches the light. */}
      <g clipPath={`url(#${id}-edge)`}>
        <rect
          className="work-seal-glint"
          x={-BOX}
          y={-BOX}
          width={BOX * 3}
          height={BOX * 3}
          fill={`url(#${id}-glint)`}
          style={{ transformOrigin: `${c}px ${c}px` }}
        />
      </g>
    </svg>
  )
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const mix = (from: number, to: number, share: number) => from + (to - from) * share
const lift = springOf(swiftui.smooth)

export function AcademySeal() {
  const calm = useCalm()
  const frame = useRef<HTMLDivElement>(null)
  const live = useLive(frame)
  const hover = useHoverCard<'apple'>({ openDelay: 180, closeDelay: 140 })
  const pill = useRef<HTMLElement | null>(null)
  const home = useRef<HTMLSpanElement>(null)
  const glass = useRef<HTMLDivElement>(null)
  const seal = useRef<HTMLDivElement>(null)
  const state = useRef({ values: [0], velocities: [0] })
  const raf = useRef(0)
  const repaint = useRef<() => void>(undefined)
  // Each rise turns the ring afresh.
  const [take, setTake] = useState(0)
  const [wasOpen, setWasOpen] = useState(false)
  if (hover.open !== wasOpen) {
    setWasOpen(hover.open)
    if (hover.open) setTake(take + 1)
  }
  const { open } = hover
  const anchor = hover.anchor('apple')

  useLayoutEffect(() => {
    const frameEl = frame.current
    const pillEl = pill.current
    const homeEl = home.current
    const glassEl = glass.current
    const sealEl = seal.current
    if (!frameEl || !pillEl || !homeEl || !glassEl || !sealEl) return
    const s = state.current

    const paint = () => {
      const grown = s.values[0]
      const out = open || grown > 0.001
      const from = relRect(pillEl, frameEl)
      const rest = relRect(homeEl, frameEl)
      const cx = Math.min(
        Math.max(from.x + from.w / 2, SEAL / 2 - 12),
        frameEl.clientWidth + 12 - SEAL / 2,
      )
      const cy = from.y - GAP - SEAL / 2
      sealEl.style.left = `${cx - SEAL / 2}px`
      sealEl.style.top = `${cy - SEAL / 2}px`
      sealEl.style.visibility = out ? 'visible' : 'hidden'
      sealEl.style.pointerEvents = open ? 'auto' : 'none'
      if (calm) {
        // Without motion the seal only fades in above the pill, which keeps its glass.
        sealEl.style.opacity = open ? '1' : '0'
        sealEl.style.transform = ''
        sealEl.style.setProperty('--seal-lettered', '1')
        glassEl.style.visibility = 'hidden'
        return
      }
      // The glass leaves the pill as one box set each frame, a stadium all the way to a circle.
      const share = clamp01(grown)
      const w = mix(from.w, SEAL, share)
      const h = mix(from.h, SEAL, share)
      glassEl.style.left = `${mix(from.x, cx - SEAL / 2, share)}px`
      glassEl.style.top = `${mix(from.y, cy - SEAL / 2, share)}px`
      glassEl.style.width = `${w}px`
      glassEl.style.height = `${h}px`
      glassEl.style.borderRadius = `${h / 2}px`
      glassEl.style.opacity = String(1 - clamp01((grown - 0.55) / 0.35))
      glassEl.style.visibility = out ? 'visible' : 'hidden'
      // The seal rides out of its place in the pill, growing by ratio as a zoom does.
      const scale = Math.exp(mix(Math.log(HOME / SEAL), 0, grown))
      const x = mix(rest.x + rest.w / 2, cx, grown) - cx
      const y = mix(rest.y + rest.h / 2, cy, grown) - cy
      sealEl.style.opacity = '1'
      sealEl.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
      sealEl.style.setProperty('--seal-lettered', String(clamp01((grown - 0.4) / 0.45)))
      sealEl.style.setProperty('--seal-lift', String(share))
      pillEl.toggleAttribute('data-lifted', out)
    }

    repaint.current = paint
    cancelAnimationFrame(raf.current)
    if (calm) {
      s.values[0] = open ? 1 : 0
      s.velocities[0] = 0
      pillEl.removeAttribute('data-lifted')
      paint()
      return
    }
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const settled = stepSprings(s, [open ? 1 : 0], [lift], [0.0015], dt)
      paint()
      if (!settled) raf.current = requestAnimationFrame(tick)
    }
    paint()
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [open, calm])

  // A resize while the seal is up moves the pill under it.
  useEffect(() => {
    if (!open) return
    const frameEl = frame.current
    if (!frameEl) return
    const observer = new ResizeObserver(() => repaint.current?.())
    observer.observe(frameEl)
    return () => observer.disconnect()
  }, [open])

  return (
    <div ref={frame} data-live={live} className="relative">
      <AcademyPara
        pill={() => (
          <Pill
            company="apple"
            className="work-seal-pill pl-8"
            glassClassName="work-seal-glass"
            logo={
              <span
                ref={home}
                aria-hidden="true"
                className="work-seal-home absolute top-0.5 left-0.5 size-6"
              >
                <SealFace turning={false} />
              </span>
            }
            {...anchor}
            ref={(el) => {
              pill.current = el
              anchor.ref(el)
            }}
          />
        )}
      />
      {/* The pill's glass in flight, and the seal it becomes. */}
      <div
        ref={glass}
        aria-hidden="true"
        className="group pointer-events-none invisible absolute isolate z-30"
      >
        <PillGlass />
      </div>
      <div
        ref={(el) => {
          seal.current = el
          hover.card.ref(el)
        }}
        onPointerEnter={hover.card.onPointerEnter}
        onPointerLeave={hover.card.onPointerLeave}
        onBlur={hover.card.onBlur}
        className={cn(
          'work-seal invisible absolute z-30',
          calm && 'transition-opacity duration-150',
        )}
        style={{ width: SEAL, height: SEAL }}
      >
        <button
          type="button"
          aria-label="Apple Developer Academy, Cohort 8, 2025"
          tabIndex={open ? 0 : -1}
          onClick={() => play('tap')}
          className="block size-full cursor-pointer rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring active:scale-97 motion-safe:transition-[scale] motion-safe:duration-150"
        >
          <SealFace key={take} turning={!calm} />
        </button>
        {/* Keeps the pointer's way from the pill up to the seal inside the hover. */}
        <span aria-hidden="true" className="absolute top-full left-1/2 h-4 w-24 -translate-x-1/2" />
      </div>
    </div>
  )
}
