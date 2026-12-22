/**
 * Where the model picker keeps its last pick (`last-pick.ts`). The key is there only while the
 * pick isn't the one the lineup starts on, so its presence alone says the server's pill is likely
 * wrong for this visitor.
 */
export const pickKey = 'model-picker:pick'

/** There only while the live lineup starts on another model than the prerendered page. */
export const movedKey = 'model-picker:moved'

/**
 * Marks the document before the first paint when a pick is kept or the live lineup has moved on, so the pill hides until the page
 * has hydrated with it: the prerendered page shows `firstPick`, and without this a returning visitor
 * on another model saw the first pick flash before theirs. Kept apart from `last-pick.ts` so the document
 * shell doesn't load the model lists. Self-contained plain JS, inlined into the head.
 */
export const PICK_SCRIPT = `try{(localStorage.getItem(${JSON.stringify(pickKey)})||localStorage.getItem(${JSON.stringify(movedKey)}))&&document.documentElement.setAttribute("data-model-pick","kept")}catch(e){}`
