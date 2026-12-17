import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { textLinkClass } from '#/lib/text-link'
import { cn } from '#/lib/utils'

// Who made what the homepage borrows: its fonts, maps, imagery, data, libraries and drawings,
// with their licences. Each file's own licence or NOTICE sits next to it in the repository
// (public/fonts/<family>/LICENSE, src/assets/about/<package>/NOTICE.txt). Nothing on the
// homepage links here; llms.txt and the sitemap do.

const siteUrl = 'https://imomadjid.com/'
const title = 'Credits · Imo Madjid'
const description = 'The fonts, maps, imagery, data and libraries imomadjid.com uses.'

export const Route = createFileRoute('/credits')({
  head: () => ({
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
    ],
    links: [{ rel: 'canonical', href: `${siteUrl}credits` }],
  }),
  component: Credits,
})

const ofl = { label: 'SIL Open Font License 1.1', href: 'https://openfontlicense.org' }
const mit = { label: 'MIT', href: 'https://opensource.org/license/mit' }
const ccBy = { label: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' }

type Credit = {
  name: string
  href?: string
  /** Who made it. */
  by?: string
  licence?: { label: string; href?: string }
  /** What on the site it is used for, and anything its licence asks to be said. */
  note?: string
}

type Group = { heading: string; credits: Credit[] }

const groups: Group[] = [
  {
    heading: 'Fonts',
    credits: [
      {
        name: 'Allo',
        by: 'Josh Puckett, from Inter by The Inter Project Authors',
        licence: ofl,
        note: 'The site’s text.',
      },
      {
        name: 'Caveat',
        by: 'The Caveat Project Authors',
        licence: ofl,
        note: 'The handwritten notes.',
      },
      {
        name: 'Newsreader',
        by: 'Production Type',
        licence: ofl,
        note: 'The italic of “design”.',
      },
      {
        name: 'Geist Mono',
        by: 'Vercel, The Geist Project Authors',
        licence: ofl,
        note: '“engineering”.',
      },
      {
        name: 'Geist Serif',
        by: 'Vercel with basement.studio',
        licence: ofl,
        note: '“design engineer.”, its hearts drawn by the ELSH axis.',
      },
      {
        name: 'Instrument Serif',
        by: 'Rodrigo Fuenzalida and Jordan Egstad, The Instrument Serif Project Authors',
        licence: ofl,
        note: '“Steve Jobs”, “insanely great.” and a face in the picker on “how”.',
      },
      {
        name: 'Averia Serif Libre',
        by: 'Dan Sayers',
        licence: ofl,
        note: 'The picker on “how”. A modified (subset) version, renamed as the licence asks.',
      },
      {
        name: 'Fraunces',
        by: 'Undercase Type, The Fraunces Project Authors',
        licence: ofl,
        note: 'The picker on “how”.',
      },
      {
        name: 'Avara',
        by: 'Raphaël Bastide, Wei Huang, Lucas Le Bihan, Jérémy Landes and Walid Bouchouchi, Velvetyne',
        licence: ofl,
        note: 'The picker on “how”.',
      },
      {
        name: 'Corben',
        by: 'Vernon Adams',
        licence: ofl,
        note: 'The fridge magnets on “playing around” and the picker on “how”. Modified (subset) versions, renamed.',
      },
      {
        name: 'Katagami Serif',
        by: 'Kevin Liu, The Katagami Project Authors, from Inter',
        licence: ofl,
        note: 'The picker on “how”.',
      },
      {
        name: 'kaeru kaeru',
        by: 'Isabel Motz, NoFoundry, Velvetyne',
        licence: ofl,
        note: 'The picker on “how”.',
      },
      {
        name: 'Departure Mono',
        by: 'Helena Zhang',
        licence: ofl,
        note: 'The lettering on the selection’s tab on “how”.',
      },
    ],
  },
  {
    heading: 'Maps and imagery',
    credits: [
      {
        name: '© OpenStreetMap contributors',
        href: 'https://www.openstreetmap.org/copyright',
        licence: { label: 'ODbL 1.0', href: 'https://opendatacommons.org/licenses/odbl/' },
        note: 'Water, parks, woods and roads in the maps of western Java and Jakarta, read from OpenFreeMap’s vector tiles (openfreemap.org) in the OpenMapTiles schema (openmaptiles.org); and the outlines of visitors’ regions on the postmarks, through Nominatim.',
      },
      {
        name: 'Natural Earth',
        href: 'https://www.naturalearthdata.com',
        licence: { label: 'Public domain' },
        note: 'Land, lakes, borders and ice in the globe and the maps of the world and Indonesia.',
      },
      {
        name: 'NASA Blue Marble Next Generation',
        by: 'NASA Earth Observatory',
        licence: { label: 'Public domain' },
        note: 'Land cover in the globe and maps, estimated from it.',
      },
      {
        name: 'Sentinel-2 cloudless 2016',
        href: 'https://s2maps.eu',
        by: 'EOX IT Services GmbH',
        licence: ccBy,
        note: 'Land cover in the maps, estimated from it. Contains modified Copernicus Sentinel data 2016.',
      },
      {
        name: 'Copernicus Sentinel-2 L2A',
        by: 'European Union, Copernicus',
        note: 'Land cover in the maps of Jakarta. Contains modified Copernicus Sentinel data 2024–2026.',
      },
      {
        name: 'Apple Maps',
        by: 'Apple',
        note: 'The maps’ colours are sampled from Apple Maps on the web, light and dark.',
      },
    ],
  },
  {
    heading: 'Data',
    credits: [
      {
        name: 'Weather data by Open-Meteo.com',
        href: 'https://open-meteo.com/',
        licence: ccBy,
        note: 'Jakarta’s weather on the word “Jakarta”.',
      },
    ],
  },
  {
    heading: 'Drawings and pictures',
    credits: [
      {
        name: 'Fluent UI Emoji, 3D',
        href: 'https://github.com/microsoft/fluentui-emoji',
        by: 'Microsoft',
        licence: mit,
        note: 'The waving hand on “Hey” and the stickers on “messy”, cut out with a white rim. The clouds and sun on “Jakarta” are drawn in code the way its vector weather set is drawn, its colours and layers, in longer shapes of their own.',
      },
      {
        name: 'WWDC25 stickers',
        by: 'Apple',
        note: '“hellllllo” and pixel Clarus on the Academy pill are redrawn by hand after Apple’s WWDC25 stickers; the designs, and Clarus the dogcow, are Apple’s.',
      },
      {
        name: 'Apple wallpapers',
        by: 'Apple',
        note: 'The iPhone 18 Pro, iPhone Duo, iPad Pro and MacBook Pro wallpapers, used small as the screens of the device between “Apple” and “ecosystem”. © Apple Inc.',
      },
      {
        name: 'Page captures',
        note: 'The browser window on the company pills shows the top of docdraft.ai, meeting.ai and developeracademy.apps.binus.ac.id. Their content and marks belong to DocDraft, Meeting.ai, and BINUS University and Apple.',
      },
      {
        name: 'Company logos',
        note: 'The marks on the pills belong to DocDraft, Meeting.ai and Apple.',
      },
      {
        name: 'The shrimp',
        href: 'https://www.thiings.co',
        by: 'Thiings',
        note: 'The shrimp beside Krillion Bench in the projects.',
      },
      {
        name: 'Book and Quill',
        by: 'Mojang Studios',
        note: 'The book and quill beside Book n Quill in the projects is Minecraft’s own item texture, as the app’s icon. © Mojang AB.',
      },
      {
        name: 'The hands',
        note: 'The hands in the avatar’s easter egg: a found image, author unknown.',
      },
    ],
  },
  {
    heading: 'Libraries',
    credits: [
      {
        name: 'glimm',
        href: 'https://www.npmjs.com/package/glimm',
        by: 'Noman Ijaz',
        licence: mit,
        note: 'The holographic wave “wow” sends through its paragraph.',
      },
      {
        name: 'Scritto',
        href: 'https://www.npmjs.com/package/@scritto/react',
        licence: mit,
        note: 'Rolling figures.',
      },
      {
        name: 'cuelume',
        href: 'https://www.npmjs.com/package/cuelume',
        by: 'Daniel Belyi',
        licence: mit,
        note: 'The interface’s sounds.',
      },
      {
        name: 'Tabler Icons',
        href: 'https://tabler.io/icons',
        licence: mit,
        note: 'Utility icons. The glasses on “Steve Jobs” are drawn in their manner.',
      },
    ],
  },
]

function Entry({ credit }: { credit: Credit }) {
  const { name, href, by, licence, note } = credit
  return (
    <li className="space-y-1">
      <p className="text-neutral-900 dark:text-neutral-100">
        {href ? (
          <a href={href} className={textLinkClass}>
            {name}
          </a>
        ) : (
          name
        )}
        {by && <span className="text-neutral-500"> · {by}</span>}
      </p>
      {note && <p>{note}</p>}
      {licence && (
        <p className="text-sm text-neutral-500">
          {licence.href ? (
            <a href={licence.href} className={textLinkClass}>
              {licence.label}
            </a>
          ) : (
            licence.label
          )}
        </p>
      )}
    </li>
  )
}

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="space-y-6">
      <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{heading}</h2>
      {children}
    </section>
  )
}

function Credits() {
  return (
    <main className="flex min-h-svh justify-center px-6 py-24">
      <div className="w-full max-w-[34rem] space-y-16 text-base leading-[1.8] text-neutral-600 dark:text-neutral-400">
        <header className="space-y-4">
          <Link to="/" className={cn('text-sm', textLinkClass)}>
            Imo Madjid
          </Link>
          <h1 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Credits
          </h1>
          <p>
            What this site borrows, who made it, and under what licence. Every licence is also kept
            next to its files in the site’s source.
          </p>
        </header>
        {groups.map(({ heading, credits }) => (
          <Section key={heading} heading={heading}>
            <ul className="space-y-6">
              {credits.map((credit) => (
                <Entry key={credit.name} credit={credit} />
              ))}
            </ul>
          </Section>
        ))}
        <p className="text-sm">
          Apple, iPhone, iPad, MacBook Pro and macOS are trademarks of Apple Inc. This site is not
          affiliated with or endorsed by Apple.
        </p>
      </div>
    </main>
  )
}
