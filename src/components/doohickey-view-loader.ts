import type DoohickeyViewComponent from '#/components/doohickey-view'

let loaded: typeof DoohickeyViewComponent | undefined

/** Loads the open doohickey's view: its route's loader does, which a hover on a card preloads. */
export function loadDoohickeyView() {
  return import('#/components/doohickey-view').then((module) => {
    loaded = module.default
    return module
  })
}

/** The view, once its code has loaded, to render as it is rather than through `lazy`. */
export const loadedDoohickeyView = () => loaded
