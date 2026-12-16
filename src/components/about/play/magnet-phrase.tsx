import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

import { useInFocus } from '#/components/about/shared/in-focus'
import { useCalm } from '#/components/about/shared/media'
import { useOnScreen } from '#/components/about/shared/on-screen'
import { fontReady } from '#/lib/about/fonts'
import { magnetAdvance, magnetPhrase, magnetTones } from '#/lib/about/play-magnets'

import type { MagnetDrive, driveMagnets } from './magnet-drive'
import { MagnetFilters } from './magnet-filters'

// “playing around” in fridge magnets. This is their rest state, all the page's first load
// carries: each letter in its room, the width its own face gives it, so nothing moves when the
// face or the magnets arrive. What moves them (./magnet-drive.ts) loads as the phrase nears the
// screen; they are stuck on once the phrase has come into focus, their face is here and that has
// loaded, and with reduced motion they are simply there.

/** The magnets' size beside the text, in em, as their rooms set it. */
const MAGNET_SIZE = 1.12

let loading: Promise<{ driveMagnets: typeof driveMagnets }> | undefined
const load = () => {
  if (loading) return loading
  loading = import('./magnet-drive')
  // Offline, the next time the phrase comes near tries again.
  loading.catch(() => {
    loading = undefined
  })
  return loading
}

const toneStyle = (index: number) => {
  const tone = magnetTones[index] ?? 'red'
  // SAFETY: a custom property name, which an inline style takes as it is.
  return { '--play-tone': `var(--play-${tone})` } as CSSProperties
}

/** “playing around”, for the anchor `'playing around'`. */
export function MagnetPhrase() {
  const phrase = useRef<HTMLButtonElement>(null)
  const calm = useCalm()
  const inFocus = useInFocus(phrase)
  const near = useOnScreen(phrase, '200px')
  const [faceIn, setFaceIn] = useState(false)
  const [driver, setDriver] = useState<typeof driveMagnets>()
  const drive = useRef<MagnetDrive>(null)

  // They go on in their own face. One that is slow to come doesn't keep them off the door: they
  // go on in the page's, each in the room its own face will take.
  useEffect(() => {
    const element = phrase.current
    if (!element) return
    const size = Number.parseFloat(getComputedStyle(element).fontSize) * MAGNET_SIZE || 18
    let live = true
    void fontReady(`700 ${size.toFixed(2)}px "About Magnets"`).then(() => {
      if (live) setFaceIn(true)
    })
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    if (!near) return
    let live = true
    void load().then(
      (module) => {
        if (live) setDriver(() => module.driveMagnets)
      },
      // Offline, they stay off the door: the phrase still reads, in the room they would take.
      () => {},
    )
    return () => {
      live = false
    }
  }, [near])

  useEffect(() => {
    const element = phrase.current
    if (!driver || !element) return
    const made = driver(element)
    drive.current = made
    return () => {
      made.stop()
      drive.current = null
    }
  }, [driver])
  useEffect(() => drive.current?.setCalm(calm), [driver, calm])
  useEffect(() => {
    if (inFocus && faceIn) drive.current?.stickOn()
  }, [driver, inFocus, faceIn])

  return (
    <span>
      <MagnetFilters />
      <button
        ref={phrase}
        type="button"
        aria-label={magnetPhrase}
        className="inline cursor-grab rounded-sm select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring active:cursor-grabbing"
      >
        {/* Each word holds together, so the line only breaks between words. */}
        {magnetPhrase.split(' ').map((part, word, words) => {
          const offset = words.slice(0, word).join(' ').length + (word > 0 ? 1 : 0)
          return (
            <span key={part} className="whitespace-nowrap">
              {word > 0 && ' '}
              {part.split('').map((char, at) => {
                const index = offset + at
                return (
                  // The magnet's room: its advance in its own face, whether or not the face has
                  // arrived, and a line of its own height, so the text's line stays as it is.
                  // Only the magnet takes the pointer, wherever it has got to, not its room.
                  <span
                    key={index}
                    data-letter={index}
                    aria-hidden="true"
                    className="pointer-events-none mx-[0.035em] inline-block touch-none text-center font-[About_Magnets,Allo,sans-serif] text-[1.12em] leading-none font-bold"
                    style={{ width: `${magnetAdvance(char)}em` }}
                  >
                    <span className="pointer-events-auto relative -mx-[1em] inline-block opacity-0">
                      <span className="absolute inset-0 text-black opacity-0 blur-[1.6px]">
                        {char}
                      </span>
                      <span className="play-magnet relative inline-block" style={toneStyle(index)}>
                        {char}
                      </span>
                    </span>
                  </span>
                )
              })}
            </span>
          )
        })}
      </button>
    </span>
  )
}
