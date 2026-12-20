import { DurableObject } from 'cloudflare:workers'

import { addTo } from './tally'
import type { Tally } from './tally'

/**
 * The Model Picker's tally (tally.ts), one Durable Object for the site, so every batch adds to the
 * same counts in turn and none is lost. The Worker calls its methods over RPC; wrangler.jsonc binds
 * it as PICKER_TALLY, a separate one for each of the site and the dev site.
 */
export class PickerTally extends DurableObject {
  // Called over RPC, which Fallow can't follow.
  // fallow-ignore-next-line unused-class-member
  read() {
    return this.ctx.storage.get<Tally>('tally')
  }

  // fallow-ignore-next-line unused-class-member
  async add(batch: Tally) {
    const tally = addTo(await this.ctx.storage.get<Tally>('tally'), batch)
    await this.ctx.storage.put('tally', tally)
    return tally
  }
}
