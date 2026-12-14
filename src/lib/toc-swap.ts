import type { CSSProperties } from 'react'

import { tw } from '#/lib/tw'

// The homepage's contents swap their rows for an open doohickey's, and back, row by row
// (src/components/table-of-contents.tsx): each row blurs and fades out a beat after the row above
// (35 ms, `--row` being its place), and the other list's rows blur in after them (from 120 ms),
// over 240 ms each. Our own timing. A transition takes its delay from the state it goes to, so a
// row going out waits only its beat, and a row coming in waits for the others to clear first.

const row = tw('transition-[opacity,filter] duration-240 ease-out motion-reduce:transition-none')

export const tocRow = {
  shown: tw(`${row} [transition-delay:calc(120ms+var(--row)*35ms)]`),
  hidden: tw(
    `${row} pointer-events-none opacity-0 blur-[3px] [transition-delay:calc(var(--row)*35ms)]`,
  ),
}

/** A row's place in its list, which staggers it. */
export function rowStyle(index: number): CSSProperties & Record<'--row', number> {
  return { '--row': index }
}
