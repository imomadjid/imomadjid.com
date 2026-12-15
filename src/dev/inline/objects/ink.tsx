import { play } from 'cuelume'
import { motion, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, labAsset } from '../kit'
import { Chip, Chips, useAfter } from './shared'

// 3dicons' white clay dipped in each word's ink: the ink multiplies over the clay, masked by it,
// so it reads as coloured clay that keeps its own shading.

type Ink = 'terracotta' | 'blueprint' | 'leaf'

const inks = {
  terracotta: 'oklch(0.6 0.15 35)',
  blueprint: 'oklch(0.56 0.13 250)',
  leaf: 'oklch(0.62 0.13 150)',
} satisfies Record<Ink, string>
// Lighter in dark mode, so the clay doesn't glow.
const darkInks = {
  terracotta: 'oklch(0.75 0.15 35)',
  blueprint: 'oklch(0.75 0.13 250)',
  leaf: 'oklch(0.75 0.13 150)',
} satisfies Record<Ink, string>

function InkedClay({
  file,
  ink,
  order,
  tinted,
  onToggle,
  label,
}: {
  file: string
  ink: Ink
  order: number
  tinted: boolean
  onToggle: () => void
  label: string
}) {
  const reduce = useReducedMotion()
  const shown = useAfter(700 + order * 90)
  const rotate = useSpring(0, toMotion(swiftui.snappy))
  const [hovered, setHovered] = useState(false)
  const src = labAsset(`3d/3dicons/${file}`)

  // After they settle, one 2° breath, then still.
  useEffect(() => {
    if (!shown || reduce) return
    const timers = [setTimeout(() => rotate.set(2), 650), setTimeout(() => rotate.set(0), 1250)]
    return () => timers.forEach(clearTimeout)
  }, [shown, reduce, rotate])

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={tinted}
      onClick={() => {
        play('toggle', { emphasis: 'subtle' })
        onToggle()
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || reduce) return
        const box = event.currentTarget.getBoundingClientRect()
        rotate.set(((event.clientX - box.left) / box.width - 0.5) * 12)
      }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => {
        setHovered(false)
        rotate.set(0)
      }}
      className="relative -my-2 ml-0.5 inline-block size-[1.15em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.22em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      // SAFETY: --ink and --ink-dark are custom properties, which CSSProperties has no key for.
      style={
        {
          '--ink': inks[ink],
          '--ink-dark': darkInks[ink],
        } as CSSProperties
      }
    >
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 block"
        initial={reduce ? false : { scale: 0.6, opacity: 0, filter: 'blur(4px)' }}
        animate={
          shown || reduce
            ? { scale: hovered ? 1.08 : 1, opacity: 1, filter: 'blur(0px)' }
            : { scale: 0.6, opacity: 0, filter: 'blur(4px)' }
        }
        style={{ rotate }}
        transition={toMotion(hovered ? swiftui.snappy : swiftui.bouncy)}
      >
        {/* The contact shadow grows as it lifts toward the pointer. */}
        <span
          className={cn(
            'absolute inset-0 block transition-[filter] duration-300',
            hovered
              ? 'drop-shadow-[0_3px_3px_rgb(0_0_0/0.2)]'
              : 'drop-shadow-[0_1px_1px_rgb(0_0_0/0.14)]',
          )}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            className="absolute inset-0 size-full object-contain select-none dark:brightness-[0.85]"
          />
          <span
            className={cn(
              'absolute inset-0 block bg-(--ink) mix-blend-multiply transition-opacity duration-300 dark:bg-(--ink-dark)',
              !tinted && 'opacity-0',
            )}
            style={{
              maskImage: `url(${src})`,
              maskSize: 'contain',
              maskRepeat: 'no-repeat',
              maskPosition: 'center',
            }}
          />
        </span>
      </motion.span>
    </button>
  )
}

function ClayInk() {
  const [tinted, setTinted] = useState(true)
  const [meetings, setMeetings] = useState(false)
  const toggle = () => setTinted((on) => !on)
  const object = (file: string, ink: Ink, order: number, label: string) => (
    <InkedClay
      file={file}
      ink={ink}
      order={order}
      tinted={tinted}
      onToggle={toggle}
      label={label}
    />
  )
  return (
    <div>
      <div className="space-y-8">
        <Lead>
          Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world
          of tech we’re in, I like to think my love for design{' '}
          {object('paint-brush-clay.png', 'terracotta', 0, 'Paint brush')}, engineering{' '}
          {object('computer-clay.png', 'blueprint', 1, 'Computer')}, and product{' '}
          {object('rocket-clay.png', 'leaf', 2, 'Rocket')} makes me worthy of being called a design
          engineer.
        </Lead>
        {meetings && (
          <Para>
            …Before that, I was a UX engineer at Meeting.ai, where I designed and built apps across
            web and mobile that use AI before, during{' '}
            {object('mic-clay.png', 'blueprint', 0, 'Microphone')}, and after{' '}
            {object('chat-bubble-clay.png', 'leaf', 1, 'Chat bubble')} meetings.
          </Para>
        )}
      </div>
      <Chips>
        <Chip on={meetings} onToggle={() => setMeetings((on) => !on)}>
          paragraph two
        </Chip>
      </Chips>
    </div>
  )
}

export const clayInk = ClayInk
