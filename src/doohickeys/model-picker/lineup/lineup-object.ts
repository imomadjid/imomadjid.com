import { DurableObject } from 'cloudflare:workers'

import type { LabId } from '#/doohickeys/model-picker/models'

import { keeper } from './keeper'
import type { Ai } from './repair'

type Env = { AI?: Ai }

/**
 * The Model Picker's lineup (keeper.ts), one Durable Object for the site, whose alarm keeps it
 * current. The Worker calls its methods over RPC; wrangler.jsonc binds it as MODEL_LINEUP, a
 * separate one for each of the site and the dev site.
 */
export class ModelLineup extends DurableObject<Env> {
  private readonly keeper = keeper(this.ctx.storage, {
    fetch: (url, init) => fetch(url, init),
    ai: this.env.AI,
  })

  // Called over RPC, which Fallow can't follow.
  // fallow-ignore-next-line unused-class-member
  read() {
    return this.keeper.read(Date.now())
  }

  // fallow-ignore-next-line unused-class-member
  status() {
    return this.keeper.status(Date.now())
  }

  // fallow-ignore-next-line unused-class-member
  rehearse(id: LabId) {
    return this.keeper.rehearse(id, Date.now())
  }

  // fallow-ignore-next-line unused-class-member
  async alarm() {
    try {
      await this.keeper.run(Date.now())
    } catch (error) {
      // The next step's alarm is already set; throwing would only repeat this one.
      console.error('model lineup', error)
    }
  }
}
