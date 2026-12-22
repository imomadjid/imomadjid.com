/**
 * Keeps the lineup current by itself: a step at a time on an alarm, OpenRouter's list and then each
 * lab, round after round. Each step sets the next one's alarm before it does anything, and moves on
 * whatever happens to it, so neither an error nor a crash can end the rounds or repeat one lab for
 * good; and each time the lineup is asked for, a missing or late alarm is set again. The Durable
 * Object (`lineup-object.ts`) is a thin wrapper around this.
 */
import { describe, firstOf, labs as seed } from '#/doohickeys/model-picker/models'
import type { LabId, Lineup } from '#/doohickeys/model-picker/models'

import { feedUrl, readFeed } from './feed'
import type { Feed, OpenRouter } from './feed'
import { fromHtml } from './markdown'
import { homes, load, refreshLab } from './refresh'
import type { Means, PageRecord, Pages } from './refresh'
import { readByEach } from './repair'
import { firstRecord } from './settle'
import type { LabRecord } from './settle'

const minute = 60_000
const hour = 60 * minute
/** Between rounds, and between the steps of one. */
const round = 12 * hour
const step = 5000
/** Late enough that the alarm must have been lost. */
const late = 2 * hour
/** Readings by a language model a day, at most: a page is only read again once it changes. */
const mostAsked = 4

/** Before the card is photographed: the lineup's cached answers have run out by then (`api.ts`). */
const settling = 11 * minute

const steps = ['feed', 'openai', 'claude', 'gemini', 'grok', 'card'] as const satisfies readonly (
  | LabId
  | 'feed'
  | 'card'
)[]

/** The part of a Durable Object's storage used here. */
export type Store = {
  get: <T>(key: string) => Promise<T | undefined>
  put: <T>(key: string, value: T) => Promise<void>
  getAlarm: () => Promise<number | null>
  setAlarm: (at: number) => Promise<void>
}

// Changed when what's stored changes shape, so a deploy starts again from the built-in lineup.
const at = (key: string) => `v1:${key}`

export type Published = { labs: Lineup; checkedAt: number; changedAt: number }

type Asked = { day: number; count: number }
type FeedRecord = { feed?: Feed; at: number; state: string }

type KeeperMeans = Pick<Means, 'fetch' | 'ai'> & {
  /** Photographs the social card, whose pill should say what's given. */
  shoot?: (label: string, now: number) => Promise<void>
}

export function keeper(store: Store, { fetch, ai, shoot }: KeeperMeans) {
  /** A lab as last settled. A built-in lineup newer than it, after a deploy, changes nothing. */
  const recordOf = async (id: LabId, now: number) => {
    const kept = await store.get<LabRecord>(at(id))
    const lab = seed.find((each) => each.id === id) ?? seed[0]
    return kept ?? firstRecord(lab, now)
  }
  /** The day's count of language models asked. */
  const askingOf = async (now: number) => {
    const today = Math.floor(now / (24 * hour))
    const asked = await store.get<Asked>(at('asked'))
    let count = asked?.day === today ? asked.count : 0
    return {
      mayAsk: () => {
        if (count >= mostAsked) return false
        count += 1
        return true
      },
      save: () => store.put<Asked>(at('asked'), { day: today, count }),
    }
  }
  const records = (now: number) => Promise.all(seed.map(({ id }) => recordOf(id, now)))
  /** What the picker says on a first visit. */
  const start = async (now: number) => describe(firstOf((await records(now)).map(({ lab }) => lab)))

  return {
    start,

    async read(now: number): Promise<Published> {
      const alarm = await store.getAlarm()
      if (alarm === null || now - alarm > late) await store.setAlarm(now)
      const kept = await records(now)
      return {
        labs: kept.map(({ lab }) => lab),
        checkedAt: Math.min(...kept.map(({ checkedAt }) => checkedAt)),
        changedAt: Math.max(...kept.map(({ changedAt }) => changedAt)),
      }
    },

    /** One step, and the alarm for the next. */
    async run(now: number) {
      const place = (await store.get<number>(at('step'))) ?? 0
      const last = place === steps.length - 1
      await store.put(at('step'), last ? 0 : place + 1)
      const wait = steps[place + 1] === 'card' ? settling : step
      await store.setAlarm(now + (last ? round : wait))
      const doing = steps[place]
      if (doing === 'card') {
        await shoot?.(await start(now), now)
        return
      }
      const means = { fetch, ai, now }
      if (doing === 'feed') {
        const before = await store.get<FeedRecord>(at('feed'))
        try {
          // SAFETY: OpenRouter's published shape; `readFeed` takes every field as optional.
          const feed = readFeed(JSON.parse(await load(feedUrl, { fetch })) as OpenRouter)
          if (!feed) throw new Error('unreadable')
          await store.put<FeedRecord>(at('feed'), { feed, at: now, state: 'read' })
        } catch (error) {
          const state = error instanceof Error ? error.message : 'unreachable'
          await store.put<FeedRecord>(at('feed'), {
            feed: before?.feed,
            at: before?.at ?? 0,
            state,
          })
        }
        return
      }
      const [listed, asking, pages = {}, record] = await Promise.all([
        store.get<FeedRecord>(at('feed')),
        askingOf(now),
        store.get<Pages>(at('pages')),
        recordOf(doing, now),
      ])
      // A second opinion more than two days old isn't one.
      const fresh = listed && now - listed.at < 48 * hour ? listed.feed?.[doing] : undefined
      const next = await refreshLab(record, fresh, pages, {
        ...means,
        mayAsk: asking.mayAsk,
      })
      await store.put(at('pages'), pages)
      await asking.save()
      await store.put(at(doing), next)
    },

    /**
     * Has each language model read a lab's page as when its reader fails, and says what it made of
     * it, changing nothing: the dev site's way to try a repair before one is needed. It counts
     * toward the day's limit.
     */
    async rehearse(id: LabId, now: number) {
      if (!ai) return [{ told: 'no Workers AI here' }]
      const asking = await askingOf(now)
      if (!asking.mayAsk()) return [{ told: 'asked enough today' }]
      await asking.save()
      return readByEach(ai, id, fromHtml(await load(homes[id].roster, { fetch })))
    },

    /** How each source last went and what's being held back, for a person to look at. */
    async status(now: number) {
      const [pages, listed, kept, next] = await Promise.all([
        store.get<Pages>(at('pages')),
        store.get<FeedRecord>(at('feed')),
        records(now),
        store.getAlarm(),
      ])
      const date = (time: number) => new Date(time).toISOString()
      const told = ({ state, url, at: when, model }: PageRecord) => ({
        state,
        url,
        at: date(when),
        tried: model?.tried,
      })
      return {
        next: next === null ? null : date(next),
        openRouter: listed ? { state: listed.state, at: date(listed.at) } : null,
        pages: Object.fromEntries(
          Object.entries(pages ?? {}).map(([name, page]) => [name, told(page)]),
        ),
        labs: Object.fromEntries(
          kept.map(({ lab, checkedAt, readAt, changedAt, waiting }) => [
            lab.id,
            {
              checkedAt: date(checkedAt),
              readAt: date(readAt),
              changedAt: date(changedAt),
              start: `${lab.start.tier} ${lab.start.version}`.trim(),
              waiting: Object.entries(waiting).map(
                ([what, { since, rounds }]) => `${what} (${rounds} rounds since ${date(since)})`,
              ),
            },
          ]),
        ),
      }
    },
  }
}
