import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, useGoogleFonts } from '../kit'
import { Chip, Chips } from './chips'
import { PillGlass, PillLogo, companies, pillLink, useCalm } from './shared'

// The Apple logo in the Academy's pill can be poked. Each poke wobbles it harder; the fifth spins
// it right round, and “one more thing…” writes itself in after the paragraph.

const amplitudes = [6, 10, 14, 18]
const storageKey = 'work-apple-poke'

export function ApplePoke() {
  useGoogleFonts('Caveat:wght@400..700')
  const calm = useCalm()
  const rotate = useMotionValue(0)
  const [pokes, setPokes] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [fresh, setFresh] = useState(false)
  const poked = useRef(false)
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined)

  // The note stays for the session.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- sessionStorage exists only after mount
    if (sessionStorage.getItem(storageKey)) setRevealed(true)
  }, [])
  useEffect(() => () => clearTimeout(hold.current), [])

  const poke = () => {
    poked.current = true
    const count = pokes + 1
    setPokes(count)
    if (count < 5) {
      play('tap')
      if (calm) return
      const amplitude = amplitudes[count - 1]
      // A kick of speed that the spring turns into a wobble about the amplitude.
      void animate(rotate, 0, {
        ...toMotion(spring(0.45, 0.4)),
        velocity: amplitude * (count % 2 ? 30 : -30),
      })
      return
    }
    play('success')
    setPokes(0)
    if (!revealed) {
      setRevealed(true)
      setFresh(true)
      sessionStorage.setItem(storageKey, '1')
    }
    if (calm) return
    void animate(rotate, 360, toMotion(swiftui.bouncy)).then(() => rotate.set(0))
  }

  const down = (event: ReactPointerEvent) => {
    event.stopPropagation()
    poked.current = false
    if (event.pointerType === 'touch') {
      // A long press pokes on touch; a tap still follows the link.
      clearTimeout(hold.current)
      hold.current = setTimeout(poke, 320)
      return
    }
    if (event.button !== 0) return
    event.preventDefault()
    poke()
  }
  const click = (event: MouseEvent) => {
    clearTimeout(hold.current)
    if (!poked.current) return
    event.preventDefault()
    event.stopPropagation()
  }
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    poke()
  }

  return (
    <div>
      <Para>
        I was lucky enough to get selected for the{' '}
        <a href={companies.apple.href} className={pillLink}>
          <PillGlass />
          <motion.span
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <button> can't sit inside the link
            role="button"
            tabIndex={0}
            aria-label="Poke the logo"
            className="mr-1.5 inline-block size-4 cursor-pointer rounded-[4px] align-[-0.125em] outline-none select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            style={{ rotate }}
            onPointerDown={down}
            onPointerUp={() => clearTimeout(hold.current)}
            onPointerLeave={() => clearTimeout(hold.current)}
            onClick={click}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={key}
          >
            <PillLogo company="apple" className="block" />
          </motion.span>
          Apple Developer Academy
        </a>
        , where I learned to build native experiences for the Apple ecosystem alongside world-class
        developers and mentors, in an environment even Steve Jobs would love.
        {revealed && (
          <span
            aria-hidden="true"
            className={cn(
              'work-hand ml-2 inline-block -rotate-2 text-[1.3em] leading-none font-medium text-neutral-400 dark:text-neutral-500',
              fresh && !calm && 'work-write work-write-slow',
              fresh && calm && 'work-fade-in',
            )}
          >
            one more thing…
          </span>
        )}
      </Para>
      <Chips>
        <Chip
          on={false}
          onToggle={() => {
            sessionStorage.removeItem(storageKey)
            setRevealed(false)
            setFresh(false)
            setPokes(0)
          }}
        >
          reset pokes
        </Chip>
        <span className="text-xs text-neutral-500 tabular-nums">
          {pokes > 0 ? `${pokes} of 5` : ''}
        </span>
      </Chips>
    </div>
  )
}
