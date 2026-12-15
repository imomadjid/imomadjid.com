import { play } from 'cuelume'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { LinkButton } from '#/components/ui/link-button'
import { wakeSound } from '#/lib/sound'

import { useThreeInks } from '../composed/three-inks'
import { TidyBlocks } from '../composed/tidy-blocks'
import { useWebMobile } from '../composed/web-mobile'
import { GlimmBox } from '../ink/glimm-box'
import type { WaveHandle } from '../ink/glimm-box'
import { Lead, Para, aboutCopy, companyLogos, labAsset, useFontFace } from '../kit'
import type { InlineConcept } from '../kit'
import { JavaGlyph } from '../live/java-zoom'
import { MapPill } from '../live/map-pill'
import { useJakartaTime } from '../live/shared'
import { SkyWindow } from '../live/sky'
import { Scales } from '../objects/scales'
import { WavingHand } from '../objects/wave'
import { Dough } from '../type/dough'
import { LAND_AT } from '../type/shared'
import { AcademySeal } from '../work/academy-seal'
import { SketchPill } from '../work/pen-sketch'
import { TimelineBracket } from './ink-b'
import { HoloWord } from './ink-c'
import { WowPeel } from './stickers-a'
import { AcademyCorner } from './stickers-b'
import { FoilWord } from './stickers-c'
import { SteveName, serif, serifItalic, serifRegular } from './type-b'

// Three drafts of the whole About section, each made of the round-2 concepts' own components:
// one treatment to an anchor word, so the section can be judged as a whole, at rest. A concept
// that is its whole paragraph (the timeline, the seal, the corner stickers, the peeled "wow")
// is used as it is; the rest are set into paragraphs written here from the About copy.

/** The copy cut at each phrase in turn: what comes before, between and after them. */
function cut(text: string, ...phrases: string[]) {
  const pieces: string[] = []
  let rest = text
  for (const phrase of phrases) {
    const at = rest.indexOf(phrase)
    pieces.push(rest.slice(0, at))
    rest = rest.slice(at + phrase.length)
  }
  pieces.push(rest)
  return (index: number) => pieces[index] ?? ''
}

/** The section's paragraphs, spaced as the homepage spaces them. */
function Section({ children }: { children: ReactNode }) {
  return <div className="space-y-8">{children}</div>
}

/** “how”, as the homepage sets it. */
const how = <em>how</em>

// ---------------------------------------------------------------------------------------------
// Quiet: one element a paragraph, each small and drawn fine.

const quietIntro = cut(aboutCopy.intro, 'Jakarta')
const quietTaste = cut(aboutCopy.taste, 'how', 'wow')
const FOILS = 3

/** The last paragraph with ink-wow-pop's foil "wow", and its glimm wave through the paragraph. */
function FoilWowParagraph() {
  const wave = useRef<WaveHandle>(null)
  const [foil, setFoil] = useState(0)
  // Only a word mounted before its pop is due pops in (the box remounts it near the screen).
  const [born] = useState(() => performance.now())
  return (
    // The box sets its own margins, so it sits in one of the section's.
    <div>
      <GlimmBox ref={wave}>
        <Para>
          {quietTaste(0)}
          {how}
          {quietTaste(1)}
          <HoloWord
            foil={foil}
            born={born}
            onPress={(element) => {
              wakeSound()
              if (wave.current?.play(element, () => setFoil((n) => (n + 1) % FOILS)))
                play('success')
            }}
          />
          {quietTaste(2)}
        </Para>
      </GlimmBox>
    </div>
  )
}

function Quiet() {
  return (
    <Section>
      <Lead>
        {quietIntro(0)}
        <MapPill />
        {quietIntro(1)}
      </Lead>
      <TimelineBracket />
      <AcademySeal />
      <FoilWowParagraph />
    </Section>
  )
}

// ---------------------------------------------------------------------------------------------
// Warm: the colour is in the type and the pen, with two small objects in the lead.

const warmIntro = cut(
  aboutCopy.intro,
  'Hey',
  'Jakarta',
  'design, engineering, and product',
  'design engineer',
)
const warmWork = cut(aboutCopy.work, 'DocDraft', 'Meeting.ai')
const warmAcademy = cut(
  aboutCopy.academy,
  'Apple Developer Academy',
  'Steve Jobs',
  '“insanely great”',
)
const PLAYING = 'playing around with this site'
const warmTaste = cut(aboutCopy.taste, PLAYING, 'how', '“wow.”')
// When each pill's pen sets off, after the paragraphs have come in, and the hand it is drawn in.
const sketchAt = { docdraft: 400, meetingAi: 1100, apple: 1800 }
const sketchSeed = { docdraft: 3, meetingAi: 11, apple: 23 }

function Warm() {
  useFontFace('Type B Serif', labAsset('fonts/instrument-serif-regular.woff2'), serifRegular)
  useFontFace('Type B Serif', labAsset('fonts/instrument-serif-italic.woff2'), serifItalic)
  const reduced = useReducedMotion()
  const inks = useThreeInks()
  const time = useJakartaTime()
  // Steve's glasses, tight setting and colours land with the paragraph; at once without motion.
  const [landed, setLanded] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setLanded(true), reduced ? 0 : LAND_AT)
    return () => window.clearTimeout(timer)
  }, [reduced])

  const pill = (company: keyof typeof sketchAt) => (
    <SketchPill company={company} at={sketchAt[company]} seed={sketchSeed[company]} />
  )
  return (
    <Section>
      <Lead className={inks.tones}>
        Hey
        <WavingHand />
        {warmIntro(1)}
        {time ? (
          <SkyWindow time={time} live />
        ) : (
          // The window's place, until the clock is read on the client.
          <span className="inline-block h-[1.36em] w-[2.5em] align-[-0.3em]" />
        )}{' '}
        Jakarta{warmIntro(2)}
        {/* Each word keeps its comma: a button is a box, and a line may break after one. */}
        <span className="whitespace-nowrap">{inks.design},</span>{' '}
        <span className="whitespace-nowrap">{inks.engineering},</span> and {inks.product}
        {warmIntro(3)}
        <span className="whitespace-nowrap">
          {inks.designEngineer}
          {warmIntro(4)}
        </span>
      </Lead>
      <Para>
        {warmWork(0)}
        {pill('docdraft')}
        {warmWork(1)}
        {pill('meetingAi')}
        {warmWork(2)}
      </Para>
      <Para>
        {warmAcademy(0)}
        {pill('apple')}
        {warmAcademy(1)}
        <SteveName landed={landed} />
        {warmAcademy(2)}
        {/* His words, in the face his name is in. */}
        <span
          className="text-neutral-900 italic dark:text-neutral-100"
          style={{ ...serif, letterSpacing: '-0.012em' }}
        >
          “insanely great”
        </span>
        {warmAcademy(3)}
      </Para>
      <Para>
        {warmTaste(0)}
        <Dough text={PLAYING} />
        {warmTaste(1)}
        {how}
        {warmTaste(2)}
        <FoilWord rim={false}>“wow.”</FoilWord>
        {warmTaste(3)}
      </Para>
    </Section>
  )
}

// ---------------------------------------------------------------------------------------------
// Lively: stickers and clay, two to a paragraph at most.

const livelyIntro = cut(aboutCopy.intro, 'Jakarta', 'messy')
const livelyWork = cut(
  aboutCopy.work,
  'DocDraft',
  'help Americans',
  'high-stress, anxious',
  'legal situations',
  'Meeting.ai',
  'web',
  'mobile',
)
const hoverWords = 'transition-colors hover:text-neutral-900 dark:hover:text-neutral-100'

function Lively() {
  const lead = useRef<HTMLDivElement>(null)
  const devices = useWebMobile()
  // Which way the words tip the scales while a pointer is on them.
  const [tipTo, setTipTo] = useState<number | null>(null)
  const tips = (tip: number) => ({
    onPointerEnter: () => setTipTo(tip),
    onPointerLeave: () => setTipTo(null),
  })
  return (
    <Section>
      {/* The blocks spill to just under this paragraph, and stay between its sides. */}
      <div ref={lead}>
        <Lead>
          {livelyIntro(0)}
          <JavaGlyph />
          {livelyIntro(1)}
          <TidyBlocks paragraph={lead} />
          {livelyIntro(2)}
        </Lead>
      </div>
      <Para>
        {livelyWork(0)}
        <LinkButton href="https://docdraft.ai" logoSrc={companyLogos.docdraft}>
          DocDraft
        </LinkButton>
        {livelyWork(1)}
        <span className={hoverWords} {...tips(0)}>
          help Americans
        </span>
        {livelyWork(2)}
        <span className={hoverWords} {...tips(10)}>
          high-stress, anxious
        </span>
        {livelyWork(3)}
        legal situations
        <Scales tipTo={tipTo} />
        {livelyWork(4)}
        <LinkButton href="https://meeting.ai" logoSrc={companyLogos.meetingAi}>
          Meeting.ai
        </LinkButton>
        {livelyWork(5)}
        {devices.web}
        {livelyWork(6)}
        {devices.mobile}
        {devices.glyph}
        {/* The glyph's own margins are the space after it. */}
        {livelyWork(7).trimStart()}
      </Para>
      <AcademyCorner />
      <WowPeel />
    </Section>
  )
}

export const concepts: InlineConcept[] = [
  {
    id: 'composed-quiet',
    name: 'The whole section, quiet',
    lens: 'Composed',
    note: 'Four small things, one a paragraph: the map pill before Jakarta (live-map-card), the pen timeline under “before, during, and after” (ink-timeline-bracket), the gold seal in the Academy pill (work-academy-seal) and the foil “wow” (ink-wow-pop). Each still does what its own card does: hover the pill or the seal, hover the phrase, press “wow”.',
    needs:
      'Where the “© OpenStreetMap contributors” credit goes, and whether the Apple logo may sit on a seal-like mark.',
    credits:
      'Map data © OpenStreetMap contributors (ODbL), by way of OpenFreeMap. glimm by Noman (MIT).',
    Demo: Quiet,
  },
  {
    id: 'composed-warm',
    name: 'The whole section, warm',
    lens: 'Composed',
    note: 'Colour in the type and the pen: a waving hand on “Hey” (objects-wave-hand), Jakarta’s sky in a window (live-sky-window), design, engineering and product each in its ink (type-three-inks), all three pills sketched in ballpoint (work-pen-sketch-pill), Steve Jobs and his phrase in Apple’s old serif (type-steve-1984), “playing around with this site” as play-dough (type-play-dough) and a holo-foil “wow.” (stickers-holo-foil). The window shows Jakarta’s sky as it is now, so it is dark at night there.',
    needs:
      'Open-Meteo’s free tier is for non-commercial use and asks for a credit (the sky window’s weather). Which Steve Jobs wording to use; this is the About copy’s.',
    credits:
      'Fluent UI Emoji 3D (MIT) for the hand. Instrument Serif (OFL), self-hosted. Sky after luyuhang’s widgets and Touch Time (style only); weather data by Open-Meteo.com (CC BY 4.0).',
    Demo: Warm,
  },
  {
    id: 'composed-lively',
    name: 'The whole section, lively',
    lens: 'Composed',
    note: 'Stickers and clay: Java as a die-cut island before Jakarta (live-java-zoom), “messy” as toy blocks (ink-tidy-game), the scales after “legal situations” (objects-scales), the device that turns from phone to laptop to tablet (objects-web-mobile-morph), the hello and cap stickers on the Academy pill (stickers-academy-corner) and the rainbow “wow.” with its sticker to peel (stickers-wow-peel). Press “messy” and the blocks spill into the gap under the paragraph.',
    needs:
      'The device glyph’s corner radii, island, notch and base are measured off product photos, so approximate.',
    credits:
      'Fluent UI Emoji 3D (MIT) for the star-struck sticker. Natural Earth 1:10m land (public domain). Caveat (OFL).',
    Demo: Lively,
  },
]
