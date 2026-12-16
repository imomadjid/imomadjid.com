import { play } from 'cuelume'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { spring, swiftui, toMotion } from '#/lib/transition'

import { Lead, Para, aboutCopy, companyLogos } from '../kit'
import type { InlineConcept } from '../kit'
import { ClarusSticker, HelloSticker } from '../stickers/apple-stickers'
import { HoloSticker, vinyls } from '../stickers/holo-cut'
import type { Vinyl } from '../stickers/holo-cut'
import { LogoName } from '../stickers/logo-morph'
import { useOnScreen } from '../stickers/on-screen'
import { ChoiceChips, LAND_AT, useAfter, useFinePointer } from '../stickers/shared'

/** The Academy Imo attended: Apple Developer Academy at BINUS. */
const academyHref = 'https://developeracademy.apps.binus.ac.id/'
/** The Academy paragraph after the Academy's name. */
const academyRest = aboutCopy.academy.slice(aboutCopy.academy.indexOf(', where'))

// ---------------------------------------------------------------------------------------------
// Laptop-lid company stickers: each company's mark and name as one die-cut sticker.

function CompanyVinyl() {
  const [vinyl, setVinyl] = useState<Vinyl>('holographic, white edge')
  return (
    <div>
      <div className="space-y-8">
        <Para>
          I’m a software engineer at{' '}
          <HoloSticker
            href="https://docdraft.ai"
            logo={companyLogos.docdraft}
            vinyl={vinyl}
            tilt={-2}
            index={0}
          >
            DocDraft
          </HoloSticker>
          , building experiences that help Americans through high-stress, anxious legal situations.
          Before that, I was a UX engineer at{' '}
          <HoloSticker
            href="https://meeting.ai"
            logo={companyLogos.meetingAi}
            vinyl={vinyl}
            tilt={1.5}
            index={1}
          >
            Meeting.ai
          </HoloSticker>
          , where I designed and built apps across web and mobile that use AI before, during, and
          after meetings.
        </Para>
        <Para>
          I was selected for the{' '}
          <HoloSticker
            href={academyHref}
            logo={companyLogos.apple}
            logoSize={1.2}
            vinyl={vinyl}
            tilt={-1.5}
            index={2}
          >
            Apple Developer Academy
          </HoloSticker>
          {academyRest}
        </Para>
      </div>
      <ChoiceChips label="Vinyl" options={vinyls} value={vinyl} onChange={setVinyl} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------
// Two of Apple's WWDC26 stickers on the Academy pill's corner: "hello" on holographic film, and
// Clarus the dogcow on white vinyl.

const HELLO_REST = -7
const CLARUS_REST = 8
const HELLO_WIDTH = 3.2
const CLARUS_WIDTH = 1.95
const writeHello = { duration: 1.25, ease: [0.45, 0, 0.25, 1] } as const

function AcademyCorner() {
  const reduced = useReducedMotion() ?? false
  const fine = useFinePointer()
  const root = useRef<HTMLSpanElement>(null)
  const onScreen = useOnScreen(root)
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
      I was selected for the{' '}
      <span
        ref={root}
        className="relative mr-[0.45em] inline-block"
        onPointerEnter={() => fine && setFanned(true)}
        onPointerLeave={() => setFanned(false)}
      >
        <LinkButton href={academyHref} logoSrc={companyLogos.apple} invertLogo>
          Apple Developer Academy
        </LinkButton>
        <motion.span
          className="absolute -top-[0.98em] right-[1.42em]"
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
            className="stickers-b-film-host block cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring"
            whileHover={lift}
            whileTap={press}
            onClick={() => {
              play('tap')
              if (!reduced) write()
            }}
          >
            <HelloSticker
              width={HELLO_WIDTH}
              drawn={drawn}
              still={reduced}
              resting={!onScreen}
              className="stickers-b-cut block h-auto"
            />
          </motion.button>
        </motion.span>
        <motion.span
          className="absolute -top-[1.12em] -right-[0.82em]"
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
              <ClarusSticker width={CLARUS_WIDTH} className="stickers-b-cut block h-auto" />
            </motion.span>
          </motion.button>
        </motion.span>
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
    id: 'stickers-company-vinyl',
    name: 'Die-cut company stickers on holographic film',
    lens: 'Stickers',
    note: 'Each company is one die-cut sticker: the cut follows the outline of the logo and the name together. The default is holographic film as it looks lying still, silver with broad pale bands and a fine grain, inside a white edge, with the name printed in black and a small soft shadow. The film sways slowly, so the bands slide; under the pointer the light turns vivid where it falls, and a hover straightens the sticker and lifts it. The chips swap the vinyl: film right to the edge, as most holographic stickers are cut, or plain white.',
    changed:
      'The full-strength rainbow is gone: the film is silver with pale bands, two or three hues across a sticker, and turns vivid only where the pointer’s light falls. The white die-cut edge is now wide enough to see, and chips offer film to the edge or plain white vinyl.',
    credits:
      'Film and die-cut drawn in SVG after product photos of holographic and white die-cut stickers; the marks are the companies’ own.',
    Demo: CompanyVinyl,
  },
  {
    id: 'stickers-academy-corner',
    name: '“hello” and Clarus on the Academy pill',
    lens: 'Stickers',
    note: 'Two of the stickers Apple made for WWDC26, redrawn by hand, overhang the pill’s corner: the Macintosh “hello” script in black on pale holographic film cut close to the letters, and Clarus the dogcow on white vinyl. “hello” writes itself in once as it lands. Hover the pill to fan them apart; a sticker under the pointer lifts, and the film turns vivid where the light falls. Click “hello” to write it again; click Clarus to turn her round. The pill links to the Academy at BINUS.',
    changed:
      'The invented six-colour cap and the colours running along the script are gone. Both stickers are now drawn by hand from Apple’s own WWDC26 set: “hello” in plain black on pale holographic film, and Clarus the dogcow in black and white.',
    needs:
      'These are WWDC26 designs: no Academy or Apple Park sticker design could be found. Imo to say which stickers he got at the Academy, or confirm these two are right to show.',
    credits:
      'Drawn by hand from photos of Apple’s WWDC26 sticker set (Apple Developer app, May 2026); no Apple artwork files are used. “hello” and Clarus are Apple’s designs.',
    Demo: AcademyCorner,
  },
  {
    id: 'stickers-puffy-name',
    name: 'The logo becomes the name',
    lens: 'Stickers',
    note: 'The name arrives as the logo, drawn in the text’s own colour and weight, and turns into “Imo”: the capsule shuts into the I, the rectangle opens at its foot and grows the m’s middle stem while its top sinks into two arches, and the circle settles into the o. The lines land on the letters’ own shapes and the real text takes over, so most of the time it is plain text. Every ten seconds or so, while in view, it turns back into the logo for a moment. Hover holds it as the logo; a click or Enter switches it.',
    changed:
      'One colour now, the text’s own, in place of the three. The morph is rebuilt: each shape is a single line that reshapes into the middle of its letter, so the rectangle no longer passes through a tooth shape on its way to the m, and the name rests as plain “Imo”, showing the logo on arrival, now and then, and on hover.',
    credits:
      'Letter shapes measured from Allo at weight 400, optical size 16; the mark is the site’s logo.',
    Demo: LogoIntoName,
  },
]
