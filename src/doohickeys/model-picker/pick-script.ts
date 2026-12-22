/**
 * Where the model picker keeps its last pick (`last-pick.ts`). The key is there only while the
 * pick isn't the one the page is prerendered with, so its presence alone says the server's pill
 * is wrong for this visitor.
 */
export const pickKey = 'model-picker:pick'

/**
 * Marks the document before the first paint when a pick is kept, so the pill hides until the page
 * has hydrated with it: the prerendered page shows `firstPick`, and without this a returning visitor
 * on another model saw the first pick flash before theirs. Kept apart from `last-pick.ts` so the document
 * shell doesn't load the model lists. Self-contained plain JS, inlined into the head.
 */
export const PICK_SCRIPT = `try{localStorage.getItem(${JSON.stringify(pickKey)})&&document.documentElement.setAttribute("data-model-pick","kept")}catch(e){}`
