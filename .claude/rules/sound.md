---
paths:
  - "src/lib/sound.ts"
---

# Interface sound

How cuelume is set up and when code plays a cue itself.

- Interface sound is cuelume in its `press` theme, used as cuelume intends. `startSounds` in `src/lib/sound.ts` (run from `__root.tsx`) sets the theme and calls `bind()`. Mark a control with its cue's `data-cuelume-*` attribute, so it plays as the press goes down and lets go as it lifts: the Gallery's photo tiles carry `data-cuelume-open`, its overlay's close button `data-cuelume-close`, the theme toggle `data-cuelume-toggle`. Call `play()` from `cuelume` only for what code decides: an Escape or backdrop close, the lightbox's steps (`select`, which a key or swipe can send too), the blind wand's gear ticks, and See more's open, a run of three opens 90 ms apart (`playOpenRun`) that cuelume's press theme walks up its own steps, A, C♯ and F♯. Pick each cue by its job from cuelume's "Which cue?" table, and play none on hover. There is no on/off switch: sound is always on. A gesture whose cue plays later, as the wand's ticks do from animation frames, calls `wakeSound()` in the gesture; reduced motion doesn't mute sound. cuelume 0.2.9 is vendored as `vendor/cuelume-0.2.9.tgz`, built with `npm pack` from its `v0.2.9` tag, because npm has only 0.2.8, which holds the audio device open and doesn't recover after a Safari lock; switch to the npm release once 0.2.9 is published.
