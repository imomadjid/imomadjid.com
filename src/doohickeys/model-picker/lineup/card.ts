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

/** How the last try went, and what the picture kept shows. */
type CardRecord = { triedAt: number; state: string; shows?: string; at?: number }

const at = (key: string) => `v1:card ${key}`
/** A blank wall is 5 KB at this size and quality, the card 20. */
const leastBytes = 10_000
/** Between tries outside the rounds. */
const pause = 60 * 60_000

export function cardKeeper(store: Store, { browser, site }: { browser?: Browser; site: string }) {
  const recordOf = () => store.get<CardRecord>(at('record'))

  /** Photographs the card, whose pill should say `label` (`describe`). */
  async function shoot(label: string, now: number) {
    if (!browser) return
    const before = await recordOf()
    const put = (record: Partial<CardRecord> & { state: string }) =>
      store.put<CardRecord>(at('record'), { ...before, triedAt: now, ...record })
    await put({ state: 'started' })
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
      await put({ state: 'taken', shows: label, at: now })
    } catch (error) {
      await put({ state: error instanceof Error ? error.message : 'failed' })
    }
  }

  return {
    shoot,
    picture: () => store.get<Uint8Array>(at('picture')),
    record: recordOf,
    /** Whether one is due before the round's: there is none, or it shows another model. */
    async due(label: string, now: number) {
      const record = await recordOf()
      return record?.shows !== label && now - (record?.triedAt ?? 0) >= pause
    },
  }
}

/** The card as the Durable Object serves it to the Worker over RPC. */
export type CardStub = {
  picture: () => Promise<Uint8Array | undefined>
  shootIfDue: () => Promise<void>
}

export async function cardApi(
  request: Request,
  store: CardStub,
  {
    builtIn,
    waitUntil,
  }: { builtIn: () => Promise<Response>; waitUntil: (work: Promise<unknown>) => void },
) {
  try {
    waitUntil(store.shootIfDue().catch(() => {}))
    const picture = await store.picture()
    if (picture)
      return new Response(request.method === 'HEAD' ? null : new Uint8Array(picture), {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' },
      })
  } catch {
    // The built-in one, then.
  }
  return builtIn()
}
