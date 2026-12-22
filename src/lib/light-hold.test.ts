import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { holdLight, lightHeld, onLightHold } from './light-hold'

/** Records the state each time the hold changes. */
function watchHold() {
  const states: boolean[] = []
  return { states, stop: onLightHold(() => states.push(lightHeld())) }
}

void test('the light stays held until its last holder lets go', () => {
  const { states, stop } = watchHold()
  assert.equal(lightHeld(), false)
  const releaseOverlay = holdLight()
  const releasePhoto = holdLight()
  assert.equal(lightHeld(), true)
  releasePhoto()
  assert.equal(lightHeld(), true)
  releaseOverlay()
  assert.equal(lightHeld(), false)
  assert.deepEqual(states, [true, false], 'listeners hear each change once')
  stop()
})

void test('releasing twice lets go of one hold only', () => {
  const { states, stop } = watchHold()
  const releaseFirst = holdLight()
  const releaseSecond = holdLight()
  releaseFirst()
  releaseFirst()
  assert.equal(lightHeld(), true)
  releaseSecond()
  releaseSecond()
  assert.equal(lightHeld(), false)
  assert.deepEqual(states, [true, false])
  stop()
})

void test('an unsubscribed listener hears nothing', () => {
  const { states, stop } = watchHold()
  stop()
  holdLight()()
  assert.deepEqual(states, [])
})
