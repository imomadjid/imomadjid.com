import { AcademyPill } from '#/components/about/academy/academy-pill'
import { AppleDevice } from '#/components/about/academy/apple-device'
import { FastWord } from '#/components/about/intro-marks/fast-word'
import { LogoName } from '#/components/about/intro-marks/logo-name'
import { MessyBomb } from '#/components/about/intro-marks/messy-bomb'
import { WavingHey } from '#/components/about/intro-marks/waving-hey'
import { Jakarta } from '#/components/about/jakarta/jakarta'
import { GlimmWave } from '#/components/about/play/glimm-wave'
import { MagnetPhrase } from '#/components/about/play/magnet-phrase'
import { WowWord } from '#/components/about/play/wow-word'
import { RevealParagraph, aboutLeadClass } from '#/components/about/shared/copy'
import { DesignEngineer } from '#/components/about/type/design-engineer'
import { Discipline } from '#/components/about/type/discipline'
import { FigmaHow } from '#/components/about/type/figma-how'
import { LastingImpression } from '#/components/about/type/lasting-impression'
import { InsanelyGreat, SteveJobs } from '#/components/about/type/steve'
import { PillPreviews } from '#/components/about/work/previews'
import { WorkParagraph } from '#/components/about/work/work-paragraph'
import { aboutCopy } from '#/lib/about/copy'
import { cn } from '#/lib/utils'

// The About section's four paragraphs, with every treatment set into the copy
// (src/lib/about/copy.ts) on its phrase, one package to a folder here. Each starts its own
// entrance once its word has come into focus. The company pills share one browser window
// (PillPreviews), which floats over the page from the first hover. The homepage lays them out in
// its column (`aboutBodyClass`) and loads this module outside its first load (./about-loader.ts).

export function AboutParagraphs() {
  return (
    <PillPreviews>
      {/* Its own stacking context, so Jakarta's sky lies under its word and over the page. */}
      <RevealParagraph
        className={cn(aboutLeadClass, 'isolate [--enter-index:1]')}
        text={aboutCopy.intro}
        anchors={{
          'Hey,': <WavingHey />,
          'Imo.': <LogoName />,
          Jakarta: <Jakarta />,
          'fast-paced,': <FastWord />,
          messy: <MessyBomb />,
          design: <Discipline name="design" />,
          engineering: <Discipline name="engineering" />,
          product: <Discipline name="product" />,
          'design engineer.': <DesignEngineer />,
        }}
      />

      <WorkParagraph className="[--enter-index:2]" />

      <RevealParagraph
        className="[--enter-index:3]"
        text={aboutCopy.academy}
        anchors={{
          // “the” stays on the pill's line, so its stickers never stand over the line above.
          'the Apple Developer Academy': <AcademyPill />,
          'Apple ecosystem': <AppleDevice />,
          'Steve Jobs': <SteveJobs />,
          '“insanely great.”': <InsanelyGreat />,
        }}
      />

      {/* Pressing “wow” sends a wave through the paragraph. */}
      <GlimmWave>
        <RevealParagraph
          className="[--enter-index:4]"
          text={aboutCopy.taste}
          anchors={{
            'playing around': <MagnetPhrase />,
            how: <FigmaHow />,
            'lasting impression': <LastingImpression />,
            '“wow.”': <WowWord />,
          }}
        />
      </GlimmWave>
    </PillPreviews>
  )
}
