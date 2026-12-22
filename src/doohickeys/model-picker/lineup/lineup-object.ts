import { DurableObject } from 'cloudflare:workers'

import type { LabId } from '#/doohickeys/model-picker/models'
import { siteUrl } from '#/lib/site'

import { cardKeeper } from './card'
import type { Browser } from './card'
import { keeper } from './keeper'
import type { Ai } from './repair'

type Env = { AI?: Ai; BROWSER?: Browser }

/**
 * The Model Picker's lineup (keeper.ts), one Durable Object for the site, whose alarm keeps it
 * current. The Worker calls its methods over RPC; wrangler.jsonc binds it as MODEL_LINEUP, a
 * separate one for each of the site and the dev site.
 */
export class ModelLineup extends DurableObject<Env> {
  private readonly card = cardKeeper(this.ctx.storage, {
    // The dev server has no Browser Run, and its own page isn't on the web to photograph.
    browser: import.meta.env.DEV ? undefined : this.env.BROWSER,
    site: import.meta.env.DEV_TOOLS ? 'https://dev.imomadjid.com/' : siteUrl,
  })
  private readonly keeper = keeper(this.ctx.storage, {
    fetch: (url, init) => fetch(url, init),
    ai: this.env.AI,
    shoot: this.card.shoot,
  })

  // Called over RPC, which Fallow can't follow.
  // fallow-ignore-next-line unused-class-member
  read() {
    return this.keeper.read(Date.now())
  }

  // fallow-ignore-next-line unused-class-member
  async status() {
    const [status, card] = await Promise.all([this.keeper.status(Date.now()), this.card.record()])
    return { ...status, card }
  }

  // fallow-ignore-next-line unused-class-member
  picture() {
    return this.card.picture()
  }

  // fallow-ignore-next-line unused-class-member
  async shootIfDue() {
    const now = Date.now()
    const label = await this.keeper.start(now)
    if (await this.card.due(label, now)) await this.card.shoot(label, now)
  }

  // fallow-ignore-next-line unused-class-member
  rehearse(id: LabId) {
    return this.keeper.rehearse(id, Date.now())
  }

  async alarm() {
    try {
      await this.keeper.run(Date.now())
    } catch (error) {
      // The next step's alarm is already set; throwing would only repeat this one.
      console.error('model lineup', error)
    }
  }
}
