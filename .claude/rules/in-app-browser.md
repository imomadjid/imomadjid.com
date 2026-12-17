---
paths:
  - "src/components/browser-escape.tsx"
  - "src/lib/in-app-browser*"
  - "src/lib/webgpu-probe.ts"
---

# In-app browsers

How a visitor in a social app's in-app browser is offered their own browser.

- A visitor in a social app's in-app browser is offered their own browser (`BrowserEscape`, `src/components/browser-escape.tsx`, in the root so every page has it). `src/lib/in-app-browser.ts` finds the app by its own user-agent token only (a bare web view or `wv` marker is also every home screen app, and real browsers carry no app token) and picks the escape field reports from late 2026 say works there: on Android an `intent://` hand-off to the default browser (no package), followed on load once a session, but only in apps that parse it (Instagram, Facebook, Threads, Telegram; LINE takes `openExternalBrowser=1`), since in others it replaces the page with an error; on iOS a link to tap (`instagram://extbrowser`, `barcelona://extbrowser` for Threads, `x-safari-https` for LinkedIn, WhatsApp and Telegram, which Meta's apps filter); and for Facebook on iOS, TikTok, X, WeChat and Snapchat, which have no working link, the app's own menu and a copy-link button. A small bar at the foot says so, on a popover surface; dismissing it holds for the session. All of it waits on WebGPU (`webGpuRuns` in `src/lib/webgpu-probe.ts`, asked only in an in-app browser whose bar wasn't dismissed: an adapter that gives a device within 1.5 s): a web view that runs it, as Instagram's from Stories does, plays the Gallery as a browser would, so it is neither redirected nor shown the bar; only one without it, as Instagram's from a DM, is. The escaped address carries `?escaped=1`, so a page an app reopens in its own view doesn't redirect again, and the page strips it. The bar's open and copy buttons carry `data-escape-open`, which `src/postmarks/client.ts` doesn't count as an action, so a visitor leaving for their browser is stamped there rather than twice. Expect the apps to change this with any release; `in-app-browser.test.ts` holds real user agents.
