import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { createElement } from 'react'

import { anchored } from './anchors'
import { aboutCopy } from './copy'

const mark = (name: string) => createElement('span', { 'data-name': name })

void describe('anchored', () => {
  void test('replaces each phrase in order, keeping the text around it', () => {
    const hey = mark('hey')
    const city = mark('city')
    const runs = anchored(aboutCopy.intro, { Hey: hey, Jakarta: city })
    assert.equal(runs.length, 4)
    assert.equal(runs[0], hey)
    assert.equal(runs[1], ', I’m Imo. I’m a software engineer based in ')
    assert.equal(runs[2], city)
    assert.equal(runs[3], aboutCopy.intro.slice(aboutCopy.intro.indexOf('Jakarta') + 7))
  })

  void test('looks for each phrase after the one before it', () => {
    const first = mark('design')
    const last = mark('design engineer.')
    const runs = anchored(aboutCopy.intro, { design: first, 'design engineer.': last })
    assert.equal(runs[1], first)
    assert.equal(runs.at(-1), last)
    assert.equal(runs[2], ', engineering, and product is why I’d call myself a ')
  })

  void test('throws on a phrase the copy lacks', () => {
    assert.throws(() => anchored(aboutCopy.work, { Berlin: mark('berlin') }))
    // Out of order: “DocDraft” comes before “Meeting.ai”, so it isn't found after it.
    assert.throws(() => anchored(aboutCopy.work, { 'Meeting.ai': mark('m'), DocDraft: mark('d') }))
  })
})
