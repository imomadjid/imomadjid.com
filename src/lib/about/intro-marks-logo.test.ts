import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { CAP_MIDDLE, MARK, MARK_HEIGHT, buildLines, ribbon } from './intro-marks-logo'
import { markLetters } from './intro-marks-logo-letters'

// The name at 16 px as Chromium sets Allo: each letter's left edge, the last one's right, and the
// baseline, from the top left of the name's box.
const metrics = { origins: [0, 4.6, 18.9, 27.6], baseline: 20.5, fontSize: 16 }

void describe('logo morph', () => {
  void test('every point of a shape has a point of its letter and a width', () => {
    for (const pair of markLetters) {
      assert.equal(pair.letter.length, pair.mark.length)
      assert.equal(pair.width.length * 2, pair.mark.length)
      if (pair.lead) assert.equal(pair.lead.length, pair.width.length)
    }
  })

  void test('the mark is centred over the name, on the middle of a capital', () => {
    const lines = buildLines(metrics, markLetters)
    const xs = lines.flatMap((line) => line.from.filter((_, at) => at % 2 === 0))
    const ys = lines.flatMap((line) => line.from.filter((_, at) => at % 2 === 1))
    const scale = (MARK_HEIGHT * metrics.fontSize) / MARK.height
    // The shapes run from 6 to 146 of the mark's 152 units across and 6 to 62 of its 68 down.
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2
    assert.ok(Math.abs(middle - (metrics.origins[3] ?? 0) / 2) < 0.05)
    const top = metrics.baseline - CAP_MIDDLE * metrics.fontSize - (MARK.height * scale) / 2
    assert.ok(Math.abs(Math.min(...ys) - (top + 6 * scale)) < 0.001)
  })

  void test('a turn draws a closed shape at every step', () => {
    for (const line of buildLines(metrics, markLetters)) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const d = ribbon(line, t)
        assert.ok(!d.includes('NaN'))
        assert.ok(d.endsWith('Z'))
      }
    }
  })
})
