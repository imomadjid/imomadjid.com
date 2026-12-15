import { play } from 'cuelume'
import { AnimatePresence, motion, useAnimate, useReducedMotion, useSpring } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import cameraUrl from '#/assets/camera/fujifilm-x-t30-iii.webp'
import { featuredCount, galleryPhotos } from '#/lib/gallery'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Para, labAsset } from '../kit'
import { Chip, Chips, CrispImage, floatingPill, useCanHover } from './shared'

// The X-T30 in the sentence prints an instant photo of one of the Gallery's featured shots,
// developing as it slides out, its recipe written on the chin.

type Body = 'cutout' | 'clay'

const featured = galleryPhotos.slice(0, featuredCount)

function InstantPrint({ index, reduce }: { index: number; reduce: boolean }) {
  const photo = featured[index % featured.length]
  if (!photo) return null
  return (
    <motion.span
      aria-hidden="true"
      className="absolute bottom-0 left-1/2 block h-[78px] w-[64px] bg-white px-[6px] pt-[6px] shadow-[0_4px_12px_rgb(0_0_0/0.14),0_0_0_0.5px_rgb(0_0_0/0.06)] dark:bg-neutral-100 dark:shadow-[0_4px_14px_rgb(0_0_0/0.5)]"
      style={{ x: '-50%', rotate: -4, originY: 1 }}
      initial={reduce ? { opacity: 0, y: 0 } : { y: '105%' }}
      animate={reduce ? { opacity: 1, y: 0 } : { y: 0 }}
      exit={reduce ? { opacity: 0 } : { y: '105%' }}
      transition={toMotion(swiftui.smooth)}
    >
      <span className="block h-[56px] w-full overflow-hidden bg-neutral-800">
        <img
          src={photo.thumb}
          alt={photo.alt}
          draggable={false}
          className={cn('size-full object-cover', !reduce && 'objects-develop')}
        />
      </span>
      <span className="block truncate pt-px text-center font-hand text-[12px] leading-[15px] text-neutral-500">
        {photo.recipe?.name ?? ''}
      </span>
    </motion.span>
  )
}

function Camera({ body }: { body: Body }) {
  const reduce = Boolean(useReducedMotion())
  const canHover = useCanHover()
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const tiltX = useSpring(0, toMotion(swiftui.interactive))
  const tiltY = useSpring(0, toMotion(swiftui.interactive))
  const [printed, setPrinted] = useState(false)
  const [photo, setPhoto] = useState(0)
  const [bloom, setBloom] = useState(0)
  const [told, setTold] = useState(false)
  const hide = useRef<ReturnType<typeof setTimeout>>(undefined)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  // As the paragraph lands it tilts forward and back, as if checking the shot.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (reduce || !scope.current) return
      void animate(scope.current, { rotate: [0, -4, 0] }, { duration: 0.7, ease: [0.3, 0, 0.3, 1] })
      if (body === 'clay') setBloom((n) => n + 1)
    }, 700)
    return () => clearTimeout(timer)
    // Once, on mount.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [])
  useEffect(
    () => () => {
      clearTimeout(hide.current)
      timers.current.forEach(clearTimeout)
    },
    [],
  )

  const print = () => {
    clearTimeout(hide.current)
    if (!printed) {
      setPhoto((n) => n + 1)
      setPrinted(true)
    }
  }
  const putAway = (after: number) => {
    clearTimeout(hide.current)
    hide.current = setTimeout(() => {
      setPrinted(false)
      setTold(false)
    }, after)
  }

  const flash = () => {
    if (!reduce) setBloom((n) => n + 1)
  }

  const height = body === 'cutout' ? '1.3em' : '1.2em'
  return (
    <button
      type="button"
      aria-label="Fujifilm X-T30"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && canHover) print()
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || reduce) return
        const box = event.currentTarget.getBoundingClientRect()
        tiltY.set(((event.clientX - box.left) / box.width - 0.5) * 30)
        tiltX.set(-((event.clientY - box.top) / box.height - 0.5) * 30)
      }}
      onPointerLeave={(event) => {
        tiltX.set(0)
        tiltY.set(0)
        if (event.pointerType === 'mouse') putAway(2500)
      }}
      onClick={(event) => {
        // A first tap on a touch screen prints; after that, clicks fire the flash.
        if (!printed) {
          print()
          flash()
          play('tap')
          if (
            event.nativeEvent instanceof PointerEvent &&
            event.nativeEvent.pointerType !== 'mouse'
          )
            putAway(4000)
          return
        }
        if (!told) {
          flash()
          play('tap')
          setTold(true)
        } else {
          play('open')
        }
        if (!canHover) putAway(4000)
      }}
      onBlur={() => putAway(600)}
      onFocus={() => print()}
      className="relative mx-0.5 -my-2 inline-block cursor-pointer touch-manipulation rounded-md p-0 outline-none [perspective:200px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      style={{ height, verticalAlign: body === 'cutout' ? '-0.28em' : '-0.22em' }}
    >
      {/* The print slides up out of the camera's top, clipped there so it seems to come from inside. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[62%] left-1/2 z-10 block h-[96px] w-[96px] -translate-x-1/2 overflow-hidden"
      >
        <AnimatePresence>
          {printed && <InstantPrint key={photo} index={photo - 1} reduce={reduce} />}
        </AnimatePresence>
      </span>
      <motion.span
        ref={scope}
        className="relative z-20 block h-full [transform-style:preserve-3d]"
        style={{ rotateX: tiltX, rotateY: tiltY }}
      >
        {body === 'cutout' ? (
          <CrispImage
            src={cameraUrl}
            className="block aspect-[270/175] h-full dark:brightness-90"
          />
        ) : (
          <CrispImage
            src={labAsset('3d/3dicons/camera-clay.png')}
            className="objects-clay-png block aspect-square h-full"
          />
        )}
        {bloom > 0 && (
          <span
            key={bloom}
            aria-hidden="true"
            className="objects-bloom pointer-events-none absolute top-[55%] left-1/2 block size-[1.5em] -translate-1/2 rounded-full"
          />
        )}
      </motion.span>
      <AnimatePresence>
        {told && (
          <motion.span
            aria-hidden="true"
            className={cn(floatingPill, 'top-full mt-1.5')}
            style={{ x: '-50%' }}
            initial={{ opacity: 0, y: -4, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(2px)' }}
            transition={toMotion(swiftui.snappy)}
          >
            In the Gallery on the homepage
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

function CameraPrint() {
  const [body, setBody] = useState<Body>('cutout')
  return (
    <div>
      <Para>
        I want you to guess my taste in design and engineering from just playing around with this
        site, or from what I shoot on my <Camera key={body} body={body} />{' '}
        <span className="font-medium text-neutral-900 dark:text-neutral-100">X-T30</span>. I’m the
        type of guy who cares less about what I’m building and more <em>how</em> to make it leave a
        lasting impression, something that inspires people and genuinely makes them say “wow.”
      </Para>
      <Chips>
        <Chip on={body === 'cutout'} onToggle={() => setBody('cutout')}>
          the Gallery’s cut-out
        </Chip>
        <Chip on={body === 'clay'} onToggle={() => setBody('clay')}>
          clay
        </Chip>
      </Chips>
    </div>
  )
}

export const cameraPrint = CameraPrint
