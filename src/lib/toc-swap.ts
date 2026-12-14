import type { CSSProperties } from 'react'

import { tw } from '#/lib/tw'

// The homepage's contents and an open doohickey's sit in the same place, and swap row by row as
// a doohickey opens and closes: each row blurs and fades out, one a beat after the row above
// (35 ms, `--row` being its place), and the other list's rows blur in after them (from 120 ms),
// over 240 ms each. Our own timing. A transition takes its delay from the state it goes to, so
// a row going out waits only its beat, and a row coming in waits for the others to clear first.
// The document carries `data-doohickey-open` while a doohickey is open (src/lib/doohickey-flight.ts).

const row = tw('transition-[opacity,filter] duration-240 ease-out motion-reduce:transition-none')

/** A row of the homepage's contents: out while a doohickey is open. */
export const homeTocRow = tw(
  `${row} [transition-delay:calc(120ms+var(--row)*35ms)] [[data-doohickey-open]_&]:pointer-events-none [[data-doohickey-open]_&]:opacity-0 [[data-doohickey-open]_&]:blur-[3px] [[data-doohickey-open]_&]:[transition-delay:calc(var(--row)*35ms)]`,
)

/** A row of an open doohickey's contents, shown or not. */
export const doohickeyTocRow = {
  shown: tw(`${row} [transition-delay:calc(120ms+var(--row)*35ms)]`),
  hidden: tw(
    `${row} pointer-events-none opacity-0 blur-[3px] [transition-delay:calc(var(--row)*35ms)]`,
  ),
  /** As it mounts, so it blurs in rather than appearing. */
  entering: tw('starting:opacity-0 starting:blur-[3px]'),
}

/** A row's place in its list, which staggers it. */
export function rowStyle(index: number): CSSProperties & Record<'--row', number> {
  return { '--row': index }
}
