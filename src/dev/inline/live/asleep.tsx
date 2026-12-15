import { play } from 'cuelume'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { ReactNode } from 'react'

import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset } from '../kit'
import { Chip, ChipRow, GlassLayer, useAsleep, useCalm, useMounted } from './shared'
import { ZLayer, useZs } from './zs'

// A clause that's there only while Imo sleeps: his phone's Sleep Focus tells the page.

/** Words unfolding into the sentence: the box widens while each word focuses in. */
export function Unfold({ words, className }: { words: ReactNode[]; className?: string }) {
  const calm = useCalm()
  return (
    <motion.span
      className={cn('inline-block overflow-x-clip align-bottom whitespace-nowrap', className)}
      initial={calm ? false : { width: 0 }}
      animate={{ width: 'auto' }}
      exit={calm ? undefined : { width: 0, opacity: 0 }}
      transition={toMotion(swiftui.smooth)}
    >
      {words.map((word, index) => (
        <motion.span
          // oxlint-disable-next-line react/no-array-index-key -- the words never reorder
          key={index}
          className="inline-block whitespace-pre"
          initial={calm ? false : { opacity: 0, filter: 'blur(4px)' }}
          animate={{ opacity: 1, filter: 'blur(0px)' }}
          transition={{ duration: 0.4, delay: 0.1 + index * 0.06, ease: 'easeOut' }}
        >
          {word}
        </motion.span>
      ))}
    </motion.span>
  )
}

function AsleepClause() {
  const calm = useCalm()
  const { zs, send, done } = useZs()
  const [tip, setTip] = useState(false)
  return (
    <span
      className="relative inline-block whitespace-nowrap"
      onPointerEnter={() => setTip(true)}
      onPointerLeave={() => setTip(false)}
    >
      <Unfold
        words={[', ', 'probably ', 'asleep ', 'right ', 'now ']}
        className="font-[350] text-neutral-400 dark:text-neutral-500"
      />
      <motion.button
        type="button"
        aria-label="Send a Z"
        className="relative -my-[0.25em] inline-block size-[1.3em] cursor-pointer rounded-md align-[-0.25em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        initial={calm ? false : { scale: 0.4, opacity: 0, rotate: -30 }}
        animate={{ scale: 1, opacity: 1, rotate: -6 }}
        transition={{ ...toMotion(swiftui.bouncy), delay: calm ? 0 : 0.35 }}
        onFocus={() => setTip(true)}
        onBlur={() => setTip(false)}
        onClick={() => {
          play('select')
          if (!calm) send()
        }}
      >
        <img
          src={labAsset('stickers/zzz-sticker.png')}
          alt=""
          draggable={false}
          className="block size-full select-none dark:brightness-90"
        />
        <ZLayer
          zs={zs}
          done={done}
          distance={40}
          duration={1.6}
          size={0.8}
          className="top-[15%] left-[78%]"
        />
      </motion.button>
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 isolate z-30 w-max max-w-64 -translate-x-1/2 rounded-xl px-3 py-2 text-[12px] leading-[1.45] whitespace-normal text-neutral-600 transition-[opacity,translate] duration-150 dark:text-neutral-300',
          tip ? 'opacity-100' : 'translate-y-0.5 opacity-0',
        )}
      >
        <GlassLayer className="bg-surface-1/80 backdrop-blur-md" />
        My phone’s Sleep Focus tells this page. It ends by itself after 14 hours.
      </span>
    </span>
  )
}

function AwakeClause() {
  return (
    <Unfold
      words={[
        ', ',
        <span
          key="dot"
          aria-hidden="true"
          className="live-awake-dot mr-[0.35em] ml-[0.1em] inline-block size-1.5 rounded-full bg-emerald-500 align-[0.12em]"
        />,
        'awake ',
        'in ',
        'Jakarta',
      ]}
      className="text-neutral-500 dark:text-neutral-400"
    />
  )
}

export function AsleepDemo() {
  const mounted = useMounted()
  const [preview, setPreview] = useState(false)
  const [awakeVariant, setAwakeVariant] = useState(false)
  const asleep = useAsleep(preview)
  return (
    <>
      <Lead>
        Hey, I’m Imo
        <AnimatePresence initial={false}>
          {mounted && asleep && <AsleepClause key="asleep" />}
          {mounted && !asleep && awakeVariant && <AwakeClause key="awake" />}
        </AnimatePresence>
        . I’m a software engineer based in Jakarta, but in the fast-paced, messy world of tech we’re
        in, I like to think my love for design, engineering, and product makes me worthy of being
        called a design engineer.
      </Lead>
      <ChipRow label="Lab only:">
        <Chip pressed={preview} onClick={() => setPreview(!preview)}>
          preview asleep
        </Chip>
        <Chip pressed={awakeVariant} onClick={() => setAwakeVariant(!awakeVariant)}>
          awake variant
        </Chip>
      </ChipRow>
    </>
  )
}
