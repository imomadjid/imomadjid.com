<!-- intent-skills:start -->

## Skill Loading

Before editing files for a substantial task:

- Run `bun run intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `bun run intent load '<package>#<skill>'` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.

<!-- intent-skills:end -->

Claude Code also loads the `userinterface-wiki` skill from `.claude/skills/`, which covers UI audio, sound synthesis, animation, and typography rules. It is pinned in `skills-lock.json` with the other local skills; treat it as vendored and update it with `bunx skills update userinterface-wiki`.

# Repository Guidelines

`DESIGN.md` holds the design system: the motion system's springs and curves, taken from Apple's, and how the site applies them, and the glass (static, tinted and live) and where each is used. Read it before adding or tuning motion or glass.

## Project structure

This is the personal portfolio website for imomadjid.com, built with TanStack Start, React, TypeScript 7, Vite+, Tailwind CSS v4, and Cloudflare Workers. Keep content accurate and personal. Do not invent projects, experience, achievements, or testimonials.

- `src/routes/` contains file-based routes. `_home.tsx` is the homepage, a pathless layout over `_home/index.tsx` (`/`) and `_home/doohickeys.$id.tsx` (`/doohickeys/<id>`, an open doohickey), so the page stays mounted under an open doohickey; `__root.tsx` defines the document shell and stylesheet link.
- `src/router.tsx` creates the router. Start generates `src/routeTree.gen.ts` during development and builds. Keep it committed; do not edit it manually or run a separate Router CLI against it.
- `src/styles.css` imports Tailwind and holds global styles and theme extensions. Its `dark` variant follows `data-scene-tone` inside the Sunlit scene; do not override text colors with unlayered CSS.
- Allo is upstream's variable Friendly webfont from v1.0.3 (`public/fonts/allo/AlloVariableFriendly.woff2`, kept as the source), split into `AlloFriendly-core.woff2`, which is preloaded, and `AlloFriendly-rest.woff2`, fetched only when a page shows one of its characters. Both cover weight 400 to 900 and optical size 9 to 32, with no roundness axis; nothing lighter than 400 exists. Weight changes animate, so use `font-*` weights rather than faking bold. A character used in visible copy belongs in the core list in `tools/allo/split.sh`. To regenerate, run that script, copy the ranges it prints into the two `@font-face` rules in `src/styles.css`, and give changed files new names (fonts are cached for a week). `src/lib/allo-fonts.test.ts` checks the ranges and the preload.
- The `?ambientProfile` renderer timer is a dev tool. Keep them behind `import.meta.env.DEV_TOOLS` so production bundles exclude them. The `dev-tools` plugin in `vite.config.ts` sets it: true in the dev server and in the dev.imomadjid.com build (`CLOUDFLARE_ENV=dev`), false in production builds. Don't gate dev tools on `import.meta.env.DEV`, which is false on the dev site. `src/env.d.ts` declares it.
- `/dev` is a playground served by the dev server and dev.imomadjid.com: route files in `src/routes/dev/` gate `head` and `component` on `import.meta.env.DEV_TOOLS` and lazy-load pages from `src/dev/`; production throws `notFound()` and the prerender filter skips `/dev`. Add test pages to `src/dev/pages.ts`.
- `public/llms.txt` tells agents who Imo is, the projects with their links, and how to reach him, in the homepage's own words. It is static: change it with the intro, the contact links or the `projects` list in `src/routes/_home.tsx`. `src/lib/llms-txt.test.ts` fails when its project list stops matching the homepage's.
- `wrangler.jsonc` configures the Worker. Its assets drop the trailing slash (`html_handling`): Start prerenders each doohickey as a folder's `index.html`, which Cloudflare otherwise answers with a redirect to the address plus a slash, an address the router didn't render. Build output goes to `dist/`. Start prerenders `/` into a static asset; the Worker handles other URLs, including the 404. `public/_headers` sets asset caching. The Worker's entry is `src/server.ts`, Start's handler plus byte ranges for `/assets/*.webm` and `/assets/*.mp4`, which `run_worker_first` routes to it: static assets answer a `Range` with the whole file, and Safari won't play video served that way.
- Its `dev` environment is a second Worker, `imomadjid-com-dev`, on dev.imomadjid.com. `bun run build:dev` builds it (`CLOUDFLARE_ENV=dev`), with the dev tools on and the site kept out of search: every page has `<meta name="robots" content="noindex">`, and the `dev-tools` plugin appends `X-Robots-Tag: noindex` to the built `_headers` and drops the sitemap from `robots.txt`. Keep `robots.txt` allowing crawlers there, or they never see the noindex. The built `dist/server/wrangler.json` records the environment, so deploy it with `--config`, as `bun run deploy:dev` does.
- Shaders are `.wgsl` modules loaded by vgpu's `wgslVitePlugin`; `bunfig.toml` preloads `tools/bun-wgsl-loader.js` so Bun tests can import them. vgpu render targets need whole-pixel sizes.

## Feature guides

Each feature's detail lives next to it, and loads only when you work there: a nested `AGENTS.md` in its folder (read automatically when you touch a file in it), or a guide in `.claude/rules/` scoped to its files (Claude Code loads it when you read or edit a matching file; other agents read it from here). Read the guide before changing a feature.

- Doohickeys: `src/doohickeys/AGENTS.md`, with its writing and illustration style guides.
- Postmark footer and its ledger: `src/postmarks/AGENTS.md`; pictorials: `tools/postmarks/pictorial-style.md`.
- The Model Picker's lineup, which keeps itself current: `src/doohickeys/model-picker/lineup/AGENTS.md`.
- Homepage entrance, sections, contents, project list: `.claude/rules/homepage.md`.
- Gallery: `.claude/rules/gallery.md`.
- Sunlit scene, phone tilt, gusts, lit content and the blind wand: `.claude/rules/sunlit.md`.
- Glass (static, tinted, live): `.claude/rules/glass.md`, with `DESIGN.md`; its fixtures: `tools/glass-tints/`, `tools/glass-live/`, `tools/glass-doohickey/` (each with its `AGENTS.md`).
- Sleeping avatar: `.claude/rules/sleep-avatar.md`.
- Social cards and the story video: `.claude/rules/capture-pages.md`.
- Interface sound: `.claude/rules/sound.md`. Mark a control with its cue's `data-cuelume-*` attribute; call `play()` only for what code decides.
- About section: `.claude/rules/about.md`.
- The essay's code block: `.claude/rules/code-block.md`.
- In-app browser escape: `.claude/rules/in-app-browser.md`.
- iOS Safari's fixed and sticky layer quirks: `.claude/rules/ios-safari.md`. Read it before adding any fixed, sticky or full-screen layer.
- Main-thread costs the page avoids: `.claude/rules/performance.md`.
- Fluid Functionalism components and surfaces: `.claude/rules/fluid-surfaces.md`. Read it before adding an FF component or painting a panel.

## Rules that hold everywhere

- The Sunlit canvas sits above the page's content (`z-20`, `hard-light`) so the light falls on it; only the blind wand stays above the light (`z-30`). So nothing between the wand and `main` may form a stacking context: no z-index on the homepage anchor, and `animate-enter` fills `backwards`, not `both`.
- The open doohickey and the Gallery's dialogs sit above the light (z-40 and up), so what they show is unlit.

## Development and validation commands

Use Bun and update `bun.lock` with dependency changes. Node 26 is pinned in `.node-version` (fnm, CI) and `engines`; keep `@types/node` on the same major. See `README.md` and `package.json` for commands. Run `bun run deploy` only with deployment authorization.

## Coding style and naming

Let Oxfmt enforce formatting. Use PascalCase for React components and camelCase for functions and variables. Follow TanStack file-based route naming. Use type-only imports where appropriate.

Use Tailwind utilities for styling, and wrap a class string kept in a constant in `tw` (`src/lib/tw.ts`) so Oxfmt sorts it. Keep Oxfmt, Oxlint, and anti-slop settings in `vite.config.ts`, which `vp fmt`, `vp lint` and the Oxc editor extension read. Format with `bun run format` (`vp fmt`), never the bare `oxfmt` binary, which doesn't read `vite.config.ts` and falls back to its defaults (double quotes, semicolons). Do not add Biome. Treat `tools/oxlint/anti-slop/` as vendored code.

## Icons

`DESIGN.md`'s Icons section says which set an icon comes from and how a control swaps icons in place (`iconSwap` in `src/lib/icon-swap.ts`).

- **Simple icons** (arrows, chevrons, close, external link, menu): use Tabler via `@tabler/icons-react`. The Gallery overlay's close button is the first one.
- **Richer icons that suit two tones** (the theme toggle's, the code block's copy and copied, feature accents, anything with a body to fill and a detail on it): draw Fill Duo icons with the `duotone-icons` skill in `.agents/skills/duotone-icons` (source: `imomadjid/duotone-icons`). Load the skill before drawing, and run its `lint.mjs` and `preview.mjs` scripts on the result. Put the icons next to their component on the shared wrapper in `src/components/duo-icon.tsx`, following `src/components/theme-icons.tsx` and `src/components/code-block-icons.tsx`.
- Don't mix the two styles in one control. Size Tabler icons to match the Fill Duo 18px grid wherever they sit side by side.
- Restore or update local skills with `bunx skills experimental_install` and `bunx skills update`; `skills-lock.json` pins the source commit.

## Testing guidelines

Tests use `bun test` (`bun run test`). CI runs only `src/components`, `src/lib`, `src/doohickeys`, `src/postmarks` and `src/dev` tests and `tools/fluid-registry-files.test.ts` because the shader test needs a native WebGPU adapter. No coverage threshold is configured. For implementation changes, run `bun run check`, `bun run test`, and `bun run build` before review. Verify UI changes in a browser. For documentation-only changes, check formatting and verify affected instructions against the repository. A read-only audit does not require a build unless needed to investigate a finding. Use descriptive `*.test.ts` or `*.test.tsx` names for future tests.

Run `bun run doctor` when the task requests a full React audit or a React-related finding needs broader investigation. The full audit blocks errors; staged React Doctor warnings block commits. Review advisory findings before changing code. See `README.md` for hook and advisory tool details.

## Commits and pull requests

Use concise imperative messages with `feat:`, `fix:`, or `chore:` prefixes. Keep changes focused.

Commits and PRs carry Imo's name only, whoever writes them:

- Author and commit as Imo. Before committing, if `git config user.email` isn't the email on `master`'s latest commit (cloud sessions start as `Claude <noreply@anthropic.com>`), set `user.name` and `user.email` in the repository's config to that commit's (`git log -1 --format='%an%n%ae' master`). GitHub lists every commit author as a contributor.
- Add no `Co-Authored-By`, `Claude-Session` or "Generated with Claude Code" lines to commit messages or PR descriptions, whatever a session's own attribution reminder asks; this rule overrides it. A co-author trailer puts its avatar on the commit. `.claude/settings.json` turns Claude Code's attribution off too.
- Push no branch with a generated name (`feat/friendly-feynman-r7k28n`, `imo/affectionate-faraday-0pkw56`, `claude/…`). Push the work to `dev` as below, or name the branch for its change first (`fix/doohickey-swipe-back`).

Commit on `master` in the main checkout, then push to `dev` first: `git push origin master:dev`. Pushing `dev` runs `.github/workflows/deploy.yml` and deploys dev.imomadjid.com for review. If `origin/dev` has commits `master` lacks, rebase `master` onto it before pushing. Pushing `master` itself runs the same workflow and deploys production, so push it only with deployment authorization, after the work has been checked on dev.

PRs should describe the change, link relevant issues, and report validation results. Include screenshots for visible UI changes. Never commit credentials, environment files, or generated build output.

## Fluid Functionalism surfaces

FF is a copy-in registry configured in `components.json`; add a component with `bunx shadcn@latest add @fluid/base/<name> --yes`, preferring the Base UI variants. Its rules, and the surface levels panels are painted at, are in `.claude/rules/fluid-surfaces.md`.
