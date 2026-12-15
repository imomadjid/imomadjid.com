import { play } from 'cuelume'
import { animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { spring, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, useGoogleFonts } from '../kit'
import { Unfold } from './asleep'
import { PreviewAsleep, figures, useAsleep, useCalm, useJakartaTime, useWallColor } from './shared'
import { ZLayer, useZs } from './zs'

// Imo's face in his own sentence, cut out of the text like a badge. While his phone's Sleep Focus
// is on it breathes and lets out a stream of tiny Z's, and an aside says so. Poke it.

const bounces = [0.15, 0.3, 0.45]

export function AvatarDemo() {
  useGoogleFonts('Caveat:wght@400..700')
  const calm = useCalm()
  const ring = useWallColor()
  const time = useJakartaTime()
  const [preview, setPreview] = useState(false)
  const asleep = useAsleep(preview)
  const { zs, send, done } = useZs()
  const rotate = useMotionValue(0)
  const [pokes, setPokes] = useState(0)
  const [hi, setHi] = useState(false)
  const hiTimer = useRef(0)

  // A steady stream of Z's while asleep and in view: one every 1.6 to 1.9 s along one heading.
  useEffect(() => {
    if (!asleep || calm) return
    const heading = 20 + Math.random() * 10
    let timer = window.setTimeout(function emit() {
      if (!document.hidden) send(heading + (Math.random() - 0.5) * 6)
      timer = window.setTimeout(emit, 1600 + Math.random() * 300)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [asleep, calm, send])
  useEffect(() => () => window.clearTimeout(hiTimer.current), [])

  const poke = () => {
    play('select')
    const count = pokes + 1
    setPokes(count)
    if (!calm) {
      const bounce = bounces[Math.min(bounces.length - 1, count - 1)]
      animate(rotate, 0, {
        ...toMotion(spring(0.45, bounce)),
        velocity: (count % 2 ? 1 : -1) * (260 + bounce * 300),
      })
    }
    if (asleep && !calm) send()
    if (!asleep && count === 5) {
      setHi(true)
      window.clearTimeout(hiTimer.current)
      hiTimer.current = window.setTimeout(() => setHi(false), 2000)
    }
  }

  return (
    <>
      <Lead>
        Hey, I’m{' '}
        <span className="relative inline-block h-[1.35em] w-[1.35em] align-[-0.3em]">
          <motion.button
            type="button"
            aria-label={asleep ? 'Imo, asleep. Poke him' : 'Imo. Poke him'}
            className="relative block size-full cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            style={{ rotate, boxShadow: `0 0 0 1.5px ${ring}` }}
            onClick={poke}
          >
            <img
              src="/images/imo-avatar.webp"
              alt=""
              draggable={false}
              className={cn(
                'block size-full rounded-full object-cover select-none',
                asleep && !calm && 'live-breathe',
              )}
            />
          </motion.button>
          <ZLayer
            zs={zs}
            done={done}
            distance={22}
            duration={3}
            size={0.62}
            className="top-[18%] left-[82%]"
          />
          {asleep && calm && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-[0.3em] left-[88%] text-[0.42em] font-semibold text-purple-500 dark:text-purple-400"
            >
              Z
            </span>
          )}
          <span
            aria-hidden="true"
            className={cn(
              'live-note pointer-events-none absolute bottom-[70%] left-[105%] z-20 -rotate-6 text-[19px] leading-none whitespace-nowrap text-neutral-500 dark:text-neutral-400',
              hi && 'live-note-in',
            )}
          >
            hi :)
          </span>
        </span>{' '}
        Imo.
        {asleep && time && (
          <>
            {' '}
            <Unfold
              words={['(he’s ', 'asleep ', 'right ', 'now, ', `${time.h12} `, 'here)']}
              className={cn('text-neutral-400 dark:text-neutral-500', figures)}
            />
          </>
        )}{' '}
        I’m a software engineer based in Jakarta, but in the fast-paced, messy world of tech we’re
        in, I like to think my love for design, engineering, and product makes me worthy of being
        called a design engineer.
      </Lead>
      <PreviewAsleep value={preview} onChange={setPreview} />
    </>
  )
}
