type ByteRange = { start: number; end: number }

/**
 * Reads a single-range `Range` header (`bytes=0-499`, `bytes=500-`, `bytes=-500`) against a file
 * of `size` bytes. Returns null for anything else, multiple ranges included, which is answered
 * with the whole file, as RFC 9110 allows; 'unsatisfiable' when the range starts past the end.
 */
export function parseRange(header: string, size: number): ByteRange | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return null
  const [, first = '', last = ''] = match
  if (first === '') {
    // A suffix: the last n bytes.
    if (last === '') return null
    const length = Number(last)
    if (length === 0 || size === 0) return 'unsatisfiable'
    return { start: Math.max(0, size - length), end: size - 1 }
  }
  const start = Number(first)
  const end = last === '' ? Number.POSITIVE_INFINITY : Number(last)
  if (end < start) return null
  if (start >= size) return 'unsatisfiable'
  return { start, end: Math.min(end, size - 1) }
}

// A Workers global, absent from Bun and the DOM types. A response built from a plain stream is
// sent chunked; piping it through this keeps its `Content-Length`.
declare const FixedLengthStream: new (length: number) => TransformStream<Uint8Array, Uint8Array>

/**
 * Bytes `start` to `end`, both included, of `source`, read no further than `end`. Errors if the
 * source ends first, so a cut-off asset is never passed on as a complete answer.
 */
function sliceStream(source: ReadableStream<Uint8Array>, start: number, end: number) {
  const reader = source.getReader()
  let offset = 0
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      // Chunks before the range are dropped here: a pull that enqueues nothing isn't repeated.
      for (;;) {
        const { done, value } = await reader.read()
        if (done) throw new Error(`The asset ended at byte ${offset}, inside the range`)
        const at = offset
        offset += value.byteLength
        if (offset <= start) continue
        controller.enqueue(value.subarray(Math.max(0, start - at), end + 1 - at))
        if (offset > end) {
          controller.close()
          await reader.cancel()
        }
        return
      }
    },
    cancel: (reason) => reader.cancel(reason),
  })
}

/**
 * Answers `request`'s `Range` header from `response`, the whole file. Workers static assets reply
 * to ranges with a 200 and the full body, and Safari won't play a video served that way, so the
 * Worker cuts the range itself. Anything it can't range (not a 200, an encoded body, a stale
 * `If-Range`, no or an unreadable `Range`) passes through, advertising byte ranges where it can.
 */
export async function withByteRange(request: Request, response: Response): Promise<Response> {
  const headers = new Headers(response.headers)
  const header = request.headers.get('Range')
  const ifRange = request.headers.get('If-Range')
  const rangeable = response.status === 200 && !headers.has('Content-Encoding')
  if (rangeable) headers.set('Accept-Ranges', 'bytes')
  const passThrough = () =>
    new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  if (!rangeable || header === null || (ifRange !== null && ifRange !== headers.get('ETag'))) {
    return passThrough()
  }

  // The asset's length is normally declared; without it, read the body to learn it.
  const declared = Number(headers.get('Content-Length') ?? Number.NaN)
  let buffer: ArrayBuffer | null = null
  let size = declared
  if (!Number.isSafeInteger(declared)) {
    buffer = await response.arrayBuffer()
    size = buffer.byteLength
  }
  const range = parseRange(header, size)
  if (range === null) return buffer === null ? passThrough() : new Response(buffer, { headers })
  const head = request.method === 'HEAD'

  if (range === 'unsatisfiable') {
    if (buffer === null) await response.body?.cancel()
    headers.delete('Content-Length')
    headers.set('Content-Range', `bytes */${size}`)
    return new Response(null, { status: 416, headers })
  }

  const length = range.end - range.start + 1
  headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`)
  headers.set('Content-Length', String(length))
  const partial = { status: 206, headers }
  if (head) {
    if (buffer === null) await response.body?.cancel()
    return new Response(null, partial)
  }
  if (buffer === null && response.body) {
    // The whole file (Chrome opens with `bytes=0-`) passes through as it is.
    if (length === size) return new Response(response.body, partial)
    const slice = sliceStream(response.body, range.start, range.end)
    return new Response(
      'FixedLengthStream' in globalThis ? slice.pipeThrough(new FixedLengthStream(length)) : slice,
      partial,
    )
  }
  buffer ??= await response.arrayBuffer()
  return new Response(buffer.slice(range.start, range.end + 1), partial)
}
