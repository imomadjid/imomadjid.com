import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

// Allo is split into a preloaded core file and a rest file fetched on demand (tools/allo/split.sh).
// A character the site's copy uses that falls in the rest range costs every visitor the second file.
const root = new URL('../../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')

const faces = [...read('src/styles.css').matchAll(/@font-face\s*\{[^}]*\}/g)]
  .map(([block]) => block)
  .filter((block) => block.includes("font-family: 'Allo'"))
  .map((block) => {
    const url = /url\('([^']+)'\)/.exec(block)?.[1] ?? ''
    const list = /unicode-range:([^;]+);/.exec(block)?.[1] ?? ''
    const ranges = [...list.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].map(
      ([, from = '', to = from]) => ({
        from: Number.parseInt(from, 16),
        to: Number.parseInt(to, 16),
      }),
    )
    return { url, ranges }
  })

const core = faces.find((face) => face.url.endsWith('-core.woff2'))
const covers = (ranges: { from: number; to: number }[], point: number) =>
  ranges.some(({ from, to }) => point >= from && point <= to)

void test('Allo has two faces, with files that exist and ranges that do not overlap', () => {
  assert.equal(faces.length, 2)
  for (const { url, ranges } of faces) {
    assert.ok(existsSync(new URL(`public${url}`, root)), `missing public${url}`)
    assert.ok(ranges.length > 0, `no unicode-range for ${url}`)
  }
  const sorted = faces.flatMap((face) => face.ranges).sort((a, b) => a.from - b.from)
  sorted.slice(1).forEach((range, i) => {
    assert.ok(range.from > (sorted[i]?.to ?? 0), `overlap at U+${range.from.toString(16)}`)
  })
})

void test('the preloaded Allo file is the core one', () => {
  const preloads = read('src/routes/__root.tsx').match(/\/fonts\/allo\/[\w-]+\.woff2/g)
  assert.deepEqual(preloads, [core?.url])
})

void test('the characters in the copy that Allo maps are all in the core file', () => {
  const all = faces.flatMap((face) => face.ranges)
  for (const path of ['public/llms.txt', 'src/lib/about/copy.ts', 'src/routes/credits.tsx']) {
    const missing = [...new Set(read(path))].filter((char) => {
      const point = char.codePointAt(0) ?? 0
      return point > 0x7f && covers(all, point) && !covers(core?.ranges ?? [], point)
    })
    assert.deepEqual(missing, [], `${path} uses characters outside Allo's core file`)
  }
})

// scritto-text's styles generate U+200B, so a core file without it costs the pages that use it both.
void test('the zero-width space is in the core file alone', () => {
  const rest = faces.find((face) => face.url.endsWith('-rest.woff2'))
  assert.ok(covers(core?.ranges ?? [], 0x200b))
  assert.ok(!covers(rest?.ranges ?? [], 0x200b))
})
