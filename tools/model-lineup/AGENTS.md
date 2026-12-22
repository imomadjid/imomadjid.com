# The Model Picker's lineup

`src/doohickeys/model-picker/models.ts` lists the models the picker shows. `bun tools/model-lineup/check.ts` compares it with what the labs offer and writes in what has changed; `.github/workflows/model-lineup.yml` runs it daily and opens a PR to `dev` from `chore/model-lineup`. While that PR is open it does nothing, so edits made on the PR are safe.

- `sources.ts` reads the sources, none of which needs a key. models.dev and OpenRouter say which models there are. The labs' own docs, served as Markdown, say their efforts and defaults, and win over the feeds, which get some wrong.
- `plan.ts` decides what changed; `edit.ts` writes it into `models.ts`.
- A new version goes in only where its tier is already on the wheels. Anything else (a new tier, a name with no version) goes in `reviewed.json`'s `leftOut`, so it comes up in one PR and then never again. To show one, add it to `models.ts` by hand and take it out of `leftOut`.
- `reviewed.json`'s `advised` is the model each lab's docs start with. When it changes the PR says so, but the picker's own `start` stays Imo's to change. In December 2026 Google's moved to Gemini Helium, which has no version to put on the version wheel, so Gemini still starts on Hydrogen.
- The docs are pages, so their wording can change. What can't be read fails the run (GitHub emails about it) rather than being guessed: fix its pattern in `sources.ts`. A default taken from OpenRouter because the docs give none is marked in the PR for checking.
- The first pick shows on the social card and in its alt text (`cardAlt` in `src/doohickeys/list.ts`), and its measured width is `popoverContent.width` in `scene.ts`: change them with Claude's `start`.
