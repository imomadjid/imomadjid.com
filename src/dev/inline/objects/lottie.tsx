import { play } from 'cuelume'
import type { AnimationItem, LottiePlayer } from 'lottie-web'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { cn } from '#/lib/utils'

import { Lead, Para, labAsset } from '../kit'

// Noto's animated emoji, played once each as the paragraph comes into view, in reading order,
// then on hover or a click. At rest each holds its first frame, so they read as plain emoji.

let player: Promise<LottiePlayer> | undefined
const loadPlayer = () => {
  player ??= import('lottie-web/build/player/lottie_light').then((module) => module.default)
  return player
}

function LottieEmoji({
  file,
  fallback,
  label,
  order,
  inView,
}: {
  file: string
  /** The plain emoji, shown until the animation has loaded. */
  fallback: string
  label: string
  order: number
  inView: boolean
}) {
  const reduce = useReducedMotion()
  const host = useRef<HTMLSpanElement>(null)
  const item = useRef<AnimationItem | null>(null)
  const playing = useRef(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!inView || item.current) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    void (async () => {
      const [lottie, data] = await Promise.all([
        loadPlayer(),
        fetch(labAsset(file)).then((response) => response.json()),
      ])
      if (cancelled || !host.current) return
      const animation = lottie.loadAnimation({
        container: host.current,
        renderer: 'svg',
        loop: false,
        autoplay: false,
        animationData: data,
      })
      item.current = animation
      animation.goToAndStop(0, true)
      animation.addEventListener('complete', () => {
        playing.current = false
        animation.goToAndStop(0, true)
      })
      setLoaded(true)
      // The entrance: once each, 400 ms apart in reading order.
      if (!reduce) timer = setTimeout(() => start(), 200 + order * 400)
    })()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // Loads once, the first time the paragraph comes into view.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [inView])

  useEffect(
    () => () => {
      item.current?.destroy()
      item.current = null
    },
    [],
  )

  const start = () => {
    const animation = item.current
    if (!animation || playing.current) return
    playing.current = true
    animation.goToAndPlay(0, true)
  }

  const reducedPeek = () => {
    const animation = item.current
    if (!animation) return
    animation.goToAndStop(Math.round(animation.totalFrames * 0.45), true)
    setTimeout(() => animation.goToAndStop(0, true), 700)
  }

  return (
    <button
      type="button"
      aria-label={label}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !reduce) start()
      }}
      onClick={() => {
        play('tap')
        if (reduce) reducedPeek()
        else start()
      }}
      className="relative -my-2 ml-0.5 inline-block size-[1.25em] cursor-pointer touch-manipulation rounded-md p-0 align-[-0.25em] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 grid place-items-center text-[0.95em] leading-none transition-opacity duration-200',
          loaded && 'opacity-0',
        )}
      >
        {fallback}
      </span>
      <span
        ref={host}
        aria-hidden="true"
        className={cn(
          'absolute inset-0 block opacity-0 transition-opacity duration-200 [&_svg]:block',
          loaded && 'opacity-100',
        )}
      />
    </button>
  )
}

function NotoLottie() {
  const root = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const element = root.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setInView(true)
        observer.disconnect()
      },
      { threshold: 0.4 },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={root} className="space-y-8">
      <Lead>
        Hey{' '}
        <LottieEmoji
          file="emoji/noto-anim-waving-hand.json"
          fallback="👋"
          label="Waving hand"
          order={0}
          inView={inView}
        />
        , I’m Imo. I’m a software engineer based in Jakarta{' '}
        <LottieEmoji
          file="emoji/noto-anim-globe-asia.json"
          fallback="🌏"
          label="Globe showing Asia"
          order={1}
          inView={inView}
        />
        , but in the fast-paced, messy world of tech we’re in, I like to think my love for design,
        engineering, and product makes me worthy of being called a design engineer.
      </Lead>
      <Para>
        I want you to guess my taste in design and engineering from just playing around with this
        site. I’m the type of guy who cares less about what I’m building and more <em>how</em> to
        make it leave a lasting impression, something that inspires people and genuinely makes them
        say “wow.”{' '}
        <LottieEmoji
          file="emoji/noto-anim-star-struck.json"
          fallback="🤩"
          label="Star-struck"
          order={2}
          inView={inView}
        />
      </Para>
    </div>
  )
}

export const notoLottie = NotoLottie
