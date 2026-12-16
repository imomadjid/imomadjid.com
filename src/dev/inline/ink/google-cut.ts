// Google Fonts cut down to the letters a word needs (`text=`), registered under names of their
// own: a cut file under its family's real name would stand in for the whole family wherever
// another concept loads it, and drop every other letter there.

export type Cut = { family: string; weight: number; italic: boolean }

/**
 * Loads the faces a css2 `query` (`family=Corben:wght@700`) names, holding only `text`'s letters,
 * each registered as `rename(cut)`. Answers with the ones that arrived (none offline).
 */
export async function loadCuts(
  query: string,
  text: string,
  rename: (cut: Cut) => string,
): Promise<Cut[]> {
  const letters = [...new Set(text.replaceAll(' ', ''))].join('')
  const response = await fetch(
    `https://fonts.googleapis.com/css2?${query}&text=${encodeURIComponent(letters)}&display=block`,
  )
  if (!response.ok) return []
  const rules = (await response.text()).match(/@font-face\s*\{[^}]*\}/g) ?? []
  const found = rules.flatMap((rule) => {
    const family = /font-family:\s*'([^']+)'/.exec(rule)?.[1]
    const url = /src:\s*url\(([^)]+)\)/.exec(rule)?.[1]
    if (!family || !url) return []
    const cut: Cut = {
      family,
      weight: Number(/font-weight:\s*(\d+)/.exec(rule)?.[1] ?? 400),
      italic: /font-style:\s*italic/.test(rule),
    }
    return [{ cut, url }]
  })
  const loaded = await Promise.all(
    found.map(({ cut, url }) => {
      const font = new FontFace(rename(cut), `url(${url})`, {
        weight: String(cut.weight),
        style: cut.italic ? 'italic' : 'normal',
      })
      document.fonts.add(font)
      // One face that fails to arrive leaves the others standing.
      return font.load().then(
        () => cut,
        () => undefined,
      )
    }),
  )
  return loaded.filter((cut) => cut !== undefined)
}
