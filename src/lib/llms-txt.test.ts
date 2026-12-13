import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// public/llms.txt is static text for agents that read the site without running it, so nothing
// generates it from the homepage. This keeps its project list in step with the homepage's.
const root = new URL('../../', import.meta.url)
const home = readFileSync(new URL('src/routes/index.tsx', root), 'utf8')
const llms = readFileSync(new URL('public/llms.txt', root), 'utf8')

const block = home.slice(home.indexOf('const projects = ['), home.indexOf('] as const satisfies'))
const field = (name: string) =>
  [...block.matchAll(new RegExp(`${name}:\\s*(['"])((?:(?!\\1).)*)\\1`, 'g'))].map((m) => m[2])

void test('llms.txt lists every homepage project, in its order, as the homepage words it', () => {
  const names = field('name')
  const descriptions = field('description')
  const hrefs = field('href')
  const years = [...block.matchAll(/year: (\d+)/g)].map((m) => m[1])
  assert.ok(names.length > 0, 'no projects found in src/routes/index.tsx')
  assert.deepEqual([descriptions.length, hrefs.length, years.length], Array(3).fill(names.length))

  const expected = names.map(
    (name, i) => `- [${name}](${hrefs[i]}) (${years[i]}): ${descriptions[i]}`,
  )
  const section = llms.slice(llms.indexOf('## Projects'), llms.indexOf('## Contact'))
  assert.deepEqual(section.trim().split('\n').slice(1).filter(Boolean), expected)
})
