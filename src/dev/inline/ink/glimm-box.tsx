import { GlimmScope, supportsHtmlInCanvas } from 'glimm/react'
import type { GlimmScopeHandle } from 'glimm/react'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode, Ref } from 'react'

import { useDark } from './pen'

// A glimm wave over a block of text, out of a word on its last line: where the browser draws HTML
// into a canvas (Chrome 157 and later) the text bends under the band, and elsewhere glimm sweeps
// the band alone over the same box.
//
// glimm's band always enters at an edge of its box and crosses it; a point only sets which way it
// runs and where its curve centres. So the box's foot sits just under the last line, the band
// rises from it with its curve centred on the word, and the curve is deep: the band's middle
// comes up through the word first and its arms spread out along the lines after it, as a ring
// growing out of the word would. Past |x| of half the box from the word glimm's curve goes
// straight, with a seam, so the wave fades out before its arms get there.
//
// Text drawn through the canvas comes out a touch heavier than the page's own, so the text is
// only in the canvas while a wave runs: a press puts it there, and the wave's end takes it out.

/**
 * Room round the text inside the scope, which clips: nothing hanging off a line is cut, and the
 * band fades out over it rather than ending on an edge.
 */
const PAD = 40
/** Under the text there is less: the wave leaves from the box's foot, which sits by the last line. */
const FOOT = 14
const fade = `linear-gradient(to right, transparent, #000 ${PAD}px calc(100% - ${PAD}px), transparent), linear-gradient(to bottom, transparent, #000 ${PAD}px calc(100% - ${FOOT}px), transparent)`

export type WaveHandle = {
  /** Sends a wave out of `from`, with `change` landing behind the band. False if one is running. */
  play: (from: Element, change?: () => void) => boolean
}

/** The colour painted behind `element`: the first ancestor's background that isn't clear. */
function backdropOf(element: Element | null) {
  for (let at = element; at; at = at.parentElement) {
    const color = getComputedStyle(at).backgroundColor
    if (color && color !== 'transparent' && !/,\s*0\)$/.test(color)) return color
  }
  return undefined
}

export function GlimmBox({ children, ref }: { children: ReactNode; ref: Ref<WaveHandle> }) {
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const scope = useRef<GlimmScopeHandle>(null)
  const busy = useRef(false)
  const unstick = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [height, setHeight] = useState<number>()
  const [near, setNear] = useState(false)
  // While the text is in the canvas it sits on this, the page's own colour: text drawn there on
  // nothing comes out heavier and brighter than the page draws it.
  const [armed, setArmed] = useState<{ backdrop?: string } | null>(null)
  const waiting = useRef(0)
  const dark = useDark()

  // With HTML-in-Canvas the text sits in a canvas and no longer sizes the scope's box, so the
  // box takes its height from the text.
  useLayoutEffect(() => {
    const element = content.current
    if (!element) return
    const measure = () => setHeight(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [near])

  // The scope holds a WebGL context (two once it has played) and a page gets sixteen, so it is
  // mounted only near the screen, and its contexts are given back as it goes.
  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new IntersectionObserver(
      (entries) => setNear(!!entries.at(-1)?.isIntersecting),
      {
        rootMargin: '200px',
      },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const element = box.current
    if (!near || !element) return
    const canvases = new Set<HTMLCanvasElement>(element.querySelectorAll('canvas'))
    const giveBack = (canvas: HTMLCanvasElement) => {
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      canvases.delete(canvas)
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes)
          if (node instanceof HTMLCanvasElement) canvases.add(node)
        // The canvas the text was drawn through goes as a wave ends: its context goes with it.
        for (const node of record.removedNodes)
          if (node instanceof HTMLCanvasElement && !node.isConnected) giveBack(node)
      }
    })
    observer.observe(element, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      clearTimeout(unstick.current)
      cancelAnimationFrame(waiting.current)
      busy.current = false
      setArmed(null)
      for (const canvas of canvases) giveBack(canvas)
    }
  }, [near])

  useImperativeHandle(ref, () => ({
    play(from, change) {
      // One wave at a time: a press during a sweep is ignored. (glimm 0.5.0 also leaves frozen
      // copies of the text behind when it is replayed mid-sweep without HTML-in-Canvas.)
      if (busy.current) return false
      if (!scope.current || !box.current) {
        change?.()
        return true
      }
      // Moving the text into the canvas and back takes focus off the word; it is handed back.
      const focused = document.activeElement === from && from instanceof HTMLElement ? from : null
      const refocus = () => {
        if (focused?.isConnected && document.activeElement !== focused)
          focused.focus({ preventScroll: true })
      }
      const release = () => {
        clearTimeout(unstick.current)
        busy.current = false
        for (const copy of box.current?.querySelectorAll('[data-glimm-frozen]') ?? []) copy.remove()
        setArmed(null)
        waiting.current = requestAnimationFrame(() => {
          waiting.current = requestAnimationFrame(refocus)
        })
      }
      const start = () => {
        const frame = box.current?.getBoundingClientRect()
        if (!scope.current || !frame) {
          release()
          return
        }
        const word = from.getBoundingClientRect()
        scope.current.play({
          at: [word.left + word.width / 2 - frame.left, word.top + word.height / 2 - frame.top],
          change,
          onLeave: release,
        })
      }
      busy.current = true
      // If the sweep never reports back (a lost context, say), presses work again anyway.
      unstick.current = setTimeout(release, 5000)
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (still || !supportsHtmlInCanvas()) {
        start()
        return true
      }
      // Put the text in the canvas, and start once it has been drawn there (a few frames).
      setArmed({ backdrop: backdropOf(box.current) })
      let frames = 0
      let drawn = 0
      const wait = () => {
        frames += 1
        if (box.current?.querySelector('[drawable]')) drawn += 1
        if (drawn === 1) refocus()
        if (drawn >= 2 || frames > 20) start()
        else waiting.current = requestAnimationFrame(wait)
      }
      waiting.current = requestAnimationFrame(wait)
      return true
    },
  }))

  const inner = (
    <div ref={content} style={{ padding: PAD, paddingBottom: FOOT, background: armed?.backdrop }}>
      {children}
    </div>
  )
  return (
    <div ref={box} style={{ margin: -PAD, marginBottom: -FOOT, height }}>
      {near ? (
        <GlimmScope
          ref={scope}
          direction="btt"
          curve={2.4}
          sweepMs={3200}
          fade={[0.2, 0.66]}
          gatherMs={420}
          palette="spectrum"
          brightness={dark ? 0.85 : 1.15}
          pageEffect={armed !== null}
          style={{ height: '100%', maskImage: fade, maskComposite: 'intersect' }}
        >
          {inner}
        </GlimmScope>
      ) : (
        inner
      )}
    </div>
  )
}
