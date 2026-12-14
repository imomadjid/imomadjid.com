// Imo's small things, shown as cards in the homepage's Doohickeys carousel, each opening full
// screen at /doohickeys/<id> over the homepage (src/components/doohickey-view.tsx).

export type Doohickey = {
  /** Its address: /doohickeys/<id>. */
  id: string
  name: string
  /** A placeholder its card and open card both show, to try a shared element on. */
  sample?: 'button'
}

// Placeholders until the real doohickeys go in.
export const doohickeys: readonly Doohickey[] = [
  // The first holds a sample button, to try the shared element with.
  { id: 'untitled-1', name: 'Untitled 1', sample: 'button' },
  { id: 'untitled-2', name: 'Untitled 2' },
  { id: 'untitled-3', name: 'Untitled 3' },
  { id: 'untitled-4', name: 'Untitled 4' },
]

export function doohickeyById(id: string): Doohickey | undefined {
  return doohickeys.find((item) => item.id === id)
}
