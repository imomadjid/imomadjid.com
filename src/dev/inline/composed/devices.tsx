import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { useBeat, useLive } from '../objects/ambient'
import { RealDevices, devices } from '../objects/morph'
import { useCanHover } from '../objects/shared'

/**
 * “Apple [device] ecosystem”, the device that keeps changing between the two words
 * (objects-web-mobile-morph, in its default look), as the phrase alone: the concept's own
 * component holds its whole paragraph and its chips, so this is its button with both taken off
 * it. The two words and the device stay on one line, with real spaces either side.
 */
export function AppleDevice() {
  const reduce = useReducedMotion() ?? false
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [index, setIndex] = useState(0)
  // A pointer resting on the device holds it on the one it shows.
  const [held, setHeld] = useState(false)

  // Left alone it becomes the next device every three and a half seconds.
  useBeat(live && !held, 3500, () => setIndex((current) => (current + 1) % devices.length), 1800)

  return (
    <span className="whitespace-nowrap">
      Apple{' '}
      <button
        ref={button}
        type="button"
        aria-label={`${devices[index]?.name ?? 'Device'}; show the next device`}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && canHover) setHeld(true)
        }}
        onPointerLeave={() => setHeld(false)}
        onClick={() => {
          play('select', { emphasis: 'subtle' })
          setIndex((current) => (current + 1) % devices.length)
        }}
        className="relative -my-2 inline-block h-[1.3em] w-[1.6em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.32em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        <span
          className={cn(
            'block size-full transition-[scale] duration-300 ease-out',
            held && 'scale-[1.14]',
          )}
        >
          <RealDevices index={index} still={reduce} />
        </span>
      </button>{' '}
      ecosystem
    </span>
  )
}
