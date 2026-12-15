import { play } from 'cuelume'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { sleepPath } from '#/lib/sleep-focus'
import type { SleepState } from '#/lib/sleep-focus'
import { swiftui, toMotion } from '#/lib/transition'
import { cn } from '#/lib/utils'

import { Lead, labAsset, useFontFace } from '../kit'
import { idleAttr, useIdle } from './idle'
import { intro } from './intro'
import { LAND_AT, PreviewAsleep, Rolling, clampedLeft, useAfter, useCalm, wib } from './shared'

import './live-b.css'

// The site's real Sleep Focus endpoint, set in the sentence as an engineer's aside: honest live
// data, coloured as API docs colour a request. A click really calls it and types the response
// into a little console under the chip. The chip's box is its final size from the first frame,
// so nothing it does moves the text.

const katagami = labAsset('fonts/katagami-mono.woff2')
const katagamiAxes = { weight: '100 700' }
const PATH = '/api/sleep'
const CONSOLE_WIDTH = 264
/** The endpoint is asked at most this often, however fast the chip is clicked. */
const ASK_EVERY = 2000

type Answer = { state: SleepState; status: number; took: number; at: number }

/** How many of `length` characters have been typed, at `every` ms each, once `start` is true. */
function useTyped(length: number, start: boolean, every: number, calm: boolean) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!start || calm) return
    // oxlint-disable-next-line react/set-state-in-effect -- the typing restarts with its text
    setCount(0)
    let index = 0
    const timer = window.setInterval(() => {
      index += 1
      setCount(index)
      if (index >= length) window.clearInterval(timer)
    }, every)
    return () => window.clearInterval(timer)
  }, [length, start, every, calm])
  return calm ? (start ? length : 0) : start ? Math.min(count, length) : 0
}

/** `text` with only its first `shown` characters visible; the rest keeps its room. */
function Typed({ text, shown, caret }: { text: string; shown: number; caret?: boolean }) {
  return (
    <>
      {text.slice(0, shown)}
      {caret && <span className="liveb-caret" />}
      <span className="invisible">{text.slice(shown)}</span>
    </>
  )
}

export function ApiChipDemo() {
  useFontFace('Katagami Mono', katagami, katagamiAxes)
  const calm = useCalm()
  const landed = useAfter(LAND_AT)
  const [preview, setPreview] = useState(false)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState(0)
  const chip = useRef<HTMLSpanElement>(null)
  const running = useIdle(chip)
  const pending = useRef<Promise<void> | null>(null)
  const asked = useRef(0)

  // One request at a time, and no more than one every two seconds: clicks in between reuse it.
  const call = () => {
    if (pending.current || performance.now() - asked.current < ASK_EVERY) return
    const began = performance.now()
    asked.current = began
    pending.current = fetch(sleepPath, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return
        // SAFETY: a 200 from /api/sleep is a SleepState (src/lib/sleep-focus.ts).
        const state = (await response.json()) as SleepState
        setAnswer({
          state,
          status: response.status,
          took: Math.round(performance.now() - began),
          at: Date.now(),
        })
      })
      .catch(() => {
        // Offline: keep what we had.
      })
      .finally(() => {
        pending.current = null
      })
  }
  useEffect(() => {
    call()
  }, [])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !chip.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const asleep = preview || answer?.state.asleep === true
  const value = asleep ? 'asleep' : 'awake'
  const known = answer !== null || preview
  const typedPath = useTyped(PATH.length, landed, 30, calm)
  const pathDone = typedPath >= PATH.length

  const lines = [
    `HTTP ${answer?.status ?? 200} · ${answer?.took ?? 0} ms · ${answer ? wib(new Date(answer.at)) : ''}`,
    `{ "asleep": ${asleep} }`,
    asleep ? '// shh, he’s sleeping' : '// he’s up',
  ]
  const total = lines.reduce((sum, line) => sum + line.length, 0)
  const typedOut = useTyped(total, open && known, 11, calm)
  let budget = typedOut
  const shownOf = (line: string) => {
    const shown = Math.max(0, Math.min(line.length, budget))
    budget -= line.length
    return shown
  }
  const [statusShown, bodyShown, commentShown] = lines.map(shownOf)

  const toggle = () => {
    play('select')
    if (!open) {
      call()
      setLeft(clampedLeft(chip.current, CONSOLE_WIDTH))
    }
    setOpen(!open)
  }

  return (
    <>
      <Lead>
        {intro.untilCity}Jakarta{' '}
        <span
          ref={chip}
          data-liveb-idle={idleAttr(running)}
          className="relative inline-block align-[0.04em] whitespace-nowrap"
        >
          <button
            type="button"
            aria-expanded={open}
            aria-label={`GET /api/sleep: ${known ? value : 'asking'}. ${open ? 'Hide' : 'Show'} the response`}
            className="liveb-api block cursor-pointer rounded-[0.5em] py-[0.16em] pr-[0.55em] pl-[0.22em] text-[0.8em] leading-[1.45] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            onClick={toggle}
            onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
          >
            <span aria-hidden="true">
              <span className="liveb-api-verb mr-[0.5em] inline-block rounded-[0.36em] px-[0.4em] font-bold">
                GET
              </span>
              <span className="liveb-api-path">
                <Typed text={PATH} shown={typedPath} caret={landed && !pathDone && !calm} />
              </span>
              <span
                className={cn(
                  'transition-opacity duration-300',
                  pathDone && known ? 'opacity-100' : 'opacity-0',
                )}
              >
                <span className="liveb-api-arrow mx-[0.55em] inline-block">→</span>
                <span
                  className={cn(
                    'liveb-api-dot relative mr-[0.45em] inline-block size-[0.5em] rounded-full align-[0.08em]',
                    asleep ? 'liveb-api-asleep' : 'liveb-api-awake',
                  )}
                />
                <span
                  className={cn(
                    'font-semibold',
                    asleep ? 'liveb-api-asleep-ink' : 'liveb-api-awake-ink',
                  )}
                >
                  <Rolling
                    value={pathDone && known ? value : ''}
                    values={['awake', 'asleep']}
                    className="justify-items-center"
                  />
                </span>
              </span>
            </span>
          </button>
          <AnimatePresence>
            {open && (
              <motion.output
                className="liveb-console absolute top-[calc(100%+7px)] z-30 block rounded-xl px-3 py-2.5 text-left text-[11.5px] leading-[1.6] whitespace-pre"
                style={{ left, width: CONSOLE_WIDTH, originX: 0.2, originY: 0 }}
                initial={calm ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={calm ? { duration: 0.15 } : toMotion(swiftui.snappy)}
              >
                <span className="liveb-console-status block">
                  <Typed text={lines[0] ?? ''} shown={statusShown ?? 0} />
                </span>
                <span className="block">
                  <Typed text={lines[1] ?? ''} shown={bodyShown ?? 0} />
                </span>
                <span className="liveb-console-note block">
                  <Typed text={lines[2] ?? ''} shown={commentShown ?? 0} />
                </span>
              </motion.output>
            )}
          </AnimatePresence>
        </span>
        {intro.afterCity}
      </Lead>
      <PreviewAsleep value={preview} onChange={setPreview} />
    </>
  )
}
