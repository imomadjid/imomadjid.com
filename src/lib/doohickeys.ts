// Imo's small things, shown as cards in the homepage's Doohickeys carousel, each opening full
// screen at /doohickeys/<id> over the homepage (src/components/doohickey-view.tsx).

export type Doohickey = {
  /** Its address: /doohickeys/<id>. */
  id: string
  name: string
}

// Placeholders until the real doohickeys go in.
export const doohickeys = Array.from({ length: 4 }, (_, index) => ({
  id: `untitled-${index + 1}`,
  name: 'Untitled',
})) satisfies readonly Doohickey[]

export function doohickeyById(id: string): Doohickey | undefined {
  return doohickeys.find((item) => item.id === id)
}
