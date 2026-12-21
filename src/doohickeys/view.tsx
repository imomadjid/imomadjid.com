import { IconArrowLeft } from '@tabler/icons-react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { play } from 'cuelume'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { IconButton } from '#/components/ui/icon-button'
import { setDoohickeyCloser } from '#/doohickeys/close'
import { DoohickeyText } from '#/doohickeys/cover'
import { DoohickeyFlight } from '#/doohickeys/flight'
import { DoohickeyHero } from '#/doohickeys/hero'
import { cardFill, doohickeyById, doohickeys } from '#/doohickeys/list'
import { doohickeyTuning as tuning } from '#/doohickeys/settings'
import { toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

type Step = 1 | -1

const indexOf = (id: string) => doohickeys.findIndex((item) => item.id === id)

type Shown = {
  /** The doohickey on screen, which stays while its close plays out after the URL is back at /. */
  id: string | null
  closing: boolean
  /** True once the open has landed, until the close starts. */
  landed: boolean
  /** Which way the last step went: the next content slides in from the side it lies on. */
  direction: Step
  /** The address last seen, and whether it has named a doohickey yet. */
  seen: string | null
  opened: boolean
}

const nothingShown: Shown = {
  id: null,
  closing: false,
  landed: false,
  direction: 1,
  seen: null,
  opened: false,
}

/**
 * What the view shows once the address reads `openId`: an id opens (or turns a close round),
 * another id steps, none closes. A direct visit's, or any with reduced motion, has landed already.
 */
function follow(
  shown: Shown,
  openId: string | null,
  openedOnLoad: string | null,
  reduceMotion: boolean,
): Shown {
  const next = { ...shown, seen: openId, opened: shown.opened || openId !== null }
  if (!openId) return shown.id === null ? next : { ...next, closing: true, landed: false }
  const direct = !shown.opened && openId === openedOnLoad
  if (shown.id === null || shown.closing)
    return { ...next, id: openId, closing: false, landed: direct || reduceMotion }
  if (openId === shown.id) return next
  const direction: Step = indexOf(openId) > indexOf(shown.id) ? 1 : -1
  return { ...next, id: openId, direction }
}

/** The view's state, following the address as it changes (follow). */
function useShown(openId: string | null, openedOnLoad: string | null, reduceMotion: boolean) {
  const [shown, setShown] = useState(nothingShown)
  if (openId !== shown.seen) setShown(follow(shown, openId, openedOnLoad, reduceMotion))
  const setLanded = () => setShown((last) => ({ ...last, landed: true }))
  const closed = () => setShown((last) => ({ ...last, id: null, closing: false }))
  return { ...shown, shownId: shown.id, setLanded, closed }
}

/**
 * A swipe down from the top edge: it follows the finger home toward the card, and closes past a
 * distance or speed; short of either it springs back open.
 */
function useSwipeHome(flight: DoohickeyFlight, enabled: boolean, close: () => void) {
  const swipe = useRef<{ id: number; y: number; samples: { t: number; y: number }[] } | null>(null)
  const span = () => window.innerHeight * tuning.swipe.span

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || flight.phase !== 'open') return
    flight.hold()
    event.currentTarget.setPointerCapture(event.pointerId)
    swipe.current = {
      id: event.pointerId,
      y: event.clientY,
      samples: [{ t: event.timeStamp, y: event.clientY }],
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const state = swipe.current
    if (!state || state.id !== event.pointerId) return
    flight.progress.set(1 - Math.max(0, event.clientY - state.y) / span())
    state.samples.push({ t: event.timeStamp, y: event.clientY })
    while (state.samples.length > 2 && event.timeStamp - state.samples[0].t > 100)
      state.samples.shift()
  }

  const onRelease = (event: ReactPointerEvent<HTMLElement>) => {
    const state = swipe.current
    if (!state || state.id !== event.pointerId) return
    swipe.current = null
    const first = state.samples[0]
    const last = state.samples.at(-1) ?? first
    const elapsed = (last.t - first.t) / 1000
    const fresh = event.type === 'pointerup' && elapsed > 0 && event.timeStamp - last.t < 80
    const speed = fresh ? (last.y - first.y) / elapsed : 0
    const velocity = -speed / span()
    if (event.clientY - state.y > tuning.swipe.distance || speed > tuning.swipe.speed) {
      flight.release(velocity)
      close()
    } else {
      flight.run(1, velocity)
    }
  }

  return { onPointerDown, onPointerMove, onPointerUp: onRelease, onPointerCancel: onRelease }
}

/**
 * What the open card holds, laid out once at its full size. A step slides the next one in the
 * way it went, out of a blur, on SwiftUI's `.smooth`; with reduced motion it only fades in.
 */
function DoohickeyContent({
  id,
  direction,
  reduceMotion,
}: {
  id: string | null
  direction: Step
  reduceMotion: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef(id)
  useLayoutEffect(() => {
    const element = ref.current
    const stepped = last.current !== null && id !== null && id !== last.current
    last.current = id
    if (!element || !stepped) return
    const { shift, blur, motion } = tuning.step
    const controls = animate(
      element,
      reduceMotion
        ? { opacity: [0, 1] }
        : { opacity: [0, 1], x: [shift * direction, 0], filter: [`blur(${blur}px)`, 'blur(0px)'] },
      toMotion(motion),
    )
    return () => controls.stop()
  }, [id, direction, reduceMotion])

  const doohickey = id ? doohickeyById(id) : undefined
  // The doohickey's hero, if it has one. It takes the open card's corners, so what the hero paints
  // to the card's edges is rounded itself, not only by the card's clip: the Model Picker's opaque
  // backdrop, which fades in as its popover opens, showed square corners on Imo's screen while it
  // was out ("on hover here, the border radius of the demo frame disappears").
  return (
    <div ref={ref} className="absolute inset-0 rounded-[inherit]">
      <DoohickeyHero sample={doohickey?.sample} place="view" />
    </div>
  )
}

/**
 * The open view's controls, which come in once it has landed and go as its close starts: the
 * swipe strip with its grabber on a touch screen and, below `lg`, where the contents are hidden as
 * the homepage's are, a back button at the foot.
 */
function DoohickeyControls({
  shown,
  onBack,
  swipe,
}: {
  shown: boolean
  onBack: () => void
  swipe: ReturnType<typeof useSwipeHome>
}) {
  return (
    <div
      className={cn(
        'transition-opacity duration-200 motion-reduce:transition-none',
        shown ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <div
        aria-hidden="true"
        {...swipe}
        className="absolute inset-x-0 top-0 hidden touch-none justify-center pt-2 pointer-coarse:flex"
        style={{ height: tuning.swipe.edge }}
      >
        <span className="h-1.5 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
      </div>

      <div className="absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] flex justify-center lg:hidden">
        <IconButton aria-label="Back" size="4xl" glass="static" data-cuelume-close onClick={onBack}>
          <IconArrowLeft aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  )
}

/**
 * The doohickey open at /doohickeys/<id>, full screen over the homepage, which stays mounted and
 * recedes behind it as the Gallery's photos make it (src/lib/page-recede.ts). The URL is the
 * state: opening a card navigates there, and the view opens out of the card
 * (src/doohickeys/flight.ts); Back, Escape, the back button or a swipe down from the top edge
 * goes back to /, and the view flies home into the card. The contents and the arrow keys step to
 * another doohickey in place of this one, replacing the URL, so Back still closes. A visit straight
 * to the address opens it already full screen; its close scrolls the card into view behind it
 * first.
 */
export default function DoohickeyView({
  openId,
  openedOnLoad,
}: {
  /** The doohickey the URL names, or null at /. */
  openId: string | null
  /** The doohickey the page was first loaded open on, if any: it opens without flying. */
  openedOnLoad: string | null
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion() ?? false
  const { shownId, closing, landed, setLanded, closed, direction } = useShown(
    openId,
    openedOnLoad,
    reduceMotion,
  )
  const progress = useMotionValue(0)
  const [flight] = useState(() => new DoohickeyFlight(progress, { landed: setLanded, closed }))
  const rootRef = useRef<HTMLElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  // The router saves and restores every scrolled element's scroll by its place in the page, and each
  // open's scroller takes the place of the last: without an id of its own, a close (going Back)
  // set it to where an earlier view, even one from before a reload, had been scrolled. Random, as a
  // counter would restart after a reload and match what the router kept in sessionStorage.
  const scroller = useCallback((element: HTMLDivElement | null) => {
    scrollerRef.current = element
    element?.setAttribute('data-scroll-restoration-id', crypto.randomUUID())
  }, [])

  // A step starts the next doohickey at its top, its card in view.
  useLayoutEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 })
  }, [shownId])
  const setRoot = useCallback(
    (root: HTMLElement | null) => {
      rootRef.current = root
      flight.setRoot(root)
      // The view takes focus as it opens, so keys reach it and a screen reader lands in it.
      root?.focus({ preventScroll: true })
    },
    [flight],
  )

  useEffect(() => {
    const unsubscribe = progress.on('change', flight.paint)
    window.addEventListener('resize', flight.resize)
    return () => {
      unsubscribe()
      window.removeEventListener('resize', flight.resize)
      flight.reset()
    }
  }, [flight, progress])

  // A close that goes Back has the router restore the homepage's scroll as it renders, the
  // Doohickeys row's sideways scroll included: back to the card the doohickey was opened from, not
  // the one it closes on after a step. The row rests on its card again once the router has.
  useEffect(() => router.subscribe('onRendered', flight.restRow), [flight, router])

  // The motion and the page behind follow the URL.
  useLayoutEffect(() => {
    if (!openId) flight.close({ reduceMotion })
    else if (flight.phase === 'open') flight.step(openId)
    else flight.open(openId, { direct: openId === openedOnLoad, reduceMotion })
  }, [flight, openId, openedOnLoad, reduceMotion])

  const requestClose = useCallback(() => {
    if (flight.phase !== 'open') return
    if (flight.pushed && router.history.canGoBack()) router.history.back()
    else void navigate({ to: '/', replace: true, resetScroll: false })
  }, [flight, navigate, router])

  // The homepage's contents close it from their back row.
  useEffect(() => setDoohickeyCloser(requestClose), [requestClose])

  const index = shownId ? indexOf(shownId) : -1

  const stepTo = (step: Step) => {
    const next = doohickeys[index + step]
    if (index < 0 || !next || flight.phase !== 'open') return
    play('select', { emphasis: 'subtle', direction: step > 0 ? 'forward' : 'back' })
    void navigate({
      to: '/doohickeys/$id',
      params: { id: next.id },
      replace: true,
      resetScroll: false,
    })
  }

  // Escape closes it and the arrow keys step, wherever focus is while it is open (the view or
  // the contents beside it).
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    // Something in the open card that takes the key itself (the essay's comparison takes the
    // arrows, an open popover Escape) has it.
    if (event.defaultPrevented) return
    if (event.key === 'Escape') {
      play('close')
      requestClose()
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    // Not with a modifier (Alt+Left is the browser's Back), nor a held key's repeats.
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.repeat) return
    event.preventDefault()
    stepTo(event.key === 'ArrowLeft' ? -1 : 1)
  })
  const open = shownId !== null && !closing
  useEffect(() => {
    if (!open) return
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [open])

  const swipe = useSwipeHome(flight, landed, requestClose)

  // A direct visit's text is already on screen in the cover, which the view takes over from, so
  // it doesn't come in again; any other doohickey shown after it, or after a close, does.
  const [quietId, setQuietId] = useState(openedOnLoad)
  if (quietId !== null && ((shownId !== null && shownId !== quietId) || closing)) setQuietId(null)

  if (shownId === null) return null
  const doohickey = doohickeyById(shownId)
  return (
    // Not a dialog but a page of its own, over the homepage, which goes inert behind it
    // (src/doohickeys/flight.ts): the homepage's contents stay above it and in reach, as they
    // couldn't beside a modal dialog. In main, at z-40, over the Sunlit light (z-20) and the blind
    // wand (z-30), and under the contents (z-45). With reduced motion it fades in, and out on
    // closing (fadeOut).
    <section
      ref={setRoot}
      tabIndex={-1}
      aria-labelledby="doohickey-title"
      // Hidden until the flight first paints it: the server renders it too, unposed (a backdrop of
      // the page's colour over the cover's card, the card at nothing, its content in the corner),
      // and a direct visit showed that until the page hydrated.
      data-unposed=""
      className="fixed inset-0 z-40 outline-none data-unposed:invisible motion-reduce:transition-opacity motion-reduce:duration-200 motion-reduce:starting:opacity-0"
    >
      {/* The page's colour, covering the page behind as the card grows. */}
      <div data-flight="backdrop" className="fixed inset-0 bg-surface-1" />
      {/* The open card and its text scroll together, as a page of its own: the card scrolls away
          as the text is read. Landed, it scrolls; in flight it only keeps its scroll (hidden is
          still a scroll container), so a close takes off from where the card has scrolled to. The
          flight places the card in its frame (src/doohickeys/flight.ts). */}
      <div
        ref={scroller}
        data-flight="scroller"
        className={cn(
          'fixed inset-0',
          landed && !closing ? 'overflow-y-auto overscroll-y-contain' : 'overflow-hidden',
        )}
      >
        {/* The card, growing into the open card. Its box is set as it grows, not scaled, so its
            corners keep their radius at any size. */}
        <div
          data-flight="frame"
          aria-hidden="true"
          className={`pointer-events-none absolute ${cardFill}`}
        />
        {/* What the open card holds, at its full size, cropped to the card. */}
        <div data-flight="content" className="absolute">
          <DoohickeyContent id={shownId} direction={direction} reduceMotion={reduceMotion} />
        </div>
        {/* Its name and text under it, in the homepage's column. */}
        <div data-flight="caption">
          {/* Keyed, so a step's text comes in afresh. */}
          <DoohickeyText
            key={shownId}
            id={shownId ?? ''}
            name={doohickey?.name}
            made={doohickey?.made}
            titleId="doohickey-title"
            enter={shownId !== quietId}
          />
        </div>
      </div>
      <DoohickeyControls shown={landed && !closing} onBack={requestClose} swipe={swipe} />
    </section>
  )
}
