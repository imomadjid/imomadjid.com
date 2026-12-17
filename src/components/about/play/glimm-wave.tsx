import type { GlimmScopeHandle } from 'glimm/react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ComponentType, ReactNode } from 'react'

import { useCalm } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { useSceneDark } from '#/components/about/shared/scene-dark'
import { wallColor } from '#/lib/sunlit-scene'

import type { WaveScopeProps } from './wave-scope'

// A glimm wave through a paragraph, out of a word in it (“wow”): where the browser draws HTML
// into a canvas (Chrome) the text bends under the band, and elsewhere the band alone sweeps over
// the paragraph. glimm is loaded only as the paragraph comes into view, at an idle moment, or as
// the word is hovered or focused, and its scope is mounted only for a wave: it holds a WebGL
// context or two, and gives them back as the wave ends.
//
// The paragraph never remounts: for a wave that bends it, it is moved into glimm's page with
// `moveBefore`, which keeps its state, focus and animations (a plain move would replay the
// page's entrance in every word), and back out as the wave ends. Text drawn through the canvas
// comes out a touch heavier than the page's own, so it is only in the canvas while a wave runs,
// and on the wall's own colour: on nothing it would come out heavier and brighter still.
//
// Each hand-off crossfades through a still copy of the paragraph laid over the box (`ghostOf`):
// moved in, the paragraph is gone a frame before the canvas first draws it; moved back out, the
// canvas's heavier copy would jump to the page's own, and the canvas shows blank for a frame
// before React unmounts it. The copy fades in over the canvas, holds till the scope has gone, and
// fades out into the live paragraph.

/** Room round the text inside the box, which clips: nothing hanging off a line is cut, and the
    band fades out over it rather than ending on an edge. */
const PAD = 40
/** Under the text there is less: the wave leaves from the box's foot, by the last line. */
const FOOT = 14
const fade = `linear-gradient(to right, transparent, #000 ${PAD}px calc(100% - ${PAD}px), transparent), linear-gradient(to bottom, transparent, #000 ${PAD}px calc(100% - ${FOOT}px), transparent)`
/** If a wave never reports back (a lost context, say), presses work again after this (ms). */
const UNSTICK = 5000
/** How many frames the paragraph may take to be drawn in the canvas before the wave goes plain. */
const DRAW_WITHIN = 20
/** How long each hand-off's crossfade takes (ms). */
const HAND_OFF = 200

type Loaded = { Scope: ComponentType<WaveScopeProps>; drawsHtml: () => boolean }
let loading: Promise<Loaded> | undefined
const load = () => {
  loading ??= import('./wave-scope').then((module) => ({
    Scope: module.default,
    drawsHtml: module.drawsHtml,
  }))
  return loading
}

type Wave = {
  /** Sends a wave out of `from`. False if one is out already. */
  play: (from: Element) => boolean
  /** Starts loading glimm, ahead of a press. */
  warm: () => void
}

const WaveContext = createContext<Wave | null>(null)

/** The wave of the GlimmWave round the paragraph, if there is one. */
export const useWave = () => useContext(WaveContext)

/** The colour painted behind `element`: the first ancestor's background that isn't clear. */
function backdropOf(element: Element | null) {
  for (let at = element; at; at = at.parentElement) {
    const color = getComputedStyle(at).backgroundColor
    if (color && color !== 'transparent' && !/,\s*0\)$/.test(color)) return color
  }
  return ''
}

/** Gives back the WebGL contexts of the canvases under `root`. */
function giveBack(root: Element) {
  for (const canvas of root.querySelectorAll('canvas'))
    (canvas.getContext('webgl') ?? canvas.getContext('webgl2'))
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext()
}

/**
 * A still copy of `text` laid over `box`, on the wall's colour, standing in for the paragraph as
 * it changes hands. Its own animations are off (`play-ghost` in play.css), so its words show
 * as they rest rather than replaying their entrance.
 */
function ghostOf(text: HTMLElement, box: HTMLElement, from: number) {
  // SAFETY: a deep clone of an element is an element of the same kind.
  const ghost = text.cloneNode(true) as HTMLElement
  ghost.setAttribute('aria-hidden', 'true')
  ghost.inert = true
  ghost.classList.add('play-ghost')
  ghost.style.position = 'absolute'
  ghost.style.inset = '0'
  ghost.style.pointerEvents = 'none'
  ghost.style.background = wallColor.get() ?? backdropOf(box)
  ghost.style.opacity = String(from)
  box.append(ghost)
  return ghost
}

/** Fades `ghost` to `to`, then runs `done`. */
function fadeGhost(ghost: HTMLElement, to: number, done: () => void) {
  const fade = ghost.animate([{ opacity: ghost.style.opacity }, { opacity: String(to) }], {
    duration: HAND_OFF,
    easing: 'ease-out',
    fill: 'forwards',
  })
  fade.onfinish = () => {
    // Kept as a style, so a fade after it starts where this one ended.
    ghost.style.opacity = String(to)
    fade.cancel()
    done()
  }
  return fade
}

type Run = { at: [number, number]; page: boolean }

/** Wraps the paragraph a wave runs through. Lay it out as the paragraph's own block. */
export function GlimmWave({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const scope = useRef<GlimmScopeHandle>(null)
  const calm = useCalm()
  const dark = useSceneDark(box)
  const onScreen = useOnScreen(box, '200px')
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  const busy = useRef(false)
  const unstick = useRef(0)
  const frame = useRef(0)
  const ghost = useRef<HTMLElement | null>(null)

  // Near the screen, glimm loads at an idle moment, so the first press has it.
  useEffect(() => {
    if (!onScreen || calm) return
    const warmUp = () => void load().then(setLoaded)
    // Safari has no idle callback: a moment's wait stands in for one.
    if (!('requestIdleCallback' in window)) {
      const timer = setTimeout(warmUp, 1500)
      return () => clearTimeout(timer)
    }
    const idle = window.requestIdleCallback(warmUp, { timeout: 4000 })
    return () => window.cancelIdleCallback(idle)
  }, [onScreen, calm])

  /** Puts the paragraph back in its place, and lets the next wave go. */
  const putBack = useCallback(() => {
    window.clearTimeout(unstick.current)
    cancelAnimationFrame(frame.current)
    const element = box.current
    const text = content.current
    if (element && text) {
      if (text.parentElement !== element) element.moveBefore(text, element.firstChild)
      text.style.background = ''
      element.style.height = ''
      giveBack(element)
    }
    busy.current = false
    // The copy stays over it till the scope has gone (below): React unmounts the scope a task
    // later, and the canvas, its context given back, would show blank for a frame.
    setRun(null)
  }, [])

  // With the scope gone and the paragraph back under it, the copy fades into the live paragraph.
  useLayoutEffect(() => {
    const leaving = ghost.current
    if (run || !leaving) return
    ghost.current = null
    const fading = fadeGhost(leaving, 0, () => leaving.remove())
    return () => {
      fading.cancel()
      leaving.remove()
    }
  }, [run])

  /** As the wave ends: fades a copy in over the canvas, then puts the paragraph back under it. */
  const release = useCallback(() => {
    window.clearTimeout(unstick.current)
    const element = box.current
    const text = content.current
    if (!element || !text || text.parentElement === element) {
      putBack()
      return
    }
    ghost.current?.remove()
    ghost.current = ghostOf(text, element, 0)
    fadeGhost(ghost.current, 1, putBack)
  }, [putBack])

  useEffect(
    () => () => {
      window.clearTimeout(unstick.current)
      cancelAnimationFrame(frame.current)
      busy.current = false
      ghost.current?.remove()
      ghost.current = null
    },
    [],
  )

  // Once the scope is mounted: move the paragraph into its page if it can be drawn there, wait
  // for it to be drawn, and send the wave.
  useEffect(() => {
    const element = box.current
    const text = content.current
    if (!run || !loaded || !element || !text) return
    const start = () => {
      if (!scope.current) {
        release()
        return
      }
      scope.current.play({ at: run.at, onLeave: release })
    }
    let frames = 0
    let drawn = 0
    // Whether the canvas has drawn the paragraph: till then the copy stands in for it.
    let painted = false
    const onPaint = () => {
      painted = true
    }
    let canvas: Element | null = null
    const wait = () => {
      frames += 1
      const page = element.querySelector('[drawable]')
      if (page && text.parentElement !== page) {
        element.style.height = `${element.offsetHeight}px`
        text.style.background = wallColor.get() ?? backdropOf(element)
        ghost.current?.remove()
        ghost.current = ghostOf(text, element, 1)
        canvas = page.closest('canvas')
        canvas?.addEventListener('paint', onPaint)
        page.moveBefore(text, null)
      }
      if (text.parentElement === page && painted) drawn += 1
      if (drawn >= 2 || frames > DRAW_WITHIN) {
        // Drawn, the canvas takes over from the copy; never drawn, the copy stays till the end.
        if (painted && ghost.current) {
          const leaving = ghost.current
          fadeGhost(leaving, 0, () => {
            leaving.remove()
            if (ghost.current === leaving) ghost.current = null
          })
        }
        start()
      } else frame.current = requestAnimationFrame(wait)
    }
    frame.current = requestAnimationFrame(run.page ? wait : start)
    return () => {
      cancelAnimationFrame(frame.current)
      canvas?.removeEventListener('paint', onPaint)
    }
    // oxlint-disable-next-line react/exhaustive-deps -- runs once for each wave, as it mounts
  }, [run, loaded])

  const wave = useMemo<Wave>(
    () => ({
      warm: () => void load().then(setLoaded),
      play(from) {
        if (busy.current) return false
        if (calm || document.hidden) return true
        busy.current = true
        unstick.current = window.setTimeout(release, UNSTICK)
        const frameBox = box.current?.getBoundingClientRect()
        const word = from.getBoundingClientRect()
        const at: [number, number] = frameBox
          ? [word.left + word.width / 2 - frameBox.left, word.top + word.height / 2 - frameBox.top]
          : [0, 0]
        void load().then((ready) => {
          if (!busy.current) return
          setLoaded(ready)
          // The page effect moves the paragraph, which only `moveBefore` does without replaying it.
          setRun({ at, page: ready.drawsHtml() && 'moveBefore' in Element.prototype })
        })
        return true
      },
    }),
    [calm, release],
  )

  const Scope = loaded?.Scope
  return (
    // The box has margins of its own, so it sits in a plain block that takes the column's rhythm.
    <div>
      <div ref={box} className="relative" style={{ margin: -PAD, marginBottom: -FOOT }}>
        <div ref={content} style={{ padding: PAD, paddingBottom: FOOT }}>
          <WaveContext value={wave}>{children}</WaveContext>
        </div>
        {run && Scope && (
          <Scope
            ref={scope}
            page={run.page}
            dark={dark}
            style={{
              position: 'absolute',
              inset: 0,
              maskImage: fade,
              maskComposite: 'intersect',
              // Laid over the paragraph, the band takes no pointer; holding it, the page does.
              pointerEvents: run.page ? undefined : 'none',
            }}
          />
        )}
      </div>
    </div>
  )
}
