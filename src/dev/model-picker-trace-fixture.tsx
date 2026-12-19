import { Fragment, useEffect, useRef, useState } from 'react'

import { Button } from '#/components/ui/button'
import { useSidebar } from '#/components/ui/sidebar-core'
import { ModelPickerScene } from '#/doohickeys/model-picker/hero'
import { pickerTrace } from '#/doohickeys/model-picker/picker-trace'
import type { TraceEvent } from '#/doohickeys/model-picker/picker-trace'
import type { WheelKey } from '#/doohickeys/model-picker/picker-wheels'
import { detentTuning } from '#/doohickeys/model-picker/wheel-motion'
import { surfaceClasses } from '#/lib/surface-classes'

/**
 * A fixture for screen-recording a gesture on the model picker, so a recording can be read for what
 * the trackpad sent and what the wheels made of it: the picker, a running timecode (to line the
 * video up with the trace), a trackpad view of the wheel events, live graphs of one wheel's motion
 * and the popover's lean, its state now, a log of what happened, and the trace itself to copy.
 */

const wheelKeys: readonly WheelKey[] = ['lab', 'tier', 'version', 'effort']
// How much of the trace it keeps, and how much a copy takes.
const keepFor = 30_000
const copyFor = 10_000
// A wheel's line breaks where its frames stop for longer than this (it went idle).
const lineGap = 120

// The reference palette's first slots (the dataviz skill), validated for both surfaces.
const palette = {
  light: {
    surface: '#ffffff',
    ink: '#191919',
    muted: '#666666',
    grid: 'rgba(0,0,0,0.08)',
    axis: 'rgba(0,0,0,0.22)',
    s1: '#257de0',
    s2: '#f47230',
    s3: '#00b894',
    s6: '#008a17',
    s7: '#6a4ce2',
  },
  dark: {
    surface: '#191919',
    ink: '#efefef',
    muted: '#9c9c9c',
    grid: 'rgba(255,255,255,0.08)',
    axis: 'rgba(255,255,255,0.24)',
    s1: '#338ced',
    s2: '#e76624',
    s3: '#00a888',
    s6: '#0aac23',
    s7: '#9887ef',
  },
}
type Palette = (typeof palette)['light']

type Lane = { id: string; title: string; height: number; legend?: [keyof Palette, string][] }
const lanes: readonly Lane[] = [
  {
    id: 'input',
    title: 'Wheel events (px, + is down the list)',
    height: 96,
    legend: [
      ['s1', 'fingers'],
      ['s2', 'momentum'],
    ],
  },
  {
    id: 'rows',
    title: 'Wheel position (rows)',
    height: 150,
    legend: [
      ['s1', 'scroll'],
      ['s2', 'wheel shows'],
      ['s3', 'held at'],
      ['s6', 'click'],
      ['s7', 'land'],
    ],
  },
  { id: 'hold', title: 'Hold (0 to 1, dashed: picks live above it)', height: 64 },
  {
    id: 'speed',
    title: 'Scroll speed (rows a second, dashed: the hold fades between)',
    height: 84,
  },
  {
    id: 'lean',
    title: 'Popover lean (pt)',
    height: 96,
    legend: [
      ['s1', 'lean'],
      ['s2', 'heading to'],
    ],
  },
  { id: 'frames', title: 'Frame time (ms, dashed: 120 and 60 Hz)', height: 64 },
]
const gutter = 64
const laneGap = 24

type Frame = Extract<TraceEvent, { kind: 'frame' }>
type Readout = {
  key: WheelKey | null
  frame: Frame | null
  phase: 'idle' | 'fingers' | 'momentum'
  long: number
}
type LogLine = { id: number; seconds: number; text: string }

export function ModelPickerTraceFixture() {
  const events = useRef<TraceEvent[]>([])
  const frames = useRef<{ at: number; dt: number }[]>([])
  const log = useRef<LogLine[]>([])
  const graph = useRef<HTMLCanvasElement>(null)
  const pad = useRef<HTMLCanvasElement>(null)
  const clock = useRef<HTMLSpanElement>(null)
  const tooltip = useRef<HTMLDivElement>(null)
  const mouse = useRef<number | null>(null)
  const [paused, setPaused] = useState<number | null>(null)
  const pausedAt = useRef<number | null>(null)
  const [windowMs, setWindowMs] = useState(6000)
  const windowRef = useRef(windowMs)
  const [focus, setFocus] = useState<WheelKey | 'auto'>('auto')
  const focusRef = useRef(focus)
  // The draw loop and the listener read these through refs.
  useEffect(() => {
    pausedAt.current = paused
    windowRef.current = windowMs
    focusRef.current = focus
  }, [paused, windowMs, focus])
  const [readout, setReadout] = useState<Readout>({
    key: null,
    frame: null,
    phase: 'idle',
    long: 0,
  })
  const [lines, setLines] = useState<LogLine[]>([])
  const [copied, setCopied] = useState('')
  const start = useRef(0)

  // The sidebar folds away, so the graphs have the window's width.
  const { setOpen } = useSidebar()
  useEffect(() => setOpen(false), [setOpen])

  // Collects the trace, and logs what happened.
  useEffect(() => {
    start.current = performance.now()
    const lastEnd = new Map<WheelKey, 'none' | 'push' | 'bump'>()
    const lastLetGo = new Map<WheelKey, boolean>()
    let id = 0
    const note = (at: number, text: string) => {
      log.current.push({ id: id++, seconds: (at - start.current) / 1000, text })
      if (log.current.length > 200) log.current.splice(0, log.current.length - 200)
    }
    pickerTrace.listener = (event) => {
      if (pausedAt.current !== null) return
      events.current.push(event)
      const cut = performance.now() - keepFor
      let drop = 0
      while (drop < events.current.length && events.current[drop].at < cut) drop++
      if (drop) events.current.splice(0, drop)
      for (const text of happened(event, lastEnd, lastLetGo)) note(event.at, text)
    }
    return () => {
      pickerTrace.listener = null
    }
  }, [])

  // Draws each frame, and refreshes the readout ten times a second.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastReadout = 0
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      if (pausedAt.current === null) {
        frames.current.push({ at: now, dt: now - last })
        const cut = now - keepFor
        while (frames.current.length && frames.current[0].at < cut) frames.current.shift()
      }
      last = now
      const t = pausedAt.current ?? now
      if (clock.current) clock.current.textContent = `${((t - start.current) / 1000).toFixed(3)} s`
      const colors = document.documentElement.classList.contains('dark')
        ? palette.dark
        : palette.light
      const key = focusedKey(events.current, focusRef.current)
      drawGraph(
        graph.current,
        tooltip.current,
        mouse.current,
        events.current,
        frames.current,
        key,
        t,
        windowRef.current,
        colors,
      )
      drawPad(pad.current, events.current, t, colors)
      if (now - lastReadout > 100) {
        lastReadout = now
        const frame = latestFrame(events.current, key)
        setReadout({
          key,
          frame,
          phase: phaseAt(events.current, t),
          long: frames.current.filter((f) => f.at > t - windowRef.current && f.dt > 25).length,
        })
        setLines(log.current.slice(-14).reverse())
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])

  // Space pauses and resumes.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.target instanceof HTMLInputElement) return
      event.preventDefault()
      setPaused((value) => (value === null ? performance.now() : null))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const trace = () => {
    const end = paused ?? performance.now()
    return JSON.stringify({
      note: 'Model picker trace: times are performance.now() ms; the page clock is (at - clockStart) / 1000 s.',
      clockStart: start.current,
      from: end - copyFor,
      to: end,
      userAgent: navigator.userAgent,
      devicePixelRatio: window.devicePixelRatio,
      detentTuning: {
        ...detentTuning,
        snap: undefined,
        leanSpring: undefined,
        momentumSpring: undefined,
      },
      events: events.current.filter((event) => event.at >= end - copyFor && event.at <= end),
      frames: frames.current.filter((f) => f.at >= end - copyFor && f.at <= end),
    })
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(trace())
      setCopied('Copied the last 10 s')
    } catch {
      setCopied('Copy failed: use Download')
    }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([trace()], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `model-picker-trace-${Math.round(performance.now())}.json`
    link.click()
    URL.revokeObjectURL(url)
  }
  const clear = () => {
    events.current = []
    frames.current = []
    log.current = []
    start.current = performance.now()
    setLines([])
  }

  // One screen, for a recording: the picker, the clock and the trackpad, the readout and the log
  // across the top, the controls, and the graphs taking the rest of the window's height.
  return (
    <div className="flex h-[calc(100dvh-10rem)] min-h-[36rem] flex-col gap-3">
      <div className="flex shrink-0 gap-4">
        {/* The picker alone, at the open card's size (a 34rem column). */}
        <div className="relative h-60 w-[34rem] shrink-0 overflow-hidden rounded-2xl bg-black/4 dark:bg-white/4">
          <ModelPickerScene place="view" bare />
        </div>
        <div className="flex w-56 shrink-0 flex-col gap-2">
          <div className="font-mono text-3xl tabular-nums">
            <span ref={clock}>0.000 s</span>
          </div>
          <canvas ref={pad} className="h-36 w-56 rounded-xl" />
          <p className="text-sm font-medium">
            {paused === null ? phaseLabel[readout.phase] : 'Paused'}
          </p>
        </div>
        <TraceReadout readout={readout} />
        <TraceLog lines={lines} />
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setPaused((v) => (v === null ? performance.now() : null))}
        >
          {paused === null ? 'Pause' : 'Resume'}
        </Button>
        <Button size="sm" variant="secondary" onClick={clear}>
          Clear
        </Button>
        <Button size="sm" variant="secondary" onClick={() => void copy()}>
          Copy trace
        </Button>
        <Button size="sm" variant="secondary" onClick={download}>
          Download
        </Button>
        {copied ? <span className="text-sm text-muted-foreground">{copied}</span> : null}
        <span className="ml-3 text-sm text-muted-foreground">Wheel</span>
        {(['auto', ...wheelKeys] as const).map((key) => (
          <Button
            key={key}
            size="sm"
            variant={focus === key ? 'primary' : 'ghost'}
            onClick={() => setFocus(key)}
          >
            {key === 'auto' ? 'Last turned' : key}
          </Button>
        ))}
        <span className="ml-3 text-sm text-muted-foreground">Window</span>
        {[3000, 6000, 12000].map((ms) => (
          <Button
            key={ms}
            size="sm"
            variant={windowMs === ms ? 'primary' : 'ghost'}
            onClick={() => setWindowMs(ms)}
          >
            {ms / 1000} s
          </Button>
        ))}
        <span className="ml-3 text-sm text-muted-foreground">Space pauses</span>
      </div>

      <div className="relative min-h-0 flex-1">
        <canvas
          ref={graph}
          className="absolute inset-0 size-full"
          onPointerMove={(event) => {
            mouse.current = event.nativeEvent.offsetX
          }}
          onPointerLeave={() => {
            mouse.current = null
          }}
        />
        <div
          ref={tooltip}
          className={`pointer-events-none absolute top-0 hidden rounded-md px-2 py-1 font-mono text-xs whitespace-pre tabular-nums ${surfaceClasses(3)}`}
        />
      </div>
    </div>
  )
}

const phaseLabel = { idle: 'Idle', fingers: 'Fingers moving', momentum: 'Momentum' } as const

/** The focused wheel's state now. */
function TraceReadout({ readout }: { readout: Readout }) {
  const { frame } = readout
  const rows: [string, string][] = frame
    ? [
        ['wheel', frame.key],
        ['held row', String(frame.row)],
        ['scroll / shows', `${fmt(frame.raw)} / ${fmt(frame.shown)}`],
        ['hold / speed', `${fmt(frame.hold)} / ${fmt(frame.speed)} rows/s`],
        ['turning', frame.turning ? 'yes' : 'no'],
        ['past the end', frame.end],
        ['lean', `${fmt(frame.leaned)} pt`],
      ]
    : [['wheel', readout.key ?? '—']]
  return (
    <dl className="grid h-fit shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-0.5 font-mono text-xs tabular-nums">
      {[...rows, ['frames > 25 ms', `${readout.long} in view`] as const].map(([term, value]) => (
        <Fragment key={term}>
          <dt className="text-muted-foreground">{term}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}

/** What happened, newest first, on the page's clock. */
function TraceLog({ lines }: { lines: readonly LogLine[] }) {
  return (
    <ol className="h-60 min-w-0 flex-1 space-y-0.5 overflow-hidden font-mono text-xs tabular-nums">
      {lines.length === 0 ? <li className="text-muted-foreground">Nothing yet.</li> : null}
      {lines.map((line) => (
        <li key={line.id} className="truncate">
          <span className="text-muted-foreground">{line.seconds.toFixed(3)} s</span> {line.text}
        </li>
      ))}
    </ol>
  )
}

/** What a trace event says happened, for the log; it keeps each wheel's last end and momentum. */
function happened(
  event: TraceEvent,
  lastEnd: Map<WheelKey, 'none' | 'push' | 'bump'>,
  lastLetGo: Map<WheelKey, boolean>,
): string[] {
  if (event.kind === 'open') return [event.open ? 'opened' : 'closed']
  if (event.kind !== 'input' && event.kind !== 'frame') return []
  const { out, key, end, letGo } = event
  const texts: string[] = []
  if (out.begin) texts.push(`${key}: turn starts on row ${fmt(out.begin.target)}`)
  if (out.click) {
    const how = `${out.click.forward ? 'down' : 'up'}${out.click.live ? ', picked now' : ''}`
    texts.push(`${key}: click on to row ${out.click.row} (${how})`)
  }
  if (out.land !== undefined) texts.push(`${key}: landed on row ${out.land}`)
  if (end !== (lastEnd.get(key) ?? 'none')) {
    if (end !== 'none')
      texts.push(`${key}: past the end, ${end === 'push' ? 'fingers push' : 'momentum bumps'}`)
    lastEnd.set(key, end)
  }
  if (letGo !== (lastLetGo.get(key) ?? false)) {
    if (letGo) texts.push(`${key}: wheel events read as momentum`)
    lastLetGo.set(key, letGo)
  }
  return texts
}

const fmt = (value: number) => (Math.abs(value) < 0.0005 ? '0' : value.toFixed(3))

/** The wheel picked, or the one turned last. */
function focusedKey(events: readonly TraceEvent[], focus: WheelKey | 'auto'): WheelKey | null {
  if (focus !== 'auto') return focus
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (event.kind === 'input' || event.kind === 'wheel-event') return event.key
  }
  return null
}

function latestFrame(events: readonly TraceEvent[], key: WheelKey | null) {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (event.kind === 'frame' && event.key === key) return event
  }
  return null
}

/** Fingers, momentum or idle, by the last wheel input within 150 ms of `t`. */
function phaseAt(events: readonly TraceEvent[], t: number): Readout['phase'] {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (event.at > t) continue
    if (t - event.at > 150) return 'idle'
    if (event.kind === 'input' && event.input.kind === 'wheel')
      return event.letGo ? 'momentum' : 'fingers'
  }
  return 'idle'
}

/** Sizes a canvas to its box at the screen's pixel ratio, and gives its context in CSS pixels. */
function context(canvas: HTMLCanvasElement) {
  const ratio = window.devicePixelRatio || 1
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { ctx, width, height }
}

function drawGraph(
  canvas: HTMLCanvasElement | null,
  tooltip: HTMLDivElement | null,
  mouseX: number | null,
  events: readonly TraceEvent[],
  frameTimes: readonly { at: number; dt: number }[],
  key: WheelKey | null,
  now: number,
  windowMs: number,
  colors: Palette,
) {
  if (!canvas) return
  const drawn = context(canvas)
  if (!drawn) return
  const { ctx, width } = drawn
  ctx.clearRect(0, 0, drawn.width, drawn.height)
  const plotWidth = width - gutter - 8
  const from = now - windowMs
  const x = (at: number) => gutter + ((at - from) / windowMs) * plotWidth
  const inView = events.filter((event) => event.at >= from - lineGap && event.at <= now)
  const wheelFrames = inView.filter(
    (event): event is Frame => event.kind === 'frame' && event.key === key,
  )
  const allFrames = inView.filter((event): event is Frame => event.kind === 'frame')
  const inputs = inView.filter(
    (event): event is Extract<TraceEvent, { kind: 'input' }> =>
      event.kind === 'input' && event.key === key,
  )
  const wheelInputs = inView.filter(
    (event): event is Extract<TraceEvent, { kind: 'input' }> =>
      event.kind === 'input' && event.input.kind === 'wheel',
  )
  const leans = inView.filter(
    (event): event is Extract<TraceEvent, { kind: 'lean' }> => event.kind === 'lean',
  )
  const outs = [...inputs, ...wheelFrames]

  ctx.font = '11px ui-sans-serif, system-ui, sans-serif'
  ctx.textBaseline = 'alphabetic'
  let top = 0
  const tips: string[] = []
  const mouseAt =
    mouseX !== null && mouseX >= gutter ? from + ((mouseX - gutter) / plotWidth) * windowMs : null

  // The lanes share what the canvas has, in proportion to their heights.
  const scale = Math.max(
    0.3,
    (drawn.height - lanes.length * laneGap) / lanes.reduce((sum, lane) => sum + lane.height, 0),
  )
  for (const lane of lanes) {
    const y0 = top + 20
    const h = lane.height * scale
    top += h + laneGap
    // Title and legend.
    ctx.fillStyle = colors.ink
    ctx.fillText(lane.title, gutter, y0 - 7)
    if (lane.legend) {
      let lx = gutter + ctx.measureText(lane.title).width + 16
      for (const [slot, label] of lane.legend) {
        ctx.fillStyle = colors[slot]
        ctx.fillRect(lx, y0 - 14, 10, 3)
        ctx.fillStyle = colors.muted
        ctx.fillText(label, lx + 14, y0 - 9)
        lx += 14 + ctx.measureText(label).width + 12
      }
    }
    ctx.strokeStyle = colors.grid
    ctx.lineWidth = 1
    ctx.strokeRect(gutter + 0.5, y0 + 0.5, plotWidth, h)

    const ranged = (min: number, max: number) => (value: number) =>
      y0 + h - ((value - min) / (max - min || 1)) * h
    const axisLabel = (value: number, y: number, text = fmtAxis(value)) => {
      ctx.fillStyle = colors.muted
      ctx.textAlign = 'right'
      ctx.fillText(text, gutter - 6, y + 4)
      ctx.textAlign = 'left'
    }
    const hline = (y: number, dashed = false) => {
      ctx.strokeStyle = colors.axis
      ctx.setLineDash(dashed ? [4, 4] : [])
      ctx.beginPath()
      ctx.moveTo(gutter, Math.round(y) + 0.5)
      ctx.lineTo(gutter + plotWidth, Math.round(y) + 0.5)
      ctx.stroke()
      ctx.setLineDash([])
    }
    const line = <T extends { at: number }>(
      points: readonly T[],
      value: (point: T) => number,
      y: (value: number) => number,
      color: string,
      dashed = false,
    ) => {
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.lineJoin = 'round'
      ctx.setLineDash(dashed ? [5, 4] : [])
      ctx.beginPath()
      let previous: number | null = null
      for (const point of points) {
        const px = x(point.at)
        const py = y(value(point))
        if (previous === null || point.at - previous > lineGap) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
        previous = point.at
      }
      ctx.stroke()
      ctx.setLineDash([])
    }
    // Clips what follows to the plot, after its axis lines (a path drawn after the clip's rect would
    // replace it).
    const clip = () => {
      ctx.save()
      ctx.beginPath()
      ctx.rect(gutter, y0 - 1, plotWidth, h + 2)
      ctx.clip()
    }

    if (lane.id === 'input') {
      const big = Math.max(
        20,
        ...wheelInputs.map((event) => (event.input.kind === 'wheel' ? event.input.pixels : 0)),
      )
      const y = ranged(-big, big)
      hline(y(0))
      axisLabel(big, y(big) + 8, `+${Math.round(big)}`)
      axisLabel(-big, y(-big) - 2, `−${Math.round(big)}`)
      for (const event of wheelInputs) {
        if (event.input.kind !== 'wheel' || event.at < from) continue
        const value = event.input.way * event.input.pixels
        ctx.fillStyle = event.letGo ? colors.s2 : colors.s1
        const px = x(event.at)
        ctx.fillRect(px - 1, Math.min(y(0), y(value)), 2, Math.max(1, Math.abs(y(value) - y(0))))
      }
      if (mouseAt !== null) {
        const near = nearest(wheelInputs, mouseAt, 40)
        if (near && near.input.kind === 'wheel')
          tips.push(
            `wheel ${near.key}: ${near.input.way > 0 ? '+' : '−'}${fmt(near.input.pixels)} px, ${near.letGo ? 'momentum' : 'fingers'}${near.input.atEnd ? ', at its end' : ''}`,
          )
      }
      continue
    }
    if (lane.id === 'rows') {
      const values = wheelFrames.flatMap((f) => [f.raw, f.shown, f.target])
      const min = values.length ? Math.floor(Math.min(...values) - 0.4) : 0
      const max = values.length ? Math.ceil(Math.max(...values) + 0.4) : 2
      const y = ranged(min - 0.1, max + 0.1)
      for (let row = min; row <= max; row++) {
        hline(y(row))
        axisLabel(row, y(row), `row ${row}`)
      }
      clip()
      line(wheelFrames, (f) => f.raw, y, colors.s1)
      line(wheelFrames, (f) => f.target, y, colors.s3, true)
      line(wheelFrames, (f) => f.shown, y, colors.s2)
      for (const event of outs) {
        const px = x(event.at)
        if (event.out.click) {
          ctx.strokeStyle = colors.s6
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(px, y0)
          ctx.lineTo(px, y0 + h)
          ctx.stroke()
          ctx.fillStyle = colors.ink
          ctx.fillText(`→${event.out.click.row}`, px + 3, y0 + 11)
        }
        if (event.out.land !== undefined) {
          const py = y(event.out.land)
          ctx.fillStyle = colors.s7
          ctx.beginPath()
          ctx.moveTo(px, py - 5)
          ctx.lineTo(px + 5, py)
          ctx.lineTo(px, py + 5)
          ctx.lineTo(px - 5, py)
          ctx.closePath()
          ctx.fill()
        }
      }
      ctx.restore()
      if (mouseAt !== null) {
        const near = nearest(wheelFrames, mouseAt, lineGap)
        if (near)
          tips.push(
            `${near.key}: scroll ${fmt(near.raw)}, shows ${fmt(near.shown)}, held ${fmt(near.target)} (row ${near.row})`,
          )
      }
      continue
    }
    if (lane.id === 'hold') {
      const y = ranged(0, 1)
      hline(y(0))
      hline(y(0.5), true)
      axisLabel(0, y(0))
      axisLabel(1, y(1) + 8)
      clip()
      line(wheelFrames, (f) => f.hold, y, colors.s1)
      ctx.restore()
      if (mouseAt !== null) {
        const near = nearest(wheelFrames, mouseAt, lineGap)
        if (near) tips.push(`hold ${fmt(near.hold)}${near.flicked ? ', a flick' : ''}`)
      }
      continue
    }
    if (lane.id === 'speed') {
      const max = Math.max(detentTuning.fastTo + 2, ...wheelFrames.map((f) => f.speed))
      const y = ranged(0, max)
      hline(y(0))
      hline(y(detentTuning.fastFrom), true)
      hline(y(detentTuning.fastTo), true)
      axisLabel(0, y(0))
      axisLabel(detentTuning.fastFrom, y(detentTuning.fastFrom))
      axisLabel(detentTuning.fastTo, y(detentTuning.fastTo))
      clip()
      line(wheelFrames, (f) => f.speed, y, colors.s1)
      ctx.restore()
      if (mouseAt !== null) {
        const near = nearest(wheelFrames, mouseAt, lineGap)
        if (near) tips.push(`speed ${fmt(near.speed)} rows/s`)
      }
      continue
    }
    if (lane.id === 'lean') {
      const big = Math.max(
        6,
        ...allFrames.map((f) => Math.abs(f.leaned)),
        ...leans.map((l) => Math.abs(l.to)),
      )
      const y = ranged(-big, big)
      hline(y(0))
      axisLabel(big, y(big) + 8, `+${fmtAxis(big)}`)
      axisLabel(0, y(0))
      axisLabel(-big, y(-big) - 2, `−${fmtAxis(big)}`)
      clip()
      // Where the lean is heading, held from each change to the next.
      ctx.strokeStyle = colors.s2
      ctx.lineWidth = 2
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      let heading = 0
      let hx = gutter
      const before = [...events].reverse().find((event) => event.kind === 'lean' && event.at < from)
      if (before?.kind === 'lean') heading = before.to
      ctx.moveTo(hx, y(heading))
      for (const lean of leans) {
        hx = x(lean.at)
        ctx.lineTo(hx, y(heading))
        heading = lean.to
        ctx.lineTo(hx, y(heading))
      }
      ctx.lineTo(x(now), y(heading))
      ctx.stroke()
      ctx.setLineDash([])
      line(allFrames, (f) => f.leaned, y, colors.s1)
      // Past an end, shaded: a push or a bump.
      for (const f of allFrames) {
        if (f.end === 'none' || f.at < from) continue
        ctx.fillStyle = f.end === 'push' ? colors.s1 : colors.s2
        ctx.globalAlpha = 0.1
        ctx.fillRect(x(f.at) - 2, y0, 4, h)
        ctx.globalAlpha = 1
      }
      ctx.restore()
      if (mouseAt !== null) {
        const near = nearest(allFrames, mouseAt, lineGap)
        if (near)
          tips.push(
            `lean ${fmt(near.leaned)} pt${near.end !== 'none' ? `, past the end (${near.end})` : ''}`,
          )
      }
      continue
    }
    if (lane.id === 'frames') {
      const y = ranged(0, 50)
      hline(y(0))
      hline(y(1000 / 120), true)
      hline(y(1000 / 60), true)
      axisLabel(0, y(0))
      axisLabel(50, y(50) + 8)
      clip()
      for (const f of frameTimes) {
        if (f.at < from) continue
        ctx.fillStyle = f.dt > 25 ? colors.ink : colors.muted
        ctx.globalAlpha = f.dt > 25 ? 1 : 0.5
        ctx.fillRect(x(f.at) - 1, y(Math.min(f.dt, 50)), 2, y(0) - y(Math.min(f.dt, 50)))
        ctx.globalAlpha = 1
      }
      ctx.restore()
      if (mouseAt !== null) {
        const near = nearest(frameTimes, mouseAt, 40)
        if (near) tips.push(`frame ${fmt(near.dt)} ms`)
      }
      continue
    }
  }

  // The crosshair and its tooltip.
  if (tooltip) {
    if (mouseAt === null || mouseX === null) {
      tooltip.style.display = 'none'
    } else {
      ctx.strokeStyle = colors.axis
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(mouseX + 0.5, 0)
      ctx.lineTo(mouseX + 0.5, drawn.height)
      ctx.stroke()
      tooltip.style.display = 'block'
      tooltip.textContent = [`${fmt((mouseAt - now) / 1000)} s from now`, ...tips].join('\n')
      const left = mouseX + 12 + 260 > width ? mouseX - 272 : mouseX + 12
      tooltip.style.left = `${left}px`
    }
  }
}

const fmtAxis = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1))

function nearest<T extends { at: number }>(points: readonly T[], at: number, within: number) {
  let best: T | null = null
  for (const point of points) {
    if (Math.abs(point.at - at) > within) continue
    if (!best || Math.abs(point.at - at) < Math.abs(best.at - at)) best = point
  }
  return best
}

/**
 * A trackpad: a dot moved by the wheel events (sideways by deltaX, down by deltaY), easing back to
 * the middle with a 250 ms time constant, with its trail; blue while fingers move, orange in
 * momentum.
 */
function drawPad(
  canvas: HTMLCanvasElement | null,
  events: readonly TraceEvent[],
  now: number,
  colors: Palette,
) {
  if (!canvas) return
  const drawn = context(canvas)
  if (!drawn) return
  const { ctx, width, height } = drawn
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = colors.surface
  ctx.strokeStyle = colors.axis
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(0.5, 0.5, width - 1, height - 1, 12)
  ctx.fill()
  ctx.stroke()
  const scale = 0.6
  const tau = 250
  const states: { at: number; x: number; y: number; momentum: boolean }[] = []
  let px = 0
  let py = 0
  let at = now - 1500
  let momentum = false
  // The wheel events' momentum flag comes with the wheel's inputs, which follow the raw event.
  for (const event of events) {
    if (event.at < now - 1500 || event.at > now) continue
    if (event.kind === 'input' && event.input.kind === 'wheel') momentum = event.letGo
    if (event.kind !== 'wheel-event') continue
    const decay = Math.exp(-(event.at - at) / tau)
    px = px * decay + event.deltaX * scale
    py = py * decay + event.deltaY * scale
    at = event.at
    states.push({ at, x: px, y: py, momentum })
  }
  const decay = Math.exp(-(now - at) / tau)
  const cx = width / 2
  const cy = height / 2
  const clampX = (value: number) => Math.max(-cx + 10, Math.min(cx - 10, value))
  const clampY = (value: number) => Math.max(-cy + 10, Math.min(cy - 10, value))
  states.forEach((state, index) => {
    const age = (now - state.at) / 1500
    ctx.fillStyle = state.momentum ? colors.s2 : colors.s1
    ctx.globalAlpha = Math.max(0, 0.5 * (1 - age)) * ((index + 1) / states.length)
    ctx.beginPath()
    ctx.arc(cx + clampX(state.x), cy + clampY(state.y), 4, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 1
  const active = now - at < 150 && states.length > 0
  ctx.fillStyle = active ? (momentum ? colors.s2 : colors.s1) : colors.muted
  ctx.beginPath()
  ctx.arc(cx + clampX(px * decay), cy + clampY(py * decay), 9, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = colors.surface
  ctx.lineWidth = 2
  ctx.stroke()
}
