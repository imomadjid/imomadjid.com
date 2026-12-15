import { play } from 'cuelume'
import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { cn } from '#/lib/utils'

import { useBeat, useLive } from '../objects/ambient'
import { DeviceGlyph, devices } from '../objects/morph'
import { useCanHover } from '../objects/shared'

// objects-web-mobile-morph's words and glyph by themselves, to set in a paragraph beside other
// elements: WebMobileMorph (../objects/morph.tsx) with its paragraph taken off. The two words
// and the glyph share one state (a hovered word holds its device), so they come from one hook.
// Keep the two in step.

/** “web”, “mobile” and the device after them, which becomes the next device by itself. */
export function useWebMobile() {
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [index, setIndex] = useState(0)
  // What a pointer holds it on: a word's device, or whichever it shows under the pointer itself.
  const [held, setHeld] = useState<'web' | 'mobile' | 'glyph' | null>(null)

  // Left alone it becomes the next device every three and a half seconds.
  useBeat(live && !held, 3500, () => setIndex((current) => (current + 1) % devices.length), 1600)

  const word = (which: 'web' | 'mobile') => (
    <span
      onPointerEnter={(event: ReactPointerEvent) => {
        if (event.pointerType !== 'mouse' || !canHover) return
        setHeld(which)
        setIndex(which === 'web' ? 1 : 0)
      }}
      onPointerLeave={() => setHeld(null)}
      className={cn(
        'cursor-default transition-colors duration-200',
        held === which && 'text-neutral-900 dark:text-neutral-100',
      )}
    >
      {which}
    </span>
  )

  const device = devices[index]
  return {
    web: word('web'),
    mobile: word('mobile'),
    glyph: (
      <button
        ref={button}
        type="button"
        aria-label={`${device?.name ?? 'Device'}; show the next device`}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && canHover) setHeld('glyph')
        }}
        onPointerLeave={() => setHeld(null)}
        onClick={() => {
          play('select', { emphasis: 'subtle' })
          setIndex((current) => (current + 1) % devices.length)
        }}
        className="relative mx-[0.18em] -my-2 inline-block h-[1.3em] w-[1.6em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.32em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span
          className={cn(
            'block size-full transition-[scale] duration-300 ease-out',
            held === 'glyph' && 'scale-[1.14]',
          )}
        >
          <DeviceGlyph index={index} />
        </span>
      </button>
    ),
  }
}
