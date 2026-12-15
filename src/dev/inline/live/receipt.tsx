import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, labAsset, useFontFace } from '../kit'
import {
  Chip,
  ChipRow,
  jakartaAt,
  mono,
  useCalm,
  useDepartureMono,
  useMounted,
  useVisitorStamp,
} from './shared'

// "wow." prints a receipt of what the visitor actually did here, fed out line by line like a
// thermal printer. Drag it down to tear it off; it rests in the margin for the session.

const vg5000 = labAsset('fonts/vg5000-regular.woff2')
const WIDTH = 180
const LINE = 14
const wowsKey = 'inline-lab:live-receipt-wows'
const tornKey = 'inline-lab:live-receipt-torn'

/** `label ....... value`, dotted out to the receipt's width. */
const leader = (label: string, value: string, width = 26) =>
  `${label} ${'.'.repeat(Math.max(2, width - label.length - value.length - 2))} ${value}`

function receiptLines(wows: number, place: string | null, ordinal: number | null) {
  const now = new Date()
  const jakarta = jakartaAt(now)
  const seconds = Math.floor(performance.now() / 1000)
  const onPage = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  return [
    'IMOMADJID.COM',
    `${jakarta.dateLong} ${jakarta.h24} WIB`,
    '--------------------------',
    ordinal === null
      ? 'VISITOR FROM SOMEWHERE'
      : `VISITOR #${(ordinal + 1).toLocaleString('en-US')} FROM ${place?.toUpperCase()}`,
    leader('TIME ON PAGE', onPage),
    leader('WOWS CLICKED', String(wows)),
    '--------------------------',
    `TOTAL: ${wows} × WOW`,
    'THANK YOU FOR PLAYING',
  ]
}

type Phase = 'closed' | 'printing' | 'printed' | 'torn'

export function ReceiptDemo() {
  useDepartureMono()
  useFontFace('VG5000', vg5000)
  const calm = useCalm()
  const mounted = useMounted()
  const stamp = useVisitorStamp()
  const [face, setFace] = useState<'VG5000' | 'Departure Mono'>('VG5000')
  const [phase, setPhase] = useState<Phase>('closed')
  const [lines, setLines] = useState<string[]>([])
  const [rest, setRest] = useState<{ x: number; y: number; rotate: number } | null>(null)
  const [copied, setCopied] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null)
  const paper = useRef<HTMLSpanElement>(null)
  const height = useMotionValue(0)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotate = useMotionValue(0)
  const feed = useRef(0)
  const drag = useRef<{ y: number; at: number; velocity: number; dx: number } | null>(null)

  // A receipt torn off earlier this session rests where it fell.
  useEffect(() => {
    const saved = sessionStorage.getItem(tornKey)
    if (!saved) return
    try {
      // SAFETY: only this demo writes the key, always as this shape.
      const { lines: kept, rest: where } = JSON.parse(saved) as {
        lines: string[]
        rest: { x: number; y: number; rotate: number }
      }
      // oxlint-disable-next-line react/set-state-in-effect -- sessionStorage exists only after mount
      setLines(kept)
      setRest(where)
      x.jump(where.x)
      y.jump(where.y)
      rotate.jump(where.rotate)
      setPhase('torn')
    } catch {
      sessionStorage.removeItem(tornKey)
    }
  }, [x, y, rotate])
  useEffect(() => () => window.clearInterval(feed.current), [])

  const full = () => paper.current?.scrollHeight ?? lines.length * LINE + 40

  const print = () => {
    if (phase === 'printing') return
    const wows = Number(sessionStorage.getItem(wowsKey) ?? '0') + 1
    sessionStorage.setItem(wowsKey, String(wows))
    const next = receiptLines(wows, stamp?.place.name ?? null, stamp?.index ?? null)
    setLines(next)
    x.jump(0)
    y.jump(0)
    rotate.jump(0)
    setPhase('printing')
    window.clearInterval(feed.current)
    if (calm) {
      height.jump(next.length * LINE + 60)
      setPhase('printed')
      return
    }
    height.jump(0)
    // The paper feeds 14px every 60ms, a tick of the printer each line.
    feed.current = window.setInterval(() => {
      const target = full()
      const now = Math.min(target, height.get() + LINE)
      height.set(now)
      play('tap', { emphasis: 'subtle', volume: 0.5 })
      if (now >= target) {
        window.clearInterval(feed.current)
        setPhase('printed')
      }
    }, 60)
  }

  // A click elsewhere before it's torn rolls it back up.
  useEffect(() => {
    if (phase !== 'printed' && phase !== 'printing') return
    const away = (event: PointerEvent) => {
      if (event.target instanceof Node && anchor.current?.contains(event.target)) return
      window.clearInterval(feed.current)
      void animate(height, 0, { duration: calm ? 0 : 0.25, ease: 'easeIn' }).then(() =>
        setPhase('closed'),
      )
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [phase, calm, height])

  const onDown = (event: ReactPointerEvent) => {
    if (phase !== 'printed') return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { y: event.clientY, at: performance.now(), velocity: 0, dx: 0 }
  }
  const onMove = (event: ReactPointerEvent) => {
    const held = drag.current
    if (!held || phase !== 'printed') return
    const pull = Math.max(0, event.clientY - held.y)
    const now = performance.now()
    held.velocity = (event.movementX / Math.max(1, now - held.at)) * 1000
    held.at = now
    y.set(pull * 0.6)
    if (pull <= 40) return
    // Torn: it falls into the margin beside the column, turned by how it was flung.
    drag.current = null
    const column = anchor.current?.closest('p')?.getBoundingClientRect()
    const word = anchor.current?.getBoundingClientRect()
    const where = {
      x: column && word ? column.right + 28 - (word.left + word.width / 2 - WIDTH / 2) : 220,
      y: -40,
      rotate: Math.max(-14, Math.min(14, 5 + held.velocity / 60)),
    }
    play('select')
    setRest(where)
    setPhase('torn')
    sessionStorage.setItem(tornKey, JSON.stringify({ lines, rest: where }))
    const motion = calm ? { duration: 0 } : toMotion(swiftui.smooth)
    animate(x, where.x, motion)
    animate(y, where.y, motion)
    animate(rotate, where.rotate, { ...motion, velocity: held.velocity / 20 })
  }
  const onUp = () => {
    if (!drag.current) return
    drag.current = null
    animate(y, 0, toMotion(swiftui.smooth))
  }

  const copy = () => {
    void navigator.clipboard?.writeText(lines.join('\n')).catch(() => {})
    play('select')
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  const shown = phase !== 'closed'
  const fontClass = face === 'VG5000' ? '[font-family:VG5000,monospace]' : mono

  return (
    <>
      <Para>
        I want you to guess my taste in design and engineering from just playing around with this
        site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to
        make it leave a lasting impression, something that inspires people and genuinely makes them
        say “
        <span ref={anchor} className="relative inline-block">
          <button
            type="button"
            aria-label="wow. Print a receipt of your visit"
            className="cursor-pointer rounded-sm text-neutral-900 underline decoration-neutral-300 decoration-1 underline-offset-[0.2em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring dark:text-neutral-100 dark:decoration-neutral-600"
            onClick={print}
          >
            wow.
          </button>
          {shown && (
            <motion.span
              className={cn(
                'live-receipt-lift absolute top-[calc(100%-0.2em)] left-1/2 z-30 block -translate-x-1/2 touch-none select-none',
                phase === 'printed' && 'cursor-grab active:cursor-grabbing',
              )}
              style={{ x, y, rotate, width: WIDTH, originY: 0 }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <motion.span
                ref={paper}
                className={cn(
                  'live-receipt block overflow-hidden px-3 pt-3 pb-4 text-[11px] leading-[14px] tracking-[0.02em] whitespace-pre',
                  fontClass,
                  phase === 'torn' && 'live-receipt-curl',
                )}
                style={{ height: phase === 'torn' || phase === 'printed' ? 'auto' : height }}
              >
                {lines.map((line, index) => (
                  <span
                    // oxlint-disable-next-line react/no-array-index-key -- a printed receipt never reorders
                    key={index}
                    className={cn('block text-center', index === 0 && 'font-bold')}
                  >
                    {line}
                  </span>
                ))}
                <button
                  type="button"
                  className="mx-auto mt-2 block rounded-sm text-neutral-400 hover:text-neutral-600 focus-visible:outline-2 focus-visible:outline-focus-ring dark:text-neutral-500 dark:hover:text-neutral-300"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={copy}
                >
                  {copied ? '[ copied ]' : '[ copy receipt ]'}
                </button>
              </motion.span>
            </motion.span>
          )}
        </span>
        ”{' '}
        {mounted && phase === 'closed' && !rest && (
          <span className="text-neutral-400 dark:text-neutral-500">(click it)</span>
        )}
      </Para>
      <ChipRow label="Receipt face:">
        <Chip pressed={face === 'VG5000'} onClick={() => setFace('VG5000')}>
          VG5000
        </Chip>
        <Chip pressed={face === 'Departure Mono'} onClick={() => setFace('Departure Mono')}>
          Departure Mono
        </Chip>
        <Chip
          onClick={() => {
            sessionStorage.removeItem(tornKey)
            sessionStorage.removeItem(wowsKey)
            setRest(null)
            setPhase('closed')
          }}
        >
          reset
        </Chip>
      </ChipRow>
    </>
  )
}
