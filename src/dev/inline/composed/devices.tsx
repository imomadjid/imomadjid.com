import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

import { cn } from '#/lib/utils'

import { useBeat, useLive } from '../objects/ambient'
import { RealDevices } from '../objects/morph'
import { useCanHover } from '../objects/shared'

// The loop the concept's own drawing runs through, in its order.
const names = ['iPhone 18 Pro', 'iPhone Duo', 'iPad Pro', 'MacBook Pro']
const PHONE = 0
const LAPTOP = 3

/**
 * “web and mobile” with the device that keeps changing after it (objects-web-mobile-morph, in
 * its default look), as the phrase alone: the concept's own component holds its whole paragraph
 * and its chips, so this is that component with both taken off it. The device and the word before
 * it stay on one line, and an ordinary space follows it.
 */
export function WebAndMobile() {
  const reduce = useReducedMotion() ?? false
  const canHover = useCanHover()
  const button = useRef<HTMLButtonElement>(null)
  const live = useLive(button)
  const [index, setIndex] = useState(0)
  // What a pointer holds it on: a word's device, or whichever it shows under the pointer itself.
  const [held, setHeld] = useState<'web' | 'mobile' | 'glyph' | null>(null)

  // Left alone it becomes the next device every three and a half seconds.
  useBeat(live && !held, 3500, () => setIndex((current) => (current + 1) % names.length), 1800)

  const word = (which: 'web' | 'mobile') => ({
    onPointerEnter: (event: ReactPointerEvent) => {
      if (event.pointerType !== 'mouse' || !canHover) return
      setHeld(which)
      setIndex(which === 'web' ? LAPTOP : PHONE)
    },
    onPointerLeave: () => setHeld(null),
    className: cn(
      'cursor-default transition-colors duration-200',
      held === which && 'text-neutral-900 dark:text-neutral-100',
    ),
  })

  return (
    <>
      <span {...word('web')}>web</span> and{' '}
      <span className="whitespace-nowrap">
        <span {...word('mobile')}>mobile</span>
        <button
          ref={button}
          type="button"
          aria-label={`${names[index] ?? 'Device'}; show the next device`}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse' && canHover) setHeld('glyph')
          }}
          onPointerLeave={() => setHeld(null)}
          onClick={() => {
            play('select', { emphasis: 'subtle' })
            setIndex((current) => (current + 1) % names.length)
          }}
          className="relative -my-2 ml-[0.18em] inline-block h-[1.3em] w-[1.6em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.32em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <span
            className={cn(
              'block size-full transition-[scale] duration-300 ease-out',
              held === 'glyph' && 'scale-[1.14]',
            )}
          >
            <RealDevices index={index} still={reduce} />
          </span>
        </button>
      </span>
    </>
  )
}
