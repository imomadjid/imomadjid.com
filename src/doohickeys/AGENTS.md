# Doohickeys

Imo's small things, shown as cards in the homepage's Doohickeys row and opened full screen at `/doohickeys/<id>`. The root `AGENTS.md` describes how the row, the open view and its flight behave; this folder holds their code and the rules for what goes in them.

Before writing or editing a doohickey's text, read `writing-style.md`. Before drawing or changing a doohickey's hero (the illustration in its card), read `illustration-style.md`.

- `list.ts` lists the doohickeys: id, name, `description` and `cardAlt` (its page's link preview), `made`, and `sample` (which hero its card shows).
- `writing.tsx` holds each doohickey's text by id, as paragraphs, links and figures.
- `carousel.tsx` is the homepage's row; `view.tsx` the open doohickey, lazy-loaded through `view-loader.ts`; `cover.tsx` paints a direct visit's open card from the server's HTML; `flight.ts`, `close.ts` and `settings.ts` fly the card open and shut.
- A doohickey's own pieces live in a folder named for its id: `pseudo-glass/` holds its hero (`composer.tsx`, `composer-scene.ts`), its comparison figure (`glass-compare.tsx`, `glass-compare-layout.ts`) and its CSS snippet (`snippet.ts`, `snippet.json`, `highlighted.ts`).
- A new doohickey needs its entry in `list.ts`, its text in `writing.tsx`, its page in `public/sitemap.xml` and its social card `public/og/doohickeys/<id>.jpg` (captured from `/dev/og-doohickey?id=<id>`, see the root `AGENTS.md`); `cards.test.ts` fails without the last two.
