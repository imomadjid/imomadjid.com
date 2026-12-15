import { play } from 'cuelume'
import { motion, useAnimate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, RefObject } from 'react'

import { spring, swiftui, toMotion } from '#/lib/transition'

import { Para } from '../kit'
import {
  LAND_AT,
  PillGlass,
  PillLogo,
  companies,
  pillLink,
  relRect,
  useCalm,
  useCanHover,
} from './shared'
import type { CompanyKey, Rect } from './shared'

// Each pill's logo hops out of it as an app icon on hover; a click opens it the way iOS opens an
// app, a white card zooming out of the icon, before the site opens in a new tab.

const ICON = 26

type Launch = { company: CompanyKey; from: Rect; to: Rect } | null

function IconPill({
  company,
  index,
  frame,
  onLaunch,
}: {
  company: CompanyKey
  index: number
  frame: RefObject<HTMLDivElement | null>
  onLaunch: (company: CompanyKey, from: Rect) => void
}) {
  const calm = useCalm()
  const canHover = useCanHover()
  const [hover, setHover] = useState(false)
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const icon = useRef<HTMLSpanElement>(null)
  const { href, name } = companies[company]
  const lifted = hover && canHover

  // The install pop: each logo arrives a beat after the one before.
  useEffect(() => {
    if (calm) return
    void animate(
      scope.current,
      { scale: [0.6, 1], opacity: [0, 1] },
      { ...toMotion(swiftui.bouncy), delay: LAND_AT / 1000 + index * 0.12 },
    )
  }, [animate, scope, index, calm])

  // One edit-mode jiggle as it lifts, then it holds still.
  useEffect(() => {
    if (!lifted || calm || !icon.current) return
    void animate(
      icon.current,
      { rotate: [0, -2, 2, -1.2, 1.2, 0] },
      { duration: 0.5, ease: 'easeInOut' },
    )
  }, [lifted, calm, animate])

  const click = (event: MouseEvent<HTMLAnchorElement>) => {
    if (calm || !frame.current || !icon.current) return
    event.preventDefault()
    onLaunch(company, relRect(icon.current, frame.current))
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={pillLink}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => setHover(event.currentTarget.matches(':focus-visible'))}
      onBlur={() => setHover(false)}
      onPointerDown={() => {
        if (!calm) play('open')
      }}
      onClick={click}
    >
      <PillGlass />
      {/* The logo's place in the pill, kept so the pill never changes width. */}
      <span aria-hidden="true" className="mr-1.5 inline-block size-4 align-[-0.125em]" />
      <motion.span
        className="inline-block"
        animate={{ x: lifted && !calm ? -11 : 0 }}
        transition={toMotion(swiftui.snappy)}
      >
        {company === 'apple' ? 'Apple Developer Academy' : name}
      </motion.span>
      <motion.span
        aria-hidden="true"
        className="work-icon-drop pointer-events-none absolute top-px left-[5px]"
        style={{ width: ICON, height: ICON }}
        animate={{ y: lifted && !calm ? -(ICON + 5) : 0 }}
        transition={toMotion(swiftui.snappy)}
      >
        <span ref={scope} className="block size-full">
          <span ref={icon} className="relative block size-full">
            <span className="work-icon-shadow absolute inset-0">
              <motion.span
                className="work-icon-plate absolute inset-0"
                initial={false}
                animate={{ opacity: lifted ? 1 : 0, scale: lifted && !calm ? 1 : 0.62 }}
                transition={calm ? { duration: 0.15 } : toMotion(swiftui.snappy)}
              />
            </span>
            <PillLogo company={company} className="absolute top-[5px] left-[5px]" />
          </span>
        </span>
      </motion.span>
    </a>
  )
}

export function AppIcon() {
  const frame = useRef<HTMLDivElement>(null)
  const [launch, setLaunch] = useState<Launch>(null)
  const [home, setHome] = useState(false)

  const onLaunch = (company: CompanyKey, from: Rect) => {
    const el = frame.current
    if (!el) return
    setHome(false)
    setLaunch({
      company,
      from,
      to: { x: -8, y: -8, w: el.clientWidth + 16, h: el.clientHeight + 16 },
    })
  }

  // Back home when the window has focus again, or after a moment.
  useEffect(() => {
    if (!launch || home) return
    let opened = false
    const back = () => {
      play('close')
      setHome(true)
    }
    const timer = setTimeout(back, 1200 + 240)
    const focus = () => opened && back()
    const blur = () => {
      opened = true
    }
    window.addEventListener('focus', focus)
    window.addEventListener('blur', blur)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', focus)
      window.removeEventListener('blur', blur)
    }
  }, [launch, home])

  const rect = launch ? (home ? launch.from : launch.to) : null

  return (
    <div ref={frame} className="relative space-y-8">
      <Para>
        I’m a software engineer at{' '}
        <IconPill company="docdraft" index={0} frame={frame} onLaunch={onLaunch} />, building
        experiences that help Americans through high-stress, anxious legal situations. Before that,
        I was a UX engineer at{' '}
        <IconPill company="meetingAi" index={1} frame={frame} onLaunch={onLaunch} />, where I
        designed and built apps across web and mobile that use AI before, during, and after
        meetings.
      </Para>
      <Para>
        I was lucky enough to get selected for the{' '}
        <IconPill company="apple" index={2} frame={frame} onLaunch={onLaunch} />, where I learned to
        build native experiences for the Apple ecosystem alongside world-class developers and
        mentors, in an environment even Steve Jobs would love.
      </Para>
      {launch && rect && (
        <motion.div
          aria-hidden="true"
          className="work-launch pointer-events-none absolute z-40 flex items-center justify-center overflow-hidden"
          initial={{
            left: launch.from.x,
            top: launch.from.y,
            width: launch.from.w,
            height: launch.from.h,
            borderRadius: launch.from.w * 0.22,
          }}
          animate={{
            left: rect.x,
            top: rect.y,
            width: rect.w,
            height: rect.h,
            borderRadius: home ? launch.from.w * 0.22 : 24,
            opacity: home ? [1, 1, 0] : 1,
          }}
          transition={
            home
              ? { ...toMotion(spring(0.336)), opacity: { duration: 0.34, times: [0, 0.75, 1] } }
              : toMotion(spring(0.24))
          }
          onAnimationComplete={() => {
            if (home) {
              setLaunch(null)
              setHome(false)
            } else {
              window.open(companies[launch.company].href, '_blank', 'noopener')
            }
          }}
        >
          <PillLogo company={launch.company} className="size-10" />
        </motion.div>
      )}
    </div>
  )
}
