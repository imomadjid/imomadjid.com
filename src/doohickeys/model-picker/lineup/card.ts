/**
 * The Model Picker's social card, photographed by the site itself so it shows the model the picker
 * starts on: Cloudflare's Browser Run opens the card's page (`/card/model-picker`) and the picture
 * is kept here. It's taken only once the pill says the model it should, so a page that is late,
 * broken or behind leaves the last good one, and before there is one the built-in JPEG
 * (public/og/doohickeys/model-picker.jpg) is served.
 */
import type { Store } from './keeper'

export const cardPath = '/og/doohickeys/model-picker.jpg'

/** The part of Browser Run's binding used here. */
export type Browser = {
  quickAction: (action: 'screenshot', options: Shot) => Promise<Response>
}
type Shot = {
  url: string
  viewport: { width: number; height: number; deviceScaleFactor: number }
  gotoOptions: { waitUntil: 'load'; timeout: number }
  waitForSelector: { selector: string; timeout: number }
  waitForTimeout: number
  addStyleTag: readonly { content: string }[]
  screenshotOptions: { type: 'jpeg'; quality: number }
}

/** How the last try went, and what the picture kept shows and since when. */
type CardRecord = { state: string; shows?: string; at?: number }

const at = (key: string) => `v1:card ${key}`
/** A blank wall is 5 KB at this size and quality, the card 20. */
const leastBytes = 10_000

export function cardKeeper(
  store: Pick<Store, 'get' | 'put'>,
  { browser, site }: { browser?: Browser; site: string },
) {
  const recordOf = () => store.get<CardRecord>(at('record'))

  /** Photographs the card, whose pill should say `label` (`describe`). */
  async function shoot(label: string, now: number) {
    if (!browser) return
    try {
      const response = await browser.quickAction('screenshot', {
        url: `${site}card/model-picker`,
        viewport: { width: 1200, height: 630, deviceScaleFactor: 1 },
        gotoOptions: { waitUntil: 'load', timeout: 20_000 },
        waitForSelector: {
          selector: `[data-og] [data-model=${JSON.stringify(label)}]`,
          timeout: 20_000,
        },
        // The pill's width settles, and the font is in.
        waitForTimeout: 1500,
        // Anything beside the card, such as the dev site's devtools.
        addStyleTag: [
          { content: 'body > :not([data-og], :has([data-og])) { display: none !important }' },
        ],
        screenshotOptions: { type: 'jpeg', quality: 90 },
      })
      if (!response.ok)
        throw new Error(`${response.status} ${(await response.text()).slice(0, 200)}`)
      const picture = new Uint8Array(await response.arrayBuffer())
      if (picture[0] !== 0xff || picture[1] !== 0xd8 || picture.length < leastBytes)
        throw new Error('not a picture')
      await store.put(at('picture'), picture)
      await store.put<CardRecord>(at('record'), { state: 'taken', shows: label, at: now })
    } catch (error) {
      const state = error instanceof Error ? error.message : 'failed'
      await store.put<CardRecord>(at('record'), { ...(await recordOf()), state })
    }
  }

  return {
    shoot,
    picture: () => store.get<Uint8Array>(at('picture')),
    record: recordOf,
  }
}

/** The card as the Durable Object serves it to the Worker over RPC. */
export type CardStub = { picture: () => Promise<Uint8Array | undefined> }

/** The picture kept, or `builtIn` until there is one. */
export async function cardApi(store: CardStub, builtIn: () => Promise<Response>) {
  const picture = await store.picture().catch(() => undefined)
  if (!picture) return builtIn()
  return new Response(new Uint8Array(picture), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' },
  })
}
