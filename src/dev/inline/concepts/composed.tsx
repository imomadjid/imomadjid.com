import { Fragment, useRef } from 'react'
import type { ReactNode, Ref } from 'react'

import { cn } from '#/lib/utils'

import { AcademyStickers } from '../composed/academy'
import { PokeAvatar } from '../composed/avatar'
import { AppleDevice } from '../composed/devices'
import { FastWord } from '../composed/fast'
import { GlowPhrase } from '../composed/glow'
import { FigmaHowWord } from '../composed/how'
import { MagnetPhrase } from '../composed/magnets'
import { MessyBomb } from '../composed/messy'
import { ACADEMY_SHIPS, usePills } from '../composed/pills'
import { InsanelyGreat, SteveJobs } from '../composed/steve'
import { useTimeline } from '../composed/timeline'
import { useTrio } from '../composed/trio'
import { WowWord } from '../composed/wow'
import { GlimmBox } from '../ink/glimm-box'
import type { WaveHandle } from '../ink/glimm-box'
import { Lead, Para, aboutCopy } from '../kit'
import type { InlineConcept } from '../kit'
import { WeatherWord, shownFor } from '../live/weather'
import { useJakartaWeather } from '../live/weather-data'
import { DraftingPage } from '../objects/docdraft'
import { JakartaGlobe } from '../objects/globe'
import { WavingHand } from '../objects/wave'
import { LogoName } from '../stickers/logo-morph'
import { useCalm } from '../work/live'
import type { CompanyKey } from '../work/shared'

// Whole drafts of the About section, all four paragraphs, with the treatments Imo loved set
// into the copy together: every one of them, and an edit of about half. Each treatment is its
// concept's own component; where a concept only exists as a whole paragraph, `../composed/`
// holds the word alone, built from the concept's own parts.

/**
 * `text` with each of `anchors`' phrases, in the order they come in it, replaced by its node.
 * Each phrase is looked for after the one before it, so “design” and then “design engineer.”
 * find the first and the last.
 */
function set(text: string, anchors: Record<string, ReactNode>) {
  const parts: ReactNode[] = []
  let rest = text
  for (const [phrase, node] of Object.entries(anchors)) {
    const at = rest.indexOf(phrase)
    if (at === -1) continue
    parts.push(rest.slice(0, at), <Fragment key={phrase}>{node}</Fragment>)
    rest = rest.slice(at + phrase.length)
  }
  parts.push(rest)
  return parts
}

type Pill = (company: CompanyKey, below?: boolean) => ReactNode
/** Which draft: every anchor, or the edit. */
type Draft = { all: boolean }

/** “Jakarta”, led by the globe, and in the full draft in its own weather. One unbreakable unit. */
function Jakarta({ all }: Draft) {
  const weather = useJakartaWeather()
  return (
    <span className="whitespace-nowrap">
      <JakartaGlobe />
      {all ? <WeatherWord shown={shownFor(weather)} /> : 'Jakarta'}
    </span>
  )
}

function Intro({ all }: Draft) {
  const trio = useTrio()
  return (
    // Its own stacking context, so Jakarta's sky lies under its word and over the page; the
    // trio's tones hold the marks' rose, which the hearts share.
    <Lead className={cn('isolate', trio.tones)}>
      {set(aboutCopy.intro, {
        ...(all && {
          Hey: (
            <>
              Hey
              <WavingHand />
            </>
          ),
        }),
        Imo: <LogoName />,
        Jakarta: <Jakarta all={all} />,
        ...(all && { 'fast-paced': <FastWord />, messy: <MessyBomb /> }),
        design: trio.word(0),
        engineering: trio.word(1),
        product: trio.word(2),
        'design engineer.': trio.joined,
      })}
    </Lead>
  )
}

function Work({ all, pill, ref }: Draft & { pill: Pill; ref: Ref<HTMLDivElement> }) {
  const root = useRef<HTMLDivElement>(null)
  const timeline = useTimeline(root)
  return (
    <div ref={ref}>
      {/* The pen's line is laid over the paragraph, in this box. */}
      <div ref={root} className="relative">
        <Para>
          {set(aboutCopy.work, {
            DocDraft: pill('docdraft'),
            // The page stays on the line with the word and its full stop.
            ...(all && {
              'situations.': (
                <span className="whitespace-nowrap">
                  situations
                  <DraftingPage />.
                </span>
              ),
            }),
            // Tabbing to the pill sends the ripple, as hovering the words does.
            'Meeting.ai': <span onFocus={timeline.ripple}>{pill('meetingAi')}</span>,
            'before, during, and after': timeline.phrase,
          })}
        </Para>
        {timeline.line}
      </div>
    </div>
  )
}

function Academy({ all, pill, drawing }: Draft & { pill: Pill; drawing: boolean }) {
  const calm = useCalm()
  return (
    <Para>
      {set(aboutCopy.academy, {
        // “the” stays with the pill: where the pill wraps onto a line of its own, as in a
        // phone's column, the stickers would otherwise stand over the line above's last words.
        'the Apple Developer Academy': (
          <span className="whitespace-nowrap">
            the{' '}
            {/* The stickers go on once the pill's sketch has given way to the pill. Its window
                opens under it, where it doesn't cover them. */}
            <AcademyStickers land={drawing} after={calm ? 0 : ACADEMY_SHIPS}>
              {pill('apple', true)}
            </AcademyStickers>
          </span>
        ),
        ...(all && { 'Apple ecosystem': <AppleDevice /> }),
        'Steve Jobs': <SteveJobs />,
        '“insanely great.”': <InsanelyGreat />,
      })}
    </Para>
  )
}

function Taste({ all }: Draft) {
  const wave = useRef<WaveHandle>(null)
  return (
    // The box has margins of its own, so it sits in a plain one that takes the section's rhythm.
    <div>
      <GlimmBox ref={wave}>
        <Para>
          {set(aboutCopy.taste, {
            ...(all && { 'playing around': <MagnetPhrase /> }),
            // Left plain, it keeps the emphasis the homepage gives it.
            how: all ? <FigmaHowWord /> : <em>how</em>,
            'lasting impression': <GlowPhrase />,
            wow: <WowWord wave={wave} />,
          })}
        </Para>
      </GlimmBox>
    </div>
  )
}

function About({ all }: Draft) {
  const frame = useRef<HTMLDivElement>(null)
  const work = useRef<HTMLDivElement>(null)
  const pills = usePills(frame, work)
  return (
    <>
      {/* Nothing at rest: the poke is an easter egg on the homepage's own avatar. */}
      <PokeAvatar />
      {/* The pills' one browser window is placed in this box, over all four paragraphs. */}
      <div ref={frame} className="relative">
        <div className="space-y-8">
          <Intro all={all} />
          <Work ref={work} all={all} pill={pills.pill} />
          <Academy all={all} pill={pills.pill} drawing={pills.drawing} />
          <Taste all={all} />
        </div>
        {pills.window}
      </div>
    </>
  )
}

const ComposedAll = () => <About all />
const ComposedEdit = () => <About all={false} />

// What the treatments in both drafts bring with them.
const SHARED_NEEDS =
  'A place on the site for the OpenStreetMap credit (the ODbL asks for one wherever the globe’s Java and Jakarta maps show). Whether the homepage’s Academy pill should link to the BINUS site, as here; the three browser pages are captures from 16 December 2026. The hands in the poke easter egg are of unknown licence and need replacing before it ships, and the avatar file is 144 px, soft as it grows.'
const SHARED_CREDITS =
  'Globe: Natural Earth (public domain); © OpenStreetMap contributors, ODbL, via OpenFreeMap and OpenMapTiles; land cover estimated from NASA Blue Marble and Sentinel-2 cloudless (EOX, CC BY 4.0); colours after Apple Maps. Newsreader, Geist Mono, Geist Serif and Instrument Serif (OFL). Stickers drawn by hand after Apple’s WWDC25 set; “hellllllo” and Clarus are Apple’s designs. glimm by Noman (MIT). Scritto.'

export const concepts: InlineConcept[] = [
  {
    id: 'composed-all',
    name: 'The whole About, every anchor',
    lens: 'Composed',
    note: 'All four paragraphs with every treatment Imo loved in round 4, each on its own words, under the avatar row with its poke easter egg (live-inline-avatar). The intro: “Hey” waves (objects-wave-hand), “Imo” is the logo becoming the name (stickers-puffy-name), the vector globe leads “Jakarta” (objects-globe) and the word stands in Jakarta’s weather (live-rain), “fast-paced” runs (type-fast-paced), “messy” is sticker-bombed (stickers-messy-bomb), the three disciplines are set in serif, mono and bold, each led by its rose mark, and the sentence ends on “design engineer.” with hearts in its dots (type-recursive-trio, after type-geist-hearts). Work: the pills are sketched in by the pen (work-pen-sketch-pill) and open their browser window on hover (work-browser-preview), a page drafts itself after “legal situations” (objects-scales), and the pen’s timeline runs under “before, during, and after” (ink-timeline-bracket). Academy: “hellllllo” and Clarus on the pill (stickers-academy-corner), the device between “Apple” and “ecosystem” (objects-web-mobile-morph), and Steve Jobs in Apple’s old serif (type-steve-1984). Taste: the fridge magnets (ink-letters-shove), Figma’s selection on “how” (type-figma-how), the glow-in-the-dark “lasting impression” (type-glow-impression) and “wow” in holo foil (ink-wow-pop; type-honk-wow’s balloon is the other “wow” to try there). Left out: the flight from Jakarta (live-flight-arc), which adds a clause to the copy (“10,000 km from you in Berlin”) right after a word that already has the globe and the weather, three treatments on one place, and which shows a preview city until the site knows the visitor’s. Two placements are the composer’s: “the” stays on the line with the Academy pill, so where the pill wraps, in a phone’s column, “hellllllo” doesn’t stand over the line above; and the Academy’s browser window opens under its pill, clear of the stickers. It is the full set to cut from, not a recommendation: the edit is the next card.',
    changed:
      'Rebuilt from the round-4 concepts: the globe now leads “Jakarta” with the weather on the word, “messy” is the sticker-bomb, the trio ends on the hearts, the page drafts itself after “legal situations”, the device moved to “Apple ecosystem”, the stickers are WWDC25’s, “how” has its I button, the impression glows in the dark, and the avatar row carries the poke.',
    needs: `${SHARED_NEEDS} Open-Meteo’s free tier is for non-commercial use and asks for a credit. The DocDraft page’s painted takes aren’t used here. The device’s placement reads Imo’s “between apple and environment” as “Apple ecosystem”.`,
    credits: `${SHARED_CREDITS} Weather by Open-Meteo.com (CC BY 4.0), art after Fluent UI Emoji 3D. Fluent UI Emoji 3D hand and stickers (MIT). Device wallpapers © Apple, used small as screen fills. Corben and the faces of “how” (all OFL), as on their cards.`,
    Demo: ComposedAll,
  },
  {
    id: 'composed-edit',
    name: 'The whole About, edited',
    lens: 'Composed',
    note: 'Eleven of the twenty, no more than three to a paragraph, so the section still reads as text first. Kept: the poke (live-inline-avatar), which shows nothing until it is found; the logo that becomes the name (stickers-puffy-name); the globe leading “Jakarta” (objects-globe); the disciplines and the hearts (type-recursive-trio); the pills sketched in with their browser window (work-pen-sketch-pill, work-browser-preview); the pen’s timeline (ink-timeline-bracket); the WWDC25 stickers (stickers-academy-corner) with Steve Jobs (type-steve-1984), whose six colours answer the rainbow l’s; the glowing impression (type-glow-impression) and “wow” (ink-wow-pop). Left out: the wave (objects-wave-hand), a third object on a first line with the logo and the globe; Jakarta’s weather (live-rain), the busiest thing on the page, on a word the globe already marks; “fast-paced” and “messy” (type-fast-paced, stickers-messy-bomb), two loud words side by side, one orange and one covered in stickers, in the sentence the rose marks and hearts close; the drafting page (objects-scales), a second object in a paragraph with two pills and the pen’s line; the device (objects-web-mobile-morph), which never rests, in the paragraph the stickers and Steve already dress; the fridge magnets (ink-letters-shove), the loudest thing on the page; and the Figma frame (type-figma-how), whose blue would sit between the magnets’ colours and the green ink, so “how” keeps the homepage’s italic.',
    changed:
      'Rebuilt from the round-4 concepts: the globe in place of the zooming Jakarta view, the trio with its marks and hearts, the WWDC25 stickers, Steve Jobs brought in beside them, the glow-in-the-dark impression in place of the pressed one, and the poke on the avatar.',
    needs: SHARED_NEEDS,
    credits: SHARED_CREDITS,
    Demo: ComposedEdit,
  },
]
