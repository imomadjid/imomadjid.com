import { createFileRoute, Outlet, useMatch, useRouter } from '@tanstack/react-router'
import { lazy, Suspense, useState } from 'react'
import type { ReactNode } from 'react'

import { AmbientLight } from '#/components/ambient-light'
import { BlindWand } from '#/components/blind-wand'
import { DoohickeyCarousel } from '#/components/doohickey-carousel'
import { DoohickeyCover } from '#/components/doohickey-cover'
import { loadDoohickeyView, loadedDoohickeyView } from '#/components/doohickey-view-loader'
import { Logo } from '#/components/logo'
import { ProfileAvatar } from '#/components/profile-avatar'
import { ProjectList } from '#/components/project-list'
import type { Project } from '#/components/project-list'
import { Signature } from '#/components/signature'
import { TableOfContents } from '#/components/table-of-contents'
import type { PageSection } from '#/components/table-of-contents'
import { LinkButton } from '#/components/ui/link-button'
import { WordReveal } from '#/components/word-reveal'
import { DevDialRoot } from '#/dev/dial-root'
import { useGlassLightDials } from '#/dev/glass-light-dials'
import { defaultAmbientSettings } from '#/lib/ambient-settings'
import { doohickeys } from '#/lib/doohickeys'
import { recedeClass } from '#/lib/page-recede'
import { PostmarkStamp } from '#/lib/postmark-client'
import { projectFile, projectVideo } from '#/lib/project-media'
import { signatureTiming } from '#/lib/signature-settings'
import { useSleepFocus } from '#/lib/sleep-focus-client'
import { textLinkClass } from '#/lib/text-link'
import { cn } from '#/lib/utils'

const siteUrl = 'https://imomadjid.com/'
const title = 'Imo Madjid'
const description = 'Software engineer at DocDraft, based in Jakarta.'
// The Person's line, which portfolios.here also shows on Imo's entry there. From the intro.
const personDescription =
  'Software engineer at DocDraft, based in Jakarta, who likes to think his love for design, engineering, and product makes him worthy of being called a design engineer.'
// Imo's entry on portfolios.here, which links back here as his own site (rel="me" both ways).
const portfoliosEntry = 'https://portfolios.here/imo-madjid'
const ogImage = {
  url: `${siteUrl}og.jpg`,
  alt: 'The imo logo on a wall in dappled sunlight, through blinds and leaves',
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}#website`,
      url: siteUrl,
      name: title,
      inLanguage: 'en',
      publisher: { '@id': `${siteUrl}#person` },
    },
    {
      '@type': 'Person',
      '@id': `${siteUrl}#person`,
      name: 'Imo Madjid',
      alternateName: 'Imo',
      url: siteUrl,
      description: personDescription,
      image: `${siteUrl}images/imo-avatar.webp`,
      jobTitle: 'Software engineer',
      worksFor: { '@type': 'Organization', name: 'DocDraft', url: 'https://docdraft.ai' },
      homeLocation: { '@type': 'Place', name: 'Jakarta, Indonesia' },
      sameAs: [
        'https://github.com/imomadjid',
        'https://www.linkedin.com/in/imomadjid/',
        'https://x.com/imomadjid',
      ],
    },
  ],
}

// The homepage's layout: the page itself, under / and under each open doohickey
// (/doohickeys/<id>), so opening one leaves the page mounted beneath it.
export const Route = createFileRoute('/_home')({
  head: () => ({
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: siteUrl },
      { property: 'og:site_name', content: 'Imo Madjid' },
      { property: 'og:locale', content: 'en_US' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:image', content: ogImage.url },
      { property: 'og:image:type', content: 'image/jpeg' },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: ogImage.alt },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:image:alt', content: ogImage.alt },
      { 'script:ld+json': structuredData },
    ],
    // The Worker also answers on workers.dev; the canonical keeps search results on the domain.
    links: [
      { rel: 'canonical', href: siteUrl },
      { rel: 'me', href: portfoliosEntry },
    ],
  }),
  component: Home,
})

// Public repos and community files, newest first. Each links to its live site where there is one.
const projects = [
  {
    name: 'antijank',
    description:
      'Headless animation review for coding agents. It reports jank as text, with no screenshots.',
    year: 2026,
    href: 'https://github.com/imomadjid/antijank',
    // The README's cover, light and dark.
    preview: {
      kind: 'image',
      light: projectFile('antijank/light.svg'),
      dark: projectFile('antijank/dark.svg'),
      className: 'bg-white dark:bg-[#0d1117]',
    },
  },
  {
    name: 'Krillion Bench',
    description: 'A general knowledge benchmark for LLMs on Krillion.io.',
    year: 2026,
    href: 'https://krillion-bench.vercel.app',
    // The live results site: score chart, tooltips, all configurations, a model search. It has
    // no dark mode.
    preview: {
      kind: 'video',
      light: projectVideo('krillion-bench', 'light'),
    },
  },
  {
    name: 'Book n Quill',
    description: 'A playful notepad with a Minecraft Java Book and Quill interface.',
    year: 2026,
    href: 'https://book-n-quill.mhmmadjid.workers.dev',
    // Writes a packing list, turns the page, and signs it. The app has no dark mode.
    preview: {
      kind: 'video',
      light: projectVideo('book-n-quill', 'light'),
    },
  },
  {
    name: 'Lukis',
    description: 'A local-first painterly image editor, built with Astro and WebGPU.',
    year: 2026,
    href: 'https://lukis.imomadjid.com',
    // Drags a photo in, paints it, moves Paint and Brush, then presses Restart, which returns to
    // the first frame so the loop is seamless. Captured frame by frame at 60 fps. The photo is
    // "Manarola, Italy" by Linh Nguyen, CC0
    // (commons.wikimedia.org/wiki/File:Manarola,_Italy_(Unsplash_DNE9iZ1Kqzk).jpg).
    preview: {
      kind: 'video',
      light: projectVideo('lukis', 'light'),
      dark: projectVideo('lukis', 'dark'),
    },
  },
  {
    name: 'Influencer Tracker',
    description:
      'Scores finfluencers’ stock calls on Instagram and X against real forward prices, versus SPY.',
    year: 2026,
    href: 'https://influencer-tracker-beta.vercel.app',
    // Leaderboard, the top creator's scorecard, then one of their tickers against SPY.
    preview: {
      kind: 'video',
      light: projectVideo('influencer-tracker', 'light'),
      dark: projectVideo('influencer-tracker', 'dark'),
    },
  },
  {
    name: 'Binsight',
    description: 'An iPhone app that uses vision machine learning to help sort trash.',
    year: 2025,
    href: 'https://github.com/imomadjid/Binsight',
    // The four app screenshots from the README.
    preview: { kind: 'image', light: projectFile('binsight/screens.webp') },
  },
  {
    name: 'Name a Woman',
    description:
      'A 60-second game: name as many women as you can, and each one joins a tally everyone shares.',
    year: 2024,
    href: 'https://name-a-woman.pages.dev',
    // Five names, each card's portrait forming from dots. Played back 1.4x, since the recorder
    // rendered the dots below 60 fps.
    preview: {
      kind: 'video',
      light: projectVideo('name-a-woman', 'light'),
      dark: projectVideo('name-a-woman', 'dark'),
    },
  },
  {
    name: 'Silicon Design System',
    description:
      "A Figma design system used by more than 11,000 people, made for COMPFEST, Indonesia's largest student-held computer science event.",
    year: 2022,
    href: 'https://www.figma.com/community/file/1082210150893947691/silicon-design-system',
    // The Figma Community cover, cropped from 2:1 to 16:9.
    preview: { kind: 'image', light: projectFile('silicon-design-system/cover.webp') },
  },
] as const satisfies readonly Project[]

// The open doohickey, full screen over the page. Lazy: its route's loader loads it, which a hover
// or focus on a card preloads.
const LazyDoohickeyView = lazy(loadDoohickeyView)

// Lazy, so the first load carries neither its code nor its photos.
const GallerySection = lazy(() => import('#/components/gallery'))

// The postmark footer, a pile of visitors' postmarks at the foot of the page. Lazy, as the
// Gallery is; the visitor's stamp doesn't wait for it (PostmarkStamp).
const PostmarkFooter = lazy(() =>
  import('#/dev/postmark-footer').then(({ PostmarkFooter }) => ({
    default: PostmarkFooter,
  })),
)

// One list names the page's sections for both their headings and the table of contents.
const sections = [
  { id: 'about', label: 'About', mark: Logo },
  { id: 'projects', label: 'Random bullshit' },
  { id: 'doohickeys', label: 'Doohickeys' },
  { id: 'gallery', label: 'Gallery' },
] as const satisfies readonly PageSection[]

type SectionId = (typeof sections)[number]['id']

/** A titled region of the page. Its heading is for assistive tech; the contents show it. */
function Section({
  id,
  className,
  children,
}: {
  id: SectionId
  className?: string
  children?: ReactNode
}) {
  const headingId = `${id}-heading`
  return (
    <section id={id} aria-labelledby={headingId} className={cn('scroll-mt-16', className)}>
      <h2 id={headingId} className="sr-only">
        {sections.find((entry) => entry.id === id)?.label}
      </h2>
      {children}
    </section>
  )
}

// The dev tools tune the Sunlit glass live in DialKit; production keeps the defaults.
const useAmbientSettings = import.meta.env.DEV_TOOLS
  ? useGlassLightDials
  : () => defaultAmbientSettings

const doohickeyRoute = '/_home/doohickeys/$id'

/**
 * The doohickey open at /doohickeys/<id>, if any. Only what follows it reads it: read in `Home`,
 * every open, step and close rendered the whole page again, the Gallery and the postmark pile
 * included (about 8 ms a step, 35 at a 4x slower CPU).
 */
const useOpenId = () =>
  useMatch({ from: doohickeyRoute, shouldThrow: false, select: (match) => match.params.id }) ?? null

/** The homepage's contents, which turn into the doohickeys' while one is open. */
function Contents({ openedOnLoad }: { openedOnLoad: string | null }) {
  return (
    <TableOfContents
      sections={sections}
      openId={useOpenId()}
      doohickeySection="doohickeys"
      enter={!openedOnLoad}
    />
  )
}

/** The open doohickey's view, mounted from the first open on, so a close can play out at /. */
function OpenDoohickey({ openedOnLoad }: { openedOnLoad: string | null }) {
  const openId = useOpenId()
  const [viewed, setViewed] = useState(false)
  if (openId && !viewed) setViewed(true)
  if (!viewed) return null
  return (
    <Suspense>
      <LoadedDoohickeyView openId={openId} openedOnLoad={openedOnLoad} />
    </Suspense>
  )
}

/**
 * The view as it is once its code has loaded, else through `lazy`. Through `lazy` it suspended on
 * its first render even loaded, and React holds a boundary's reveal for 300 ms after its fallback,
 * so the first open of a visit waited a third of a second before the card moved.
 */
function LoadedDoohickeyView(props: { openId: string | null; openedOnLoad: string | null }) {
  const [View] = useState(() => loadedDoohickeyView() ?? LazyDoohickeyView)
  return <View {...props} />
}

function Home() {
  const ambientSettings = useAmbientSettings()
  // A visit straight to a doohickey's address opens it already full screen. Read once, not
  // followed (useOpenId says why).
  const router = useRouter()
  const [openedOnLoad] = useState(
    () => router.state.matches.find((match) => match.routeId === doohickeyRoute)?.params.id ?? null,
  )
  // While Imo's phone is in its Sleep Focus (src/lib/sleep-focus.ts); /dev/sleep plays it alone.
  const isSleeping = useSleepFocus()

  return (
    <main className="relative isolate flex min-h-svh justify-center overflow-x-clip px-6 pb-16">
      <AmbientLight settings={ambientSettings} />
      {/* Outside the Gallery's dialogs, so its panels aren't part of an overlay. */}
      {import.meta.env.DEV_TOOLS && <DevDialRoot />}
      <Contents openedOnLoad={openedOnLoad} />
      {/* Stamps the visitor on their first action, wherever on the page they are. */}
      <PostmarkStamp />
      {/* No z-index here: a stacking context would hold the wand under the light layer. */}
      <div data-sunlit-anchor className="relative w-full max-w-[34rem]">
        <h1 className="sr-only">Imo Madjid</h1>

        {/* The opening screen fills the viewport with mobile toolbars shown, so it never resizes
            as they collapse, and grows where its content doesn't fit, as in landscape. */}
        <Section id="about" className="flex min-h-svh flex-col justify-center py-16">
          {/* The wand hangs from above the page to the bottom of this row, where a toggle sat. */}
          <div className="relative mb-10 flex animate-enter items-center justify-between gap-6">
            <ProfileAvatar isSleeping={isSleeping} />
            <BlindWand settings={ambientSettings} />
          </div>

          <div className="space-y-8 text-base leading-[1.8] text-neutral-600 transition-colors duration-300 motion-reduce:transition-none dark:text-neutral-400">
            {/* Cut for now, kept to revisit. It ended the first sentence: “…worthy of being called
                a design engineer, though honestly, I’m still in the shadows of some inspiring giants
                in this field.” */}
            <p className="text-neutral-900 transition-colors duration-300 [--enter-index:1] motion-reduce:transition-none dark:text-neutral-100">
              <WordReveal>
                Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy
                world of tech we’re in, I like to think my love for design, engineering, and product
                makes me worthy of being called a design engineer.
              </WordReveal>
            </p>

            <p className="[--enter-index:2]">
              <WordReveal>
                I’m a software engineer at{' '}
                <LinkButton href="https://docdraft.ai" logoSrc="/images/companies/docdraft.svg">
                  DocDraft
                </LinkButton>
                , building experiences that help Americans through high-stress, anxious legal
                situations. Before that, I was a UX engineer at{' '}
                <LinkButton href="https://meeting.ai" logoSrc="/images/companies/meeting-ai.png">
                  Meeting.ai
                </LinkButton>
                , where I designed and built apps across web and mobile that use AI before, during,
                and after meetings.
              </WordReveal>
            </p>

            <p className="[--enter-index:3]">
              <WordReveal>
                I was lucky enough to get selected for the{' '}
                <LinkButton
                  href="https://developer.apple.com/academies/"
                  logoSrc="/images/companies/apple.svg"
                  invertLogo
                >
                  Apple Developer Academy
                </LinkButton>
                , where I learned to build native experiences for the Apple ecosystem alongside
                world-class developers and mentors, in an environment even Steve Jobs would love.
              </WordReveal>
            </p>

            <p className="[--enter-index:4]">
              <WordReveal>
                I want you to guess my taste in design and engineering from just playing around with
                this site. I’m the type of guy who cares less about what I’m building and more{' '}
                <em>how</em> to make it leave a lasting impression, something that inspires people
                and genuinely makes them say “wow.”
              </WordReveal>
            </p>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
            <Signature
              timing={signatureTiming}
              className="h-auto w-28 text-neutral-400 transition-colors duration-300 [--enter-index:6] motion-reduce:animate-enter motion-reduce:transition-none dark:text-neutral-600"
            />
            <nav
              aria-label="Contact and social links"
              className="flex animate-enter flex-wrap gap-x-6 gap-y-2 text-sm [--enter-index:5]"
            >
              {[
                { label: 'Email', href: 'mailto:mhmmadjid@gmail.com' },
                { label: 'GitHub', href: 'https://github.com/imomadjid' },
                { label: 'LinkedIn', href: 'https://www.linkedin.com/in/imomadjid/' },
                { label: 'X', href: 'https://x.com/imomadjid' },
              ].map(({ label, href }) => (
                <a
                  key={label}
                  href={href}
                  className={cn('inline-flex min-h-11 items-center', textLinkClass)}
                >
                  {label}
                </a>
              ))}
            </nav>
          </div>
        </Section>

        {/* Shrinks behind an open Gallery dialog or doohickey (src/lib/page-recede.ts). About stays out: it
            holds the wand, and scaling forms a stacking context that would hold the wand under
            the light layer. While a dialog is open About is far above the screen anyway. */}
        <div data-recede className={recedeClass}>
          {/* Sections sit 8rem apart, and Doohickeys 12rem from its neighbours; About's bottom
              padding supplies half of the first gap. */}
          <Section id="projects" className="mt-16">
            <ProjectList projects={projects} />
          </Section>

          <Section id="doohickeys" className="mt-48">
            <DoohickeyCarousel
              label="Doohickeys"
              description="Some interactive exercises in details and motion."
              items={doohickeys}
            />
          </Section>

          <Section id="gallery" className="mt-48">
            <Suspense>
              <GallerySection />
            </Suspense>
          </Section>

          {/* The page ends at the postmark footer's foot. */}
          <Suspense fallback={<div className="h-32" />}>
            <PostmarkFooter />
          </Suspense>
        </div>
      </div>
      {/* The postmark pile's foot blur, at the page's foot, which is the pile's, and outside the
          shrinking wrapper above (src/dev/postmark-pile.tsx says why). */}
      <div data-pile-foot className="pointer-events-none absolute inset-x-0 bottom-0" />
      {/* A visit straight to a doohickey's address paints it open from the first frame. */}
      {openedOnLoad && <DoohickeyCover id={openedOnLoad} />}
      <OpenDoohickey openedOnLoad={openedOnLoad} />
      <Outlet />
    </main>
  )
}
