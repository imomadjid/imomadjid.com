import { Fragment, useRef } from 'react'
import type { ReactNode, Ref } from 'react'

import { AcademyStickers } from '../composed/academy'
import { WebAndMobile } from '../composed/devices'
import { FastWord } from '../composed/fast'
import { FigmaHowWord } from '../composed/how'
import { MagnetPhrase } from '../composed/magnets'
import { MessyWord } from '../composed/messy'
import { ACADEMY_SHIPS, usePills } from '../composed/pills'
import { PressedPhrase } from '../composed/press'
import { InsanelyGreat, SteveJobs } from '../composed/steve'
import { useTimeline } from '../composed/timeline'
import { useTrio } from '../composed/trio'
import { WowWord } from '../composed/wow'
import { GlimmBox } from '../ink/glimm-box'
import type { WaveHandle } from '../ink/glimm-box'
import { Lead, Para, aboutCopy } from '../kit'
import type { InlineConcept } from '../kit'
import { EarthZoom } from '../live/earth-zoom'
import { WavingHand } from '../objects/wave'
import { LogoName } from '../stickers/logo-morph'
import { useCalm } from '../work/live'
import type { CompanyKey } from '../work/shared'

// Whole drafts of the About section, all four paragraphs, with the treatments Imo loved set
// into the copy together: every one of them, and an edit of about half. Each treatment is its
// concept's own component; where a concept only exists as a whole paragraph, `../composed/`
// holds its inline cut.

/**
 * `text` with each of `anchors`' phrases, in the order they come in it, replaced by its node.
 * Each phrase is looked for after the one before it, so “design” and then “design engineer” find
 * the first and the last.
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

function Intro({ all }: Draft) {
  const trio = useTrio()
  return (
    // Its own stacking context, so Jakarta's picture lies under its text and over the page;
    // `type-disc` holds the one accent the disciplines' conclusion takes.
    <Lead className="type-disc isolate">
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
        Jakarta: <EarthZoom />,
        ...(all && { 'fast-paced': <FastWord />, messy: <MessyWord /> }),
        design: trio.word(0),
        engineering: trio.word(1),
        product: trio.word(2),
        // The conclusion is one thing: it doesn't break across two lines.
        'design engineer': <span className="whitespace-nowrap">{trio.joined}</span>,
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
            // Tabbing to the pill sends the ripple, as hovering the words does.
            'Meeting.ai': <span onFocus={timeline.ripple}>{pill('meetingAi')}</span>,
            ...(all && { 'web and mobile': <WebAndMobile /> }),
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
        'Apple Developer Academy': (
          // The stickers go on once the pill's sketch has given way to the pill. Its window
          // opens under it, where it doesn't cover them.
          <AcademyStickers land={drawing} after={calm ? 0 : ACADEMY_SHIPS}>
            {pill('apple', true)}
          </AcademyStickers>
        ),
        ...(all && { 'Steve Jobs': <SteveJobs />, '“insanely great.”': <InsanelyGreat /> }),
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
            'lasting impression': <PressedPhrase />,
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
    // The pills' one Safari window is placed in this box, over all four paragraphs.
    <div ref={frame} className="relative">
      <div className="space-y-8">
        <Intro all={all} />
        <Work ref={work} all={all} pill={pills.pill} />
        <Academy all={all} pill={pills.pill} drawing={pills.drawing} />
        <Taste all={all} />
      </div>
      {pills.window}
    </div>
  )
}

const ComposedAll = () => <About all />
const ComposedEdit = () => <About all={false} />

// What the treatments bring with them, for both drafts.
const SHARED_NEEDS =
  'A place on the site for the map imagery’s credit (CC BY 4.0). A screenshot of the Academy’s BINUS site for its window, which shows a blank page’s bones for now, and whether the homepage’s Academy pill should link there too; the DocDraft and Meeting.ai pages are captures from 16 December 2026. The two stickers are WWDC26 designs: Imo to say which stickers he got at the Academy, or that these are right to show.'
const SHARED_CREDITS =
  'Earth imagery as on live-java-zoom’s card. Newsreader and Geist Mono (OFL), via Google Fonts. Stickers drawn by hand from photos of Apple’s WWDC26 set; “hello” and Clarus are Apple’s designs. glimm by Noman (MIT).'

export const concepts: InlineConcept[] = [
  {
    id: 'composed-all',
    name: 'The whole About, every anchor',
    lens: 'Composed',
    note: 'All four paragraphs with every treatment Imo loved, each on its own words: “Hey” (objects-wave-hand), “Imo” (stickers-puffy-name), “Jakarta” (live-java-zoom), “fast-paced” (type-fast-paced), “messy” (ink-messy-tidies), the three disciplines and “design engineer” (type-recursive-trio, its default), the three pills, sketched in by the pen (work-pen-sketch-pill) and opening a Safari window on hover (work-browser-preview), “web and mobile” (objects-web-mobile-morph), “before, during, and after” (ink-timeline-bracket), the Academy pill’s stickers (stickers-academy-corner), “Steve Jobs” (type-steve-1984), “playing around” (ink-letters-shove), “how” (type-figma-how), “lasting impression” (type-letterpress, as a blind impression in Allo) and “wow” (ink-wow-pop). Each behaves as on its own card, but for the Academy pill’s window, which opens under the pill, clear of its stickers. Fifteen treatments in four paragraphs is the full set to cut from, not a recommendation: the edit is the next card.',
    changed:
      'Written afresh from the round-3 concepts, with the new Academy sentence and Steve Jobs in it.',
    needs: `${SHARED_NEEDS} The devices’ frames and cutouts are drawn about twice life size, and the MacBook Pro wallpaper came by way of iClarified, not an Apple download.`,
    credits: `${SHARED_CREDITS} Fluent UI Emoji 3D (MIT). Wallpapers © Apple, used small as screen fills. Instrument Serif, Corben and the faces of “messy” and “how” (all OFL), as on their cards.`,
    Demo: ComposedAll,
  },
  {
    id: 'composed-edit',
    name: 'The whole About, edited',
    lens: 'Composed',
    note: 'About half of them: at most one drawn thing and one turn of type to a paragraph, so the section still reads as text first. Kept: the logo that becomes the name (stickers-puffy-name), Jakarta from above (live-java-zoom), the three disciplines (type-recursive-trio), the pills sketched in by the pen with their Safari window on hover (work-pen-sketch-pill, work-browser-preview), the pen’s timeline (ink-timeline-bracket), the Academy’s stickers (stickers-academy-corner), the pressed words (type-letterpress) and “wow” (ink-wow-pop). Left out: the waving hand (objects-wave-hand), a third object on a first line that has the logo and the map already; “fast-paced” and “messy” (type-fast-paced, ink-messy-tidies), two loud words side by side, the first in an orange that takes the one accent from “design engineer”; the device (objects-web-mobile-morph), which never rests and sits a word away from the timeline, the same pen as the pills’ sketch; Steve Jobs (type-steve-1984), a second dressed-up thing in a paragraph the stickers already carry; the fridge magnets (ink-letters-shove), the loudest thing on the page; and the Figma frame (type-figma-how), which competes with the pressed words a line below it, so “how” keeps the homepage’s italic.',
    changed:
      'Written afresh from the round-3 concepts, with the new Academy sentence: eight of the fifteen anchors.',
    needs: SHARED_NEEDS,
    credits: SHARED_CREDITS,
    Demo: ComposedEdit,
  },
]
