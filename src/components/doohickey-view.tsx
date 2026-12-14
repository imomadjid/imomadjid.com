import { Dialog } from '@base-ui/react/dialog'
import { IconArrowLeft } from '@tabler/icons-react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { play } from 'cuelume'
import { animate, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

import { BackLabel, backClass, DoohickeyContents } from '#/components/doohickey-contents'
import { SampleButton } from '#/components/doohickey-sample'
import { IconButton } from '#/components/ui/icon-button'
import { DoohickeyFlight } from '#/lib/doohickey-flight'
import { doohickeyTuning as tuning } from '#/lib/doohickey-settings'
import { doohickeyById, doohickeys } from '#/lib/doohickeys'
import { toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

type Step = 1 | -1

/**
 * What the view shows, following the URL as it changes: an id opens (or turns a close round),
 * another id steps, none closes. The doohickey stays shown while its close plays out after the URL
 * is back at /; `landed` is true once the open has landed, until the close starts.
 */
function useShown(openId: string | null, openedOnLoad: string | null, reduceMotion: boolean) {
  const [shownId, setShownId] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [landed, setLanded] = useState(false)
  const [seen, setSeen] = useState<{ openId: string | null; opened: boolean }>({
    openId: null,
    opened: false,
  })
  if (openId !== seen.openId) {
    const direct = !seen.opened && openId !== null && openId === openedOnLoad
    setSeen({ openId, opened: seen.opened || openId !== null })
    if (openId) {
      if (shownId === null || closing) setLanded(direct || reduceMotion)
      setShownId(openId)
      setClosing(false)
    } else if (shownId !== null) {
      setLanded(false)
      // With reduced motion Base UI fades the popup out (data-ending-style) as it closes.
      if (reduceMotion) setShownId(null)
      else setClosing(true)
    }
  }
  const closed = () => {
    setClosing(false)
    setShownId(null)
  }
  return { shownId, closing, landed, setLanded, closed }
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
  // Empty until the real doohickeys go in, but for the first one's sample button.
  return (
    <div ref={ref} className="absolute inset-0 flex items-center justify-center">
      {doohickey?.sample === 'button' && <SampleButton />}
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
  swipe,
}: {
  shown: boolean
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
        <Dialog.Close
          render={<IconButton aria-label="Back" size="4xl" glass="static" data-cuelume-close />}
        >
          <IconArrowLeft aria-hidden="true" />
        </Dialog.Close>
      </div>
    </div>
  )
}

/**
 * The doohickey open at /doohickeys/<id>, full screen over the homepage, which stays mounted and
 * recedes behind it as the Gallery's photos make it (src/lib/page-recede.ts). The URL is the
 * state: opening a card navigates there, and the view opens out of the card
 * (src/lib/doohickey-flight.ts); Back, Escape, the back button or a swipe down from the top edge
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
  const { shownId, closing, landed, setLanded, closed } = useShown(
    openId,
    openedOnLoad,
    reduceMotion,
  )
  // Which way the last step went, for the incoming content's slide.
  const [direction, setDirection] = useState<Step>(1)
  const progress = useMotionValue(0)
  const [flight] = useState(
    () => new DoohickeyFlight(progress, { landed: () => setLanded(true), closed }),
  )
  const popupRef = useRef<HTMLDivElement>(null)
  const setRoot = useCallback(
    (root: HTMLDivElement | null) => {
      popupRef.current = root
      flight.setRoot(root)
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

  // The motion and the page behind follow the URL.
  useLayoutEffect(() => {
    if (!openId) flight.close({ reduceMotion })
    else if (flight.phase === 'open') flight.step(openId)
    else flight.open(openId, { direct: openId === openedOnLoad, reduceMotion })
  }, [flight, openId, openedOnLoad, reduceMotion])

  const requestClose = () => {
    if (flight.phase !== 'open') return
    if (flight.pushed && router.history.canGoBack()) router.history.back()
    else void navigate({ to: '/', replace: true, resetScroll: false })
  }

  const index = doohickeys.findIndex((item) => item.id === shownId)
  const canStep = (step: Step) =>
    index >= 0 && index + step >= 0 && index + step < doohickeys.length

  const stepTo = (step: Step) => {
    if (!canStep(step) || flight.phase !== 'open') return
    play('select', { emphasis: 'subtle', direction: step > 0 ? 'forward' : 'back' })
    setDirection(step)
    void navigate({
      to: '/doohickeys/$id',
      params: { id: doohickeys[index + step].id },
      replace: true,
      resetScroll: false,
    })
  }

  // A doohickey picked from the contents: its link replaces the address; this sounds the step and
  // slides its content in from the side it lies on.
  const onSelect = (id: string) => {
    const to = doohickeys.findIndex((item) => item.id === id)
    if (to === index || to < 0) return
    const step: Step = to > index ? 1 : -1
    play('select', { emphasis: 'subtle', direction: step > 0 ? 'forward' : 'back' })
    setDirection(step)
  }

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    // Not with a modifier (Alt+Left is the browser's Back), nor a held key's repeats.
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.repeat) return
    event.preventDefault()
    stepTo(event.key === 'ArrowLeft' ? -1 : 1)
  }

  const swipe = useSwipeHome(flight, landed, requestClose)

  return (
    <Dialog.Root
      open={shownId !== null}
      onOpenChange={(open, details) => {
        if (open) return
        if (details.reason === 'escape-key') play('close')
        requestClose()
      }}
    >
      {/* Portalled to the body at z-50, so it covers the Sunlit light and the blind wand. */}
      <Dialog.Portal>
        <Dialog.Popup
          ref={setRoot}
          initialFocus={popupRef}
          finalFocus={() => {
            const card = flight.card
            if (!card?.isConnected) return true
            card.focus({ preventScroll: true, focusVisible: flight.keyboard })
            return false
          }}
          onKeyDown={onKeyDown}
          // The view flies within it; with reduced motion it fades in and out instead.
          className="fixed inset-0 z-50 outline-none motion-reduce:transition-opacity motion-reduce:duration-200 motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:opacity-0"
        >
          {/* The page's colour, covering the page behind as the card grows. */}
          <div data-flight="backdrop" className="fixed inset-0 bg-surface-1" />
          {/* The card's glass, growing from the card into the open card. Its box is set as it
              grows, not scaled, so its rim stays a hairline at any size. */}
          <div
            data-flight="frame"
            aria-hidden="true"
            className="pointer-events-none fixed glass-surface shadow-glass dark:bg-black/60"
          />
          {/* What the open card holds, at its full size, cropped to the glass. */}
          <div data-flight="content" className="fixed">
            <DoohickeyContent id={shownId} direction={direction} reduceMotion={reduceMotion} />
          </div>
          {/* Its name under it, as the cards are captioned. */}
          <div data-flight="caption" data-doohickey-fade className="fixed pt-3">
            <Dialog.Title className="text-sm font-medium text-neutral-900 transition-colors duration-300 motion-reduce:transition-none dark:text-neutral-100">
              {shownId ? doohickeyById(shownId)?.name : null}
            </Dialog.Title>
          </div>
          <DoohickeyControls shown={landed && !closing} swipe={swipe} />
          {/* The contents swap in for the homepage's as the card opens, and back as it closes.
              A direct visit's are there from the start, as the server painted them. */}
          <DoohickeyContents
            shown={!closing}
            entering={!landed}
            onSelect={onSelect}
            back={
              <Dialog.Close data-cuelume-close className={backClass}>
                <BackLabel />
              </Dialog.Close>
            }
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
