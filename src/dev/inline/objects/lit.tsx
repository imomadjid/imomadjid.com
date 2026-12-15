import { play } from 'cuelume'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, Para, labAsset } from '../kit'
import { Chip, Chips, SunDial, useAfter, useSun, sunVars } from './shared'

/**
 * A clay object lit by the room: a contact shadow at its foot cast away from the sun, and a
 * highlight on the sun's side masked by the object itself. It drops onto its shadow once the
 * paragraph lands, lifts on hover (the shadow shrinks and softens: height reads off the shadow)
 * and squashes as it's pressed.
 */
export function LitObject({
  src,
  label,
  landed,
  size = '1.25em',
  align = '-0.22em',
  foot = 0.92,
  clay = true,
}: {
  src: string
  label: string
  landed: boolean
  size?: string
  align?: string
  /** Where the object's foot sits, as a share of its box from the top. */
  foot?: number
  clay?: boolean
}) {
  const reduce = useReducedMotion()
  const [lifted, setLifted] = useState(false)
  const [pressed, setPressed] = useState(false)
  const touchTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(touchTimer.current), [])
  const down = !landed && !reduce
  const mask = `url(${src})`
  return (
    <button
      type="button"
      aria-label={label}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setLifted(true)}
      onPointerLeave={() => {
        setLifted(false)
        setPressed(false)
      }}
      onPointerDown={(event) => {
        setPressed(true)
        play('tap')
        if (event.pointerType !== 'mouse') {
          setLifted(true)
          clearTimeout(touchTimer.current)
          touchTimer.current = setTimeout(() => setLifted(false), 700)
        }
      }}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      className="relative mx-0.5 -my-2 inline-block cursor-pointer touch-manipulation rounded-md p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      style={{ width: size, height: size, verticalAlign: align }}
    >
      <motion.span
        aria-hidden="true"
        className="objects-contact pointer-events-none absolute left-1/2 block h-[0.25em] w-[0.9em] rounded-[50%]"
        style={{
          top: `calc(${foot * 100}% - 0.13em)`,
          translate: 'calc(-50% - var(--sun-x, -0.7) * 0.16em) 0',
        }}
        initial={false}
        animate={{
          scale: down ? 0.6 : lifted ? 0.78 : 1,
          opacity: down ? 0.5 : lifted ? 0.6 : 1,
          filter: lifted ? 'blur(3px)' : 'blur(2px)',
        }}
        transition={toMotion(down || lifted ? swiftui.snappy : swiftui.bouncy)}
      />
      <motion.span
        aria-hidden="true"
        className="absolute inset-0 block origin-bottom"
        initial={false}
        animate={{ y: down ? -6 : lifted ? -3 : 0, scaleY: pressed ? 0.92 : 1 }}
        transition={toMotion(
          pressed ? swiftui.interactive : lifted ? swiftui.snappy : swiftui.bouncy,
        )}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          className={cn(
            'absolute inset-0 size-full object-contain select-none',
            clay && 'objects-clay-png',
          )}
        />
        <span
          className="objects-lit-core absolute inset-0 opacity-90"
          style={{ maskImage: mask }}
        />
        <span
          className="objects-lit-highlight absolute inset-0 dark:opacity-60"
          style={{ maskImage: mask }}
        />
      </motion.span>
    </button>
  )
}

function RoomLitPin() {
  const landed = useAfter(700)
  const sun = useSun()
  const [everything, setEverything] = useState(false)
  return (
    <div style={sunVars(sun.angle)}>
      <div className="space-y-8">
        <Lead>
          Hey, I’m Imo. I’m a software engineer based in
          <LitObject
            src={labAsset('3d/3dicons/map-pin-clay.png')}
            label="Pin on Jakarta"
            landed={landed}
            size="1.35em"
            align="-0.26em"
          />
          Jakarta, but in the fast-paced, messy world of tech we’re in, I like to think my love for
          design, engineering, and product makes me worthy of being called a design engineer.
        </Lead>
        {everything && (
          <Para>
            I’m a software engineer at DocDraft, building experiences that help Americans through
            high-stress, anxious legal situations
            <LitObject
              src={labAsset('3d/fluent/balance-scale.png')}
              label="Balance scale"
              landed
              clay={false}
              foot={0.9}
            />
            . Before that, I was a UX engineer at Meeting.ai, where I designed and built apps across
            web and mobile that use AI before, during
            <LitObject
              src={labAsset('3d/3dicons/mic-clay.png')}
              label="Microphone"
              landed
              foot={0.93}
            />
            , and after meetings, and I shoot on a camera
            <LitObject
              src={labAsset('3d/3dicons/camera-clay.png')}
              label="Camera"
              landed
              foot={0.92}
            />{' '}
            too.
          </Para>
        )}
      </div>
      <Chips>
        {!sun.fromScene && <SunDial angle={sun.angle} onChange={sun.setAngle} />}
        <Chip on={everything} onToggle={() => setEverything((on) => !on)}>
          light everything
        </Chip>
      </Chips>
    </div>
  )
}

export const roomLitPin = RoomLitPin
