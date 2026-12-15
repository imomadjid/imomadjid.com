import { IconArrowUpRight } from '@tabler/icons-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { SampleButton } from '#/components/doohickey-sample'
import { doohickeys } from '#/lib/doohickeys'
import { glassSurface } from '#/lib/glass'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { LAND_AT, useAfter, useCalm, useCanHover } from './shared'

// A glass slot in the sentence, a keyhole onto the first doohickey: a sliver of its button shows
// through. Hover and it opens wide enough to press the button for real.

const first = doohickeys[0]

function Keyhole() {
  const calm = useCalm()
  const canHover = useCanHover()
  const landed = useAfter(calm ? 0 : LAND_AT)
  const [open, setOpen] = useState(false)
  const [focusOpen, setFocusOpen] = useState(false)
  const wide = (open && canHover) || focusOpen

  // Closing when focus leaves the whole keyhole.
  useEffect(() => {
    if (!focusOpen) return
    const away = () => {
      if (!document.activeElement?.closest('[data-keyhole]')) setFocusOpen(false)
    }
    document.addEventListener('focusin', away)
    return () => document.removeEventListener('focusin', away)
  }, [focusOpen])

  const size = wide
    ? { width: '9em', height: '2.2em' }
    : { width: landed ? '2.4em' : '0.4em', height: '1.25em' }

  return (
    <motion.span
      data-keyhole
      className="group relative isolate mx-0.5 inline-flex items-center justify-center overflow-hidden rounded-[0.4em] align-[-0.28em]"
      initial={false}
      animate={size}
      transition={calm ? { duration: 0 } : toMotion(swiftui.smooth)}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={() => setOpen(false)}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-0 -z-10 rounded-[inherit] glass-card', glassSurface.rest)}
      />
      {/* An inner shadow, so the slot reads as a window into something behind the page. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] shadow-[inset_0_1px_3px_rgb(0_0_0/0.12)] dark:shadow-[inset_0_1px_3px_rgb(0_0_0/0.5)]"
      />
      <motion.span
        className="flex shrink-0 items-center justify-center text-base"
        initial={false}
        animate={{ scale: wide ? 0.72 : 0.52 }}
        transition={calm ? { duration: 0 } : toMotion(swiftui.smooth)}
      >
        <SampleButton inCard={!wide} />
      </motion.span>
      {!wide && (
        <a
          href={`/doohickeys/${first.id}`}
          aria-label={`${first.name}, a doohickey`}
          className="absolute inset-0 z-20 rounded-[inherit] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) setFocusOpen(true)
          }}
        />
      )}
      {wide && (
        <a
          href={`/doohickeys/${first.id}`}
          aria-label={`Open ${first.name}`}
          className="absolute top-[3px] right-[3px] z-20 flex size-4 items-center justify-center rounded-full text-neutral-500 transition-colors outline-none hover:bg-neutral-500/10 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-focus-ring dark:hover:text-neutral-100"
        >
          <IconArrowUpRight size={11} stroke={2} />
        </a>
      )}
    </motion.span>
  )
}

export function KeyholeDemo() {
  return (
    <Para>
      I want you to guess my taste in design and engineering from just playing around with{' '}
      <Keyhole /> this site. I’m the type of guy who cares less about what I’m building and more{' '}
      <em>how</em> to make it leave a lasting impression, something that inspires people and
      genuinely makes them say “wow.”
    </Para>
  )
}
