import { useEffect, useRef, useState } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm, useCanHover } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { devices } from '#/lib/about/academy-devices'
import { cn } from '#/lib/utils'

import { DeviceDrawing } from './device-drawing'

/** Left alone, it becomes the next device this often (ms), the first time this long after it shows. */
const EVERY = 3500
const FIRST = 1800

/**
 * “Apple [device] ecosystem”: the device between the two words keeps changing, iPhone, iPhone
 * Duo, iPad Pro, MacBook Pro, and a press (or tap) steps it on. The anchor for “Apple ecosystem”.
 * The two words and the device stay on one line, with real spaces either side so the words copy
 * apart. A pointer resting on it holds it on the one it shows; under reduced motion it rests on
 * the iPhone and a press changes it at once.
 */
export function AppleDevice() {
  const calm = useCalm()
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const inFocus = useInFocus(button)
  const onScreen = useOnScreen(button)
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const next = () => setIndex((current) => (current + 1) % devices.length)

  // It moves by itself only once its word has come in, on screen in a showing tab, and unheld.
  const live = inFocus && onScreen && !calm && !held
  useEffect(() => {
    if (!live) return
    let timer = window.setTimeout(function beat() {
      setIndex((current) => (current + 1) % devices.length)
      timer = window.setTimeout(beat, EVERY)
    }, FIRST)
    return () => window.clearTimeout(timer)
  }, [live])

  return (
    <span className="whitespace-nowrap">
      Apple{' '}
      <button
        ref={button}
        type="button"
        aria-label={`${devices[index]?.name ?? 'Device'}; show the next device`}
        data-cuelume-select
        data-cuelume-emphasis="subtle"
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && canHover) setHeld(true)
        }}
        onPointerLeave={() => setHeld(false)}
        onClick={next}
        className="relative -my-2 inline-block h-[1.3em] w-[1.6em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.32em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span
          className={cn(
            'block size-full transition-[scale] duration-300 ease-out motion-reduce:transition-none',
            held && 'scale-[1.14]',
          )}
        >
          <DeviceDrawing index={index} still={calm} wallpapers={inFocus && onScreen} />
        </span>
      </button>{' '}
      ecosystem
    </span>
  )
}
