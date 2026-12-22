import { strict as assert } from 'node:assert'
import { describe, test } from 'node:test'

import { parseRange, withByteRange } from '#/lib/byte-range'

const file = new Uint8Array(Array.from({ length: 100 }, (_, index) => index))

function asset(init: { length?: boolean; encoding?: string } = {}) {
  const headers = new Headers({ 'Content-Type': 'video/webm', ETag: '"abc"' })
  if (init.length !== false) headers.set('Content-Length', String(file.byteLength))
  if (init.encoding) headers.set('Content-Encoding', init.encoding)
  return new Response(file, { headers })
}

function get(headers: Record<string, string> = {}, method = 'GET') {
  return new Request('https://example.com/assets/demo-abc123.webm', { method, headers })
}

// The file in 7-byte chunks, `size` bytes of it before the stream ends, counting what it hands out.
function chunked(size = file.byteLength) {
  const source = { pulls: 0, cancelled: false }
  let offset = 0
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (offset >= size) return controller.close()
        source.pulls += 1
        controller.enqueue(file.slice(offset, Math.min(offset + 7, size)))
        offset += 7
      },
      cancel() {
        source.cancelled = true
      },
    },
    { highWaterMark: 0 },
  )
  const headers = { 'Content-Length': String(file.byteLength), ETag: '"abc"' }
  return { source, response: new Response(body, { headers }) }
}

void describe('parseRange', () => {
  void test('reads closed, open, and suffix ranges', () => {
    assert.deepEqual(parseRange('bytes=0-9', 100), { start: 0, end: 9 })
    assert.deepEqual(parseRange('bytes=90-', 100), { start: 90, end: 99 })
    assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 })
  })

  void test('clamps ranges that run past the end', () => {
    assert.deepEqual(parseRange('bytes=50-500', 100), { start: 50, end: 99 })
    assert.deepEqual(parseRange('bytes=-500', 100), { start: 0, end: 99 })
  })

  void test('rejects ranges past the end', () => {
    assert.equal(parseRange('bytes=100-', 100), 'unsatisfiable')
    assert.equal(parseRange('bytes=-0', 100), 'unsatisfiable')
  })

  void test('ignores multiple, malformed, and other-unit ranges', () => {
    assert.equal(parseRange('bytes=0-1,5-6', 100), null)
    assert.equal(parseRange('bytes=9-0', 100), null)
    assert.equal(parseRange('bytes=-', 100), null)
    assert.equal(parseRange('items=0-1', 100), null)
  })
})

void describe('withByteRange', () => {
  void test('answers a range with 206 and just those bytes', async () => {
    const response = await withByteRange(get({ Range: 'bytes=0-1' }), asset())
    assert.equal(response.status, 206)
    assert.equal(response.headers.get('Content-Range'), 'bytes 0-1/100')
    assert.equal(response.headers.get('Content-Length'), '2')
    assert.equal(response.headers.get('Accept-Ranges'), 'bytes')
    assert.equal(response.headers.get('ETag'), '"abc"')
    assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [0, 1])
  })

  void test('streams a whole-file range as 206', async () => {
    const response = await withByteRange(get({ Range: 'bytes=0-' }), asset())
    assert.equal(response.status, 206)
    assert.equal(response.headers.get('Content-Range'), 'bytes 0-99/100')
    assert.equal((await response.arrayBuffer()).byteLength, 100)
  })

  void test('learns the size from the body when no length is declared', async () => {
    const response = await withByteRange(get({ Range: 'bytes=-3' }), asset({ length: false }))
    assert.equal(response.headers.get('Content-Range'), 'bytes 97-99/100')
    assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [97, 98, 99])
  })

  void test('refuses a range past the end with 416', async () => {
    const response = await withByteRange(get({ Range: 'bytes=200-' }), asset())
    assert.equal(response.status, 416)
    assert.equal(response.headers.get('Content-Range'), 'bytes */100')
  })

  void test('sends headers only for HEAD', async () => {
    const response = await withByteRange(get({ Range: 'bytes=10-19' }, 'HEAD'), asset())
    assert.equal(response.status, 206)
    assert.equal(response.headers.get('Content-Length'), '10')
    assert.equal((await response.arrayBuffer()).byteLength, 0)
  })

  void test('sends the whole file without a Range, or with a stale If-Range', async () => {
    const plain = await withByteRange(get(), asset())
    assert.equal(plain.status, 200)
    assert.equal(plain.headers.get('Accept-Ranges'), 'bytes')
    const stale = await withByteRange(get({ Range: 'bytes=0-1', 'If-Range': '"old"' }), asset())
    assert.equal(stale.status, 200)
    assert.equal((await stale.arrayBuffer()).byteLength, 100)
    const fresh = await withByteRange(get({ Range: 'bytes=0-1', 'If-Range': '"abc"' }), asset())
    assert.equal(fresh.status, 206)
  })

  void test('passes through encoded bodies and non-200 responses', async () => {
    const encoded = await withByteRange(get({ Range: 'bytes=0-1' }), asset({ encoding: 'br' }))
    assert.equal(encoded.status, 200)
    assert.equal(encoded.headers.has('Accept-Ranges'), false)
    const missing = await withByteRange(
      get({ Range: 'bytes=0-1' }),
      new Response('Not found', { status: 404 }),
    )
    assert.equal(missing.status, 404)
  })
})

void describe('withByteRange on a streamed asset', () => {
  const cases = [
    ['inside one chunk', 'bytes=8-12', 8, 12],
    ['straddling two chunks', 'bytes=5-9', 5, 9],
    ['ending on the edge of a chunk', 'bytes=3-13', 3, 13],
    ['as a suffix', 'bytes=-10', 90, 99],
    ['of the first byte', 'bytes=0-0', 0, 0],
  ] as const

  for (const [name, header, start, end] of cases) {
    void test(`cuts a range ${name}`, async () => {
      const response = await withByteRange(get({ Range: header }), chunked().response)
      assert.equal(response.status, 206)
      assert.equal(response.headers.get('Content-Range'), `bytes ${start}-${end}/100`)
      assert.equal(response.headers.get('Content-Length'), String(end - start + 1))
      assert.equal(response.headers.get('Accept-Ranges'), 'bytes')
      assert.equal(response.headers.get('ETag'), '"abc"')
      assert.deepEqual(new Uint8Array(await response.arrayBuffer()), file.slice(start, end + 1))
    })
  }

  void test('stops reading and cancels the source at the end of the range', async () => {
    const { source, response } = chunked()
    await (await withByteRange(get({ Range: 'bytes=0-9' }), response)).arrayBuffer()
    // Two chunks hold the range.
    assert.ok(source.pulls <= 4, `${source.pulls} chunks read`)
    assert.equal(source.cancelled, true)
  })

  void test('cancels the source when the reader cancels', async () => {
    const { source, response } = chunked()
    const ranged = await withByteRange(get({ Range: 'bytes=10-59' }), response)
    const reader = ranged.body?.getReader()
    await reader?.read()
    await reader?.cancel()
    assert.equal(source.cancelled, true)
  })

  void test('cancels the source for HEAD without reading it', async () => {
    const { source, response } = chunked()
    const ranged = await withByteRange(get({ Range: 'bytes=10-19' }, 'HEAD'), response)
    assert.equal(ranged.body, null)
    assert.deepEqual(source, { pulls: 0, cancelled: true })
  })

  void test('errors the body when the source ends early', async () => {
    const ranged = await withByteRange(get({ Range: 'bytes=10-59' }), chunked(30).response)
    await assert.rejects(ranged.arrayBuffer())
  })
})
