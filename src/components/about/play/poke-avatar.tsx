import { play } from 'cuelume'
import { animate, motionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { ComponentProps, ComponentType, ReactNode } from 'react'

import { BodyLayer } from '#/components/about/shared/body-layer'
import { useCalm } from '#/components/about/shared/media'
import { spring, toMotion } from '#/lib/transition'

import type AvatarScare from './avatar-scare'
import type { Scare } from './avatar-scare'

// An easter egg on the homepage's avatar: poke Imo's photo and it wobbles, a little more each
// time. Keep poking and two hands grab it and lunge out of the page at you, his face with them
// (./avatar-scare.tsx, loaded with the hands at the first poke, so a page no one pokes never
// loads them). The photo itself never leaves the row, and nothing shows until it is found.
//
// The poke wraps the avatar as it is (src/components/profile-avatar.tsx), so its sleep goes on
// as before: only the photo turns, so the Z's float on steady while it wobbles. The button is a
// sibling of the blind wand, never its ancestor, so what it does to itself holds no layer over
// the wand.

/** Pokes in a row, each within `GAP` ms of the last, that bring the hands. */
const POKES = 5
const GAP = 700
/** Each poke in a row wobbles with a little more bounce. */
const bounces = [0.15, 0.25, 0.35, 0.45]
/** How tight the hands squeeze the photo as they grab it. */
const SQUEEZE = 0.84

type ScareView = ComponentType<ComponentProps<typeof AvatarScare>>
let loading: Promise<ScareView> | undefined
const load = () => {
  if (loading) return loading
  loading = import('./avatar-scare').then((module) => {
    // The hands come with it, so they are there when the fifth poke wants them.
    new Image().src = module.hands
    return module.default
  })
  // Offline, the next poke tries again.
  loading.catch(() => {
    loading = undefined
  })
  return loading
}

/** Wraps the avatar (`<ProfileAvatar />`) in the poke. */
export function PokeAvatar({ children }: { children: ReactNode }) {
  const calm = useCalm()
  const button = useRef<HTMLButtonElement>(null)
  const [rotate] = useState(() => motionValue(0))
  const [squash] = useState(() => motionValue(1))
  const [Scared, setScared] = useState<ScareView>()
  const [scare, setScare] = useState<{ at: Scare; photo: string } | null>(null)
  const streak = useRef({ count: 0, at: 0 })
  const busy = useRef(false)

  // Only the photo turns; the poke's squeeze takes the whole avatar.
  useEffect(() => {
    const element = button.current
    if (!element) return
    const photo = () => element.querySelector('img')
    const stopTurn = rotate.on('change', (turn) => {
      const image = photo()
      if (image) image.style.rotate = turn === 0 ? '' : `${turn.toFixed(2)}deg`
    })
    const stopSquash = squash.on('change', (scale) => {
      element.style.scale = scale === 1 ? '' : scale.toFixed(4)
    })
    return () => {
      stopTurn()
      stopSquash()
      rotate.stop()
      squash.stop()
      busy.current = false
    }
  }, [rotate, squash])

  const poke = () => {
    const element = button.current
    if (!element) return
    void load().then(
      (view) => setScared(() => view),
      // Offline, the scare never comes: the pokes count again.
      () => {
        busy.current = false
        setScare(null)
      },
    )
    // While the scare is on, more pokes do nothing: one at a time.
    if (busy.current) return
    play('select')
    const now = performance.now()
    const count = now - streak.current.at < GAP ? streak.current.count + 1 : 1
    streak.current = { count, at: now }
    if (!calm)
      animate(rotate, 0, {
        ...toMotion(spring(0.45, bounces[Math.min(bounces.length - 1, count - 1)])),
        velocity: (count % 2 ? 1 : -1) * (240 + count * 90),
      })
    if (count < POKES) return
    streak.current = { count: 0, at: 0 }
    busy.current = true
    // The box's middle holds still while the photo wobbles; its width is the layout's.
    const box = element.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const photo = element.querySelector('img')?.currentSrc ?? ''
    setScare({
      at: {
        x,
        y,
        size: element.offsetWidth,
        dx: window.innerWidth / 2 - x,
        dy: window.innerHeight / 2 - y,
      },
      photo,
    })
    // Grabbed: the photo is squeezed. It springs back as its face is carried off.
    if (!calm) animate(squash, SQUEEZE, { duration: 0.1, ease: 'easeOut' })
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Poke Imo"
        onClick={poke}
        className="block shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        {children}
      </button>
      {scare && Scared && (
        <BodyLayer>
          <Scared
            scare={scare.at}
            photo={scare.photo}
            rotate={rotate}
            squash={squash}
            squeeze={SQUEEZE}
            calm={calm}
            onGone={() => {
              busy.current = false
              setScare(null)
              // The face's copy let go of the wobble it shared as it went: the photo settles.
              if (calm) rotate.set(0)
              else animate(rotate, 0, toMotion(spring(0.45, bounces[0])))
            }}
          />
        </BodyLayer>
      )}
    </>
  )
}
