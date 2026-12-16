import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { spring, swiftui, toMotion } from '#/lib/transition'

import { Lead, Para, aboutCopy, companyLogos } from '../kit'
import type { InlineConcept } from '../kit'
import { LogoName } from '../stickers/logo-morph'
import { LAND_AT, useAfter, useFinePointer } from '../stickers/shared'
import { HelloooSticker, PixelClarusSticker } from '../stickers/wwdc25-stickers'

import '../stickers/b.css'

/** The Academy Imo attended: Apple Developer Academy at BINUS. */
const academyHref = 'https://developeracademy.apps.binus.ac.id/'
/** The Academy paragraph after the Academy's name. */
const academyRest = aboutCopy.academy.slice(aboutCopy.academy.indexOf(', where'))

// ---------------------------------------------------------------------------------------------
// Two of Apple's WWDC25 stickers on the Academy pill's corner: the rainbow "hellllllo" and
// Clarus the dogcow in pixels.

const HELLO_REST = -7
const CLARUS_REST = 8
const HELLO_WIDTH = 5
const CLARUS_WIDTH = 2.3
const writeHello = { duration: 1.6, ease: [0.45, 0, 0.25, 1] } as const

function AcademyCorner() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const landed = useAfter(LAND_AT)
  const clarusIn = useAfter(LAND_AT + 240)
  const [fanned, setFanned] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const drawn = useMotionValue(reduced ? 1 : 0)
  const writing = useRef(false)

  // One pass of the pen at a time: a press while it writes is left alone.
  const write = useCallback(() => {
    if (writing.current) return
    writing.current = true
    drawn.set(0)
    void animate(drawn, 1, writeHello).then(() => {
      writing.current = false
    })
  }, [drawn])
  useEffect(() => {
    if (landed && !reduced) write()
  }, [landed, reduced, write])

  const fan = toMotion(swiftui.snappy)
  const slapIn = toMotion(spring(0.45, 0.25))
  const shown = (on: boolean) =>
    on || reduced
      ? { opacity: 1, scale: 1, filter: 'blur(0px)' }
      : { opacity: 0, scale: 1.25, filter: 'blur(3px)' }
  const lift = reduced || !fine ? undefined : { scale: 1.07, transition: fan }
  const press = { scale: 0.95, transition: toMotion(swiftui.interactive) }

  return (
    <Para>
      I was selected for{' '}
      {/* “the” stays with the pill: where the pill wraps onto a line of its own, as in a phone's
          column, the stickers would otherwise stand over the line above's last word. */}
      <span className="whitespace-nowrap">
        the{' '}
        <span
          className="relative mr-[0.45em] inline-block"
          onPointerEnter={() => fine && setFanned(true)}
          onPointerLeave={() => setFanned(false)}
        >
          <LinkButton href={academyHref} logoSrc={companyLogos.apple} invertLogo>
            Apple Developer Academy
          </LinkButton>
          <motion.span
            className="absolute -top-[1.12em] right-[1.55em]"
            initial={{ ...shown(false), rotate: HELLO_REST }}
            animate={{
              ...shown(landed),
              rotate: fanned ? HELLO_REST - 3 : HELLO_REST,
              x: fanned ? -3 : 0,
              y: fanned ? -1.5 : 0,
            }}
            transition={{ default: slapIn, rotate: fan, x: fan, y: fan }}
          >
            <motion.button
              type="button"
              aria-label="hello, written again"
              className="block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
              whileHover={lift}
              whileTap={press}
              onClick={() => {
                play('tap')
                if (!reduced) write()
              }}
            >
              <HelloooSticker
                width={HELLO_WIDTH}
                drawn={drawn}
                className="stickers-b-cut block h-auto"
              />
            </motion.button>
          </motion.span>
          <motion.span
            className="absolute -top-[1.2em] -right-[0.85em]"
            initial={{ ...shown(false), rotate: CLARUS_REST }}
            animate={{
              ...shown(clarusIn),
              rotate: fanned ? CLARUS_REST + 3 : CLARUS_REST,
              x: fanned ? 3 : 0,
              y: fanned ? -1.5 : 0,
            }}
            transition={{ default: slapIn, rotate: fan, x: fan, y: fan }}
          >
            <motion.button
              type="button"
              aria-label="Clarus the dogcow, turned round"
              aria-pressed={flipped}
              className="block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
              whileHover={lift}
              whileTap={press}
              onClick={() => {
                play('select')
                setFlipped((now) => !now)
              }}
            >
              {/* She turns to face the other way, as she did in the Page Setup dialog. */}
              <motion.span
                className="block"
                initial={false}
                animate={{ scaleX: flipped ? -1 : 1 }}
                transition={reduced ? { duration: 0 } : toMotion(swiftui.snappy)}
              >
                <PixelClarusSticker width={CLARUS_WIDTH} className="stickers-b-cut block h-auto" />
              </motion.span>
            </motion.button>
          </motion.span>
        </span>
      </span>
      {academyRest}
    </Para>
  )
}

// ---------------------------------------------------------------------------------------------
// The logo into the name: the mark's three shapes each morph into their letter of "Imo".

function LogoIntoName() {
  return (
    <Lead>
      Hey, I’m <LogoName />. I’m a software engineer based in Jakarta, but in the fast-paced, messy
      world of tech we’re in, my love for design, engineering, and product is why I’d call myself a
      design engineer.
    </Lead>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'stickers-academy-corner',
    name: '“hello” and Clarus on the Academy pill',
    lens: 'Stickers',
    note: 'Two of the stickers Apple made for WWDC25, the year Imo was at the Academy, redrawn by hand overhang the pill’s corner: the Macintosh “hello” run out into “hellllllo”, its grey h, e and o and six l’s in the colours of Apple’s old logo, each letter outlined in black on a black outline, die-cut in white; and Clarus the dogcow in pixels, black on white. “hellllllo” writes itself in once as it lands, the pen going letter by letter. Hover the pill to fan them apart; a sticker under the pointer lifts. Click “hellllllo” to write it again; click Clarus to turn her round. The pill links to the Academy at BINUS.',
    changed:
      'The stickers are now Apple’s WWDC25 set, 2025 being Imo’s year: the black “hello” on holographic film is the set’s “hellllllo”, its script redrawn to match Apple’s letter for letter, and Clarus is the set’s pixel dogcow.',
    credits:
      'Drawn by hand after Apple’s WWDC25 stickers (Developer app, May 2025; MacRumors’ pictures of the set) and the attendees’ “hellllllo” pin; no Apple artwork files are used. The lettering and Clarus are Apple’s designs.',
    Demo: AcademyCorner,
  },
  {
    id: 'stickers-puffy-name',
    name: 'The logo becomes the name',
    lens: 'Stickers',
    note: 'The name arrives as the logo, drawn in the text’s own colour and weight, and turns into “Imo”: the capsule shuts into the I, the rectangle opens at its foot and grows the m’s middle stem while its top sinks into two arches, and the circle settles into the o. The lines land on the letters’ own shapes and the real text takes over, so most of the time it is plain text. Every ten seconds or so, while in view, it turns back into the logo for a moment. Hover holds it as the logo; a click or Enter switches it.',
    credits:
      'Letter shapes measured from Allo at weight 400, optical size 16; the mark is the site’s logo.',
    Demo: LogoIntoName,
  },
]
