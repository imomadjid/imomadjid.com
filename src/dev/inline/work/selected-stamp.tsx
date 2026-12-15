import { play } from 'cuelume'
import { useState } from 'react'
import type { KeyboardEvent } from 'react'

import { cn } from '#/lib/utils'

import { Para } from '../kit'
import { LAND_AT, Pill, useCalm } from './shared'

// A red rubber stamp, “SELECTED”, pressed over “get selected” as the paragraph lands. Hover it
// to lift and press it again; click to stamp it afresh at a new angle.

// How the stamp last came down: landing with the paragraph, stamped by a click, or touched by
// the pointer passing over.
type Press = { take: number; angle: number; kind: 'land' | 'stamp' | 'touch' }

export function SelectedStamp() {
  const calm = useCalm()
  const [press, setPress] = useState<Press>({ take: 0, angle: -7, kind: 'land' })

  const restamp = () => {
    setPress((last) => ({ take: last.take + 1, angle: -9 + Math.random() * 5, kind: 'stamp' }))
    play('select')
  }
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    restamp()
  }

  return (
    <Para>
      I was lucky enough to{' '}
      <span
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a <button> can't wrap across lines as the phrase must
        role="button"
        tabIndex={0}
        aria-label="get selected (stamp it again)"
        onClick={restamp}
        onKeyDown={key}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse' && !calm)
            setPress((last) => ({ ...last, take: last.take + 1, kind: 'touch' }))
        }}
        className="relative cursor-pointer rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        get selected
        <span
          key={press.take}
          aria-hidden="true"
          className={cn(
            'work-stamp pointer-events-none absolute top-[-0.9em] left-[2.7em]',
            !calm && press.kind === 'land' && 'work-stamp-land',
            !calm && press.kind === 'stamp' && 'work-stamp-again',
            !calm && press.kind === 'touch' && 'work-stamp-touch',
          )}
          style={{
            rotate: `${press.angle}deg`,
            animationDelay: press.kind === 'land' ? `${LAND_AT}ms` : '0ms',
          }}
        >
          <span className="work-stamp-face">SELECTED</span>
          {/* The impression's ghost, a pixel off, fading as the ink settles. */}
          {!calm && press.kind !== 'touch' && (
            <span
              className="work-stamp-face work-stamp-ghost absolute inset-0"
              style={{ animationDelay: press.kind === 'land' ? `${LAND_AT}ms` : '0ms' }}
            >
              SELECTED
            </span>
          )}
        </span>
      </span>{' '}
      for the <Pill company="apple" />, where I learned to build native experiences for the Apple
      ecosystem alongside world-class developers and mentors, in an environment even Steve Jobs
      would love.
    </Para>
  )
}
