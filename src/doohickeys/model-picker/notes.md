# Model Picker: development notes

Material for the writing, gathered while building: the decisions, the reasons behind them, the
cases that needed handling and anything surprising found along the way. It is not the doohickey's
text, and nothing here is in Imo's voice. Add to it as development goes on, newest findings in the
section they belong to.

It was the Better Model Picker, then the Trackpad-first Model Picker ("lets rename everything here
to 'Trackpad-first Model Picker'"), whose wheels are built around a trackpad's push and momentum
(the heavy hold, the click on to each row, the lean), where "Better" only made a claim. Imo then
renamed it again, folder, id and address too: "rename everything to just Model Picker".

## The drawing

- The composer is no one app's. It is the common shape of the apps that keep the model picker in
  the composer, measured off Mobbin's web captures of Claude, Perplexity, Langdock, Plane, Notion,
  Cursor, v0 and Gemini. They measure 610 to 675 px wide and 110 to 116 px tall with one line of
  text, with 28 to 32 px buttons about 12 px in from the sides and foot. All but Gemini put the
  picker just left of the send button.
- All the text is set in Allo, the site's font, rather than system-ui. At the same time the picker
  lost its chevron and narrowed to its content.
- The picker stands in the middle of the card and the composer runs off to the left, fading out.
- Gemini's mark is its 2025 four-colour spark, from Wikimedia Commons, kept as an image file; the
  OpenAI and Claude marks are paths.

## Opening it

- **Hover opens it.** A mouse or pen over the pill opens it and leaving closes it. A tap or a key
  (Enter, Space) toggles it instead, since neither can hover. A tap outside or Escape closes it,
  and the open doohickey ignores an Escape the popover already took.
- **No sound on open or close.** cuelume's open and close cues were there first and were taken out
  on purpose.
- **One box grows, then slides.** It grows from the pill's own bottom edge and, part of the way
  through, slides down so the popover ends up centred on the pill, both landing together. The
  timing took several rounds:
  - first `.smooth` (0.5 s), sliding from half way on a spring half as long;
  - then from a quarter in, on a spring three quarters as long;
  - then 35%, then 33%;
  - now a 0.35 s no-bounce spring, sliding from 30% in on a spring 70% as long.
- **Laid out open, scaled down closed.** The logo and text are laid out at twice the size and
  scaled down by half in the pill, so they're sharp once open.
- **A pill, open and closed.** The popover fits its content with 24 px all round (16 px at first,
  then given more room). It was a rounded box with 20 px corners, deliberately not a pill, until
  Imo asked for the open popover to be a pill too, so now it keeps the closed picker's shape as it
  grows. The pill's round ends cut into the corners where the rows above and below peek in, so the
  drum's canvas moved out of the content into its own layer over the glass, clipped to the pill
  and scaled as the content is; the neighbouring logos are cut along the curve rather than
  crossing the outline.

## The glass, and two backdrop roots

The popover is the site's static glass, as the Pseudo Glass hero's controls are. Two things broke
its frost, and both come down to the same rule: an element's backdrop filter only sees as far back
as its backdrop root.

- **Fading the popover in.** Below full opacity an element becomes a backdrop root, so fading the
  glass element itself left the frost clear until the very end of the fade. It fades its own two
  layers (`::before`, `::after`) through a CSS variable (`--open`) instead, and the element stays
  opaque.
- **The open card's clip.** The open card's clip-path makes the card the frost's backdrop root, so
  the frost saw only the card's 4% fill and the outlines. Counterintuitively, it blurred the
  outlines to next to nothing in the frost and left them sharp through the glass. The fix is to
  give it a wall: as the picker opens, an opaque copy of the card's colour fades in behind the
  drawing (`cardOnWall`), and the glass frosts as the Photos figure's does.

## The data

Every lab's lineup was read from its own docs in December 2026, not from search snippets, which
disagreed with each other. Google's model docs had moved from ai.google.dev to aistudio.google.com.

- **Linked all the way down:** lab, then tier, then version, then effort. Each lab has its own
  tiers, each tier its own versions, and each version its own effort levels and default.
- **Claude's order** follows Anthropic's docs: Fable, Mythos, Opus, Sonnet, Haiku. The first
  drawing had Mythos on top.
- **Grok has no tiers** (Imo: "is it possible to also add grok?"), so its name stands as its one
  tier, whose wheel can only bump, and the pill reads "Grok 4.7". Grok 4.20 is left out: its variants
  are one with reasoning, one without, and one whose effort sets how many agents work.
- **Names follow each lab.** OpenAI and Google put the version first ("GPT-6.3 Astra", "Gemini 3.8
  Flash"), Anthropic the tier ("Opus 5.5"). So the tier and version columns swap places when the
  lab changes.
- **Gemini has six tiers.** Gemini 4 brought new tier names (Carbon, Neon, Hydrogen), with one
  version each, so their version wheel can only bump. The older lines keep Pro, Flash and
  Flash-Lite with real version lists. Gemini 4 Argon is deprecated and now routes to Carbon.
- **OpenAI's gaps.** OpenAI's docs give no default effort for Astra 6.2, Astra 6 or Sol 6.2. These
  take OpenRouter's, Medium, which is also the default on every OpenAI page that states one. Astra
  6.2's levels, which its page doesn't list, are models.dev's, Low to Max like its siblings.
- **Left out:**
  - everything deprecated: Opus 4.5 (retiring 22 January 2027), Mythos Preview and Gemini 4 Argon;
  - OpenAI's untiered GPT-5.x (5.5, 5.4, 5.2 and their Pro and mini variants), which have no tier to
    file them under;
  - Gemini 2.5 Flash-Lite, still served but marked not for new projects.
- **The lowest levels** read "None" (OpenAI's `none`) and "Minimal" (Gemini's `minimal`), the API
  values capitalised like the rest.
- **Changing lab** goes back to that lab's last pick. The first time, it goes to the model the lab
  itself tells you to start with:
  - Anthropic: Opus 5.6, from its models overview (Opus 5.5 until 5.6 came out on 21 December 2026);
  - xAI: Grok 4.7, from its models page;
  - Google: Gemini 4 Hydrogen, from its quickstart and its Choosing a model page. Imo's prompt: "I
    don't think Google defaults to 3.8 anymore";
  - OpenAI: GPT-6.3 Astra. OpenAI advertises two starting points: its models page says to use
    Astra "if you're unsure where to start", and its model-selection guide says to start most API
    work on GPT-6.2 Sol at Medium. Astra was chosen, as the same kind of line Anthropic uses.
- **The first pill** changed from "Opus 5.5, High" to "Opus 5.5, Medium", Opus 5.5's documented
  default, so every lab starts the same way: its advertised model at its own default. It is now "Opus 5.6,
  Medium".
- **The lists keep themselves current** (Imo: "why not a simple dynamic data fetch/cache system so its
  always updated", "not relying on me or like hard coding values"): the Worker reads the labs' docs
  twice a day and the page takes up what it finds (`lineup/AGENTS.md`). A daily GitHub check that
  opened a PR came first and lasted a day, as a PR waits for a person. The page is still prerendered
  on a fixed first pick, and a first visit sees the pill change once if Claude's starting model has
  moved on since the last deploy.
- **Gemini Helium has no version** (Imo: "id still like to include gemini"), so its version wheel
  shows nothing, as Haiku 4.5's effort wheel does. It is Google's starting model now, in Hydrogen's
  place.
- **A kept pick is kept by name**, not by its places in the lists: Opus 5.6 joining at the top
  would have turned a kept Opus 5 into Opus 5.5.
- **Changing tier** jumps to its newest version.
- **Effort** stays if the new model has it, otherwise it goes to that model's default.
- **The wheels after one change only once it knows where it will land**, not on every row it
  passes on the way.
- **Haiku 4.5 has no effort setting.** The effort column shrinks away, and the pill and popover
  narrow with it. A dash or dropping the model were the alternatives.

## Fitting the pill

- The pill was a fixed 142 px. Now it fits the picked model, and the popover fits its content.
- Its right edge stays 8 px from the send button, so a longer name grows it leftward. The drawing
  keeps its centre where it started, so the composer doesn't slide as the pill changes width.
- The first paint uses a width measured in Chromium for Opus 5.6 Medium (258.1 pt of open
  content), until the font has loaded and the real width is measured.
- **Each open column is as wide as its picked row.** A longer row turning through is cut at the
  column's edge, fading out over the 0.75 em before it, never an ellipsis. Only the rows that
  actually overflow get the fade (measured), and the fade is as strong as the overflow: none for a
  row that just fits, full for one cut by 0.75 em or more. At first it was all or nothing, so once
  the width followed the turn there was a moment (Imo caught it on the dev site) where the column
  had all but reached the longer name's width while the fade still hid its whole end at full
  strength, then vanished at once. Weakening the fade with the overflow was the first fix, and it
  was wrong: a row cut by less than 0.75 em (Sonnet peeking over Haiku) no longer faded to nothing
  at the cut, so its last letter ended in a hard edge (Imo caught that too). Now the fade always
  reaches nothing exactly at the cut and is as long as the overflow, up to 0.75 em, so it shortens
  away as the column catches up and never leaves a hard edge. The alternative was every column as wide as its widest
  row: nothing cut, but gaps beside short words ("High" in a column sized for "Extra high").
- **The width follows the turn** (Imo, after trying it): at first a column, the popover and the
  pill only changed width once a wheel had landed, so a longer row rolled in cut and was uncovered
  afterwards. Now a wheel's width goes from one row's width to the next's as it turns between
  them, row by row with the scroll, no spring of its own: turning toward a longer name widens
  everything as if the cut were being taken off, and turning toward a shorter one narrows it,
  cutting the name being left a little more as it goes. The scroll's own landing spring then
  settles it. A list that changes under a wheel (a new tier's versions) brings its width in on the
  picker's 0.35 s spring.
- **The wheel under the pointer stays put** (Imo: "lock the origin of the width animation ... so
  i can always scroll without moving my mouse"). Centred on the pill, the popover moved every
  wheel whenever the content's width changed, so after a few rows the pointer was over the
  neighbouring wheel and had to chase the one it was turning. Now a scroll keeps the point of its
  wheel under the pointer where it is, and the content grows and shrinks around that point. First
  it kept the wheel's left edge, where its rows start; Imo asked for the point under the pointer
  instead: with the pointer in a wheel's middle it grows both ways alike, and a quarter of the way
  across, the new row's quarter mark lands under the pointer. The popover slides across by
  however much that takes (`shift`), through the wheels after it turning to match and a lab's
  columns swapping too. Each scroll keeps the point it starts on, from where the popover is then,
  so moving to another wheel never jumps. The popover stays where it slid while open and slides
  home onto the pill as it closes, on the closing spring. A scroll also stays on the wheel it
  started on until it lands (60 ms with no event), though the pointer ends up over another as its
  wheel narrows.

## Turning the wheels

Input is scroll and trackpad only: no drag, no clicking rows, no arrow keys. The aim was for it to
feel physical: real springs and elasticity.

- **1:1, at first.** A two-finger scroll moved the wheel exactly as far as the fingers moved,
  macOS's momentum included. Replaced by the ratchet below.
- **When does a scroll stop?** Browsers never say. After 60 ms with no event the wheel lands. The
  site's carousel waits 150 ms, but there that only decides where a gesture goes; here it is how
  long the wheel stands still, and 150 ms showed as a stall before the snap. Events come every
  frame while fingers move or momentum runs, so 60 ms is a real pause. An event after it just
  catches the landing wheel.
- **Landing with the scroll's speed** (before the ratchet). The speed is measured over the last 100 ms of wall-clock
  time, pauses included. So a finger that stops dead hands over almost no speed, and a coasting
  flick hands over its real speed. The landing aims at the row the speed would carry it to in
  0.05 s, about how far a no-bounce spring travels on its starting speed, so a wheel still coasting
  never turns back.
- **The springs** are Apple's, in SwiftUI terms:
  - notches, and wheels rolling on their own: `.snappy` (0.5 s, damping 0.85) at first. It
    overshoots by under 1%, which is the give of a detent. A scroll's landing was on it too, until
    the ratchet's quicker spring took over (above). Now `.smooth`, as no spring-back is left
    (below);
  - springing back from a stretch: `.smooth` (no bounce), as iOS's scroll views don't overshoot on
    the way back.
- **The rubber band** (since replaced by a bump, see _A bump, not a band_ below) was
  UIScrollView's curve, (1 − 1/(x·0.55/d + 1))·d, with d one row: the harder you pull, the less it
  gives, and it never passes a row. The wheel kept the raw pull underneath, so reversing
  unstretched exactly as it stretched.
- **Momentum past the end.** Followed faithfully, the momentum running past an end held the wheel
  stretched for half a second. Once the wheel is past the end and the deltas have shrunk four times
  in a row (a finger's own deltas rarely do), it lets go and springs back with the current speed,
  ignoring the rest of that dying tail. A reversal or a bigger delta (fingers pushing again) is
  followed again.
- **Mouse wheels with notches** step one row a notch, on the landing spring, and quick notches
  stack. A notch past an end gives a small elastic bump. Telling a notch from a trackpad:
  - Firefox reports a mouse wheel in lines;
  - Chromium and Safari on Windows and Linux report big deltas in multiples of 120;
  - a Mac reports a mouse wheel in small accelerated pixels that look like a trackpad's, so there it
    is followed 1:1 and lands like a scroll;
  - it's decided by a gesture's first event, since a trackpad's start small.
- **Caught mid-turn.** A scroll during a landing or a bounce takes the wheel from wherever it shows.
- **The page stays put.** The listener isn't passive, so neither the page nor the doohickey's own
  scroller moves under a scroll over the picker. Pinch-zoom (a wheel event with Ctrl) passes
  through.
- **A ratchet** (Imo: "make it seem heavier when first trying to actually scroll the wheel from
  its currently selected position", then "once it reaches a certain threshold it will spring to
  the next position", then "generally we should be more like snapping to each row"). Three steps:
  - a heavy start: from rest the wheel moved 30% as far as the scroll at first, easing to 1:1
    within a third of a row. Heavier, but nothing let go;
  - a catch on the resting row: the scroll pulls the wheel off as a rubber band gives, and at 0.4
    row of scroll it springs on to the next row by itself, then follows 1:1;
  - a catch on every row, kept: the wheel is always caught on a row. The scroll pulls it off as a
    rubber band gives (UIScrollView's curve with a reach of a quarter row, so at most 0.25 row,
    about 0.14 at the catch's limit), and once the scroll has gone 0.6 row from it the catch lets go
    and the wheel snaps on to the next row, which catches it 0.4 row of scroll behind. So each row
    takes a row of scroll, and going back takes as much as going on: with the catch at half a
    row, a hand resting near it would flicker between two rows. The wheel springs after where that
    puts it on a quick spring, at first with a little give (0.3 s, bounce 0.2): a slow scroll
    clicked row by row, each click overshooting a touch and seating, and a fast one blurred into a
    smooth roll. The overshoot went with every other spring-back (below).
    When the scroll stops the wheel lands on the row it's caught on, on the same spring, with the
    speed it has. That replaced landing with the scroll's speed and aiming ahead of it (below),
    on the thought that the catches made it unneeded, momentum keeping them going until it died.
    Measured, they didn't (see "The settle, reviewed").
  - past an end, where no row comes next, the rubber band is UIScrollView's as before.
- **Travel** (Imo: "a tiny movement of my scrolling of my trackpad will easily flick to the next
  row ... more like effort, more distance in order to actually move to the next row"). The word
  for it is travel: how much input one step takes, a detent's travel on a physical dial, or the
  inverse of a scroll's sensitivity (gain). The breakaway, how hard the catch holds before it lets
  go, is the other half. The ratchet had the breakaway but kept the old 1:1 travel, a row of scroll
  a row (a row and its gap are about 50 px on screen at the page's width), and its catch let go at
  60% of that, about 30 px: a light flick of a trackpad, with macOS's momentum, ran past that. Now
  a row takes two rows' height of scroll (`travel`), so the catch lets go at about 60 px (measured
  in Chromium: 52 px of scroll held, 70 px stepped). The rubber band at the ends and reduced motion's
  steps count in the same travel; a notched mouse wheel still steps a row a notch.
- **Tuned in DialKit.** The ratchet's settings are DialKit's "Model picker wheels" panel on the dev
  tools (dev server and dev.imomadjid.com): travel, where the catch lets go (`breakaway`, a share of
  the travel, 0.52 to 0.95 so going back always takes more than half), the most the wheel strains
  off its row (`pull`; 0 makes it wait, then snap), how far it moves at first (`give`), and the
  spring it follows and lands on (`snap`), and later the spring a flick's momentum coasts on
  (`coast`). These are the ones that change the feel; the end's rubber
  band, the 60 ms stop and the notch spring stay fixed. The panel's config, `ratchetDials` in
  `wheel-physics.ts`, is also where production reads its values, so there is one place they're
  set, and DialKit 3's Save (its Vite plugin, on the dev server only) writes tuned values straight
  back into it. DialKit went from 2.2.1 to 3.0.1 for that: 3 dropped motion as a peer and added
  Save; the panels' API this site uses didn't change. The spring is Motion's own, as DialKit's time
  mode shows it, 0.25 s (Apple's response 0.3), with a bounce of 0.2 until it went (next).
- **DialKit out again** (Imo: "why does it seem interacting with it now uses up huge parts of my
  gpu", then "dont use dialkit here anymore for the picker"). DialKit 3 keeps a thumbnail of each
  panel's version, and takes it 900 ms after a panel mounts, switches version or settles from an
  edit, by rasterizing the whole page: it clones the DOM with every element's computed style and
  reads back every canvas (21 here, the Sunlit scene's and the drum's among them). The picker's
  panel is gone, and its settings are plain constants again (`ratchet` in `wheel-physics.ts`).
  Measured in Chromium against the build before DialKit and the settle work, nothing in the picker
  itself got heavier: no canvas draws at rest either way, and a scroll's drum drew about 13,000
  2D canvas calls a second against 20,000 before. The page's other DialKit panel still takes its
  one snapshot on load (dev tools only). Headless Chromium here has no GPU, so the GPU's own load
  (the Sunlit scene's WebGPU, the glass) isn't in these numbers.
- **No spring-back** (Imo: "remove that entirely", of the little overshoot and spring back as a
  wheel comes to rest). Two things could carry a wheel past its row. The springs' bounce: the
  ratchet's 0.2, and `.snappy`'s under 1% on notches and rolls; at first both went to none
  (`.smooth`, and the ratchet's at bounce 0), and then came back in part (next). And the speed a
  landing carries in: a no-bounce spring still sails past if it arrives fast enough. Simulated in
  Motion's own spring, a flick landing a few hundredths of a row short at 30 rows/s passed its row
  by half a row on the ratchet's spring, and by most of a row on `.smooth`, before coming back.
  So every landing, follow and roll carries at most the speed the spring can stop from in the
  distance left (`seated`): a critically damped spring, x = (x0 + (v0 + ω·x0)·t)·e^(−ω·t), never
  crosses its row while its speed toward it is at most ω·x0. Speed away from the row it keeps, as
  that goes out and comes back without crossing, so a notch's bump past an end is as it was. The
  cap only takes what would carry it past: a wheel following a steady scroll lags it by twice the
  speed over ω, so it moves at half the speed the cap allows, and a slow landing is far under it. A
  test runs Motion's spring over 41 starting points and 121 speeds and none passes its row by more
  than its bounce's share.
- **The settle, reviewed** (Imo: "still have like a bit of ... elastic ... so that it does feel
  tactile and like magnetic ... snappy ... But the main issue ... the settling animation, there's
  something off about it"; and asked for a fresh animation review). A reviewer sampled the wheel
  every frame in Chromium under synthetic trackpad gestures (drags, nudges, flicks with a dying
  momentum, reversals, pauses) and found what was off. The magnetic part is the catch, and it
  stays; what changed is how the wheel gets to rest:
  - _The momentum tail._ Every delta of a dying momentum kept the catches going, so after a flick
    the wheel rolled on, hung strained off a row at under half a row a second for about 130 ms, then
    a late catch let go on a 1.3 px delta and left it 0.11 row short of the next row for 250 ms
    until the scroll ended and it seated: 1.3 to 1.7 s from the flick to rest, in stages. Now a run
    of four deltas that each come smaller is taken for the momentum: the rest of it is projected
    (each delta r times the last, so d·r/(1 − r) to come, r the middle of the last three ratios,
    at most 0.97), the ratchet picks the row that would have caught it, and the wheel coasts there
    at once with its speed (a 0.3 s spring, no bounce, `coast`), the pick changing then, not a
    second later; what's left of the momentum is ignored unless a bigger delta catches it again.
    Measured after, the same flicks seat (within 0.002 row) in 0.60 to 0.70 s, against 1.3 to
    1.7 s, with no stalls or reversals, and a flick on the tier wheel picks at 477 ms, not about
    1.6 s. The
    "aiming ahead" this restores in a new form was dropped for the ratchet (above).
  - _The seat._ A critically damped spring takes as long to close 0.07 row as a whole row, so at
    0.25 s each click and each return from the strain drifted in over 260 to 400 ms, which read as
    elastic. The snap is now 0.15 s with a bounce of 0.1: 128 ms to seat, 168 ms to click a row, and
    with `seated` it passes its row by half a pixel at most. That bit of bounce is the tactile part
    Imo asked to keep.
  - _The click_ played as the wheel showed the next row, about 95 ms after the catch had let go.
    Now it plays as the catch lets go (`onStep`), and the row then showing stays quiet.
  - _A pause_ of more than 60 ms in a slow drag (or a stalled frame) made the next delta a new
    scroll, caught on the nearest row with the pull the strain showed taken as none: 90 px of
    slow scroll never stepped a row, and a pause mid-snap caught the wheel back on the row it was
    leaving and flipped the pick back. Now a wheel caught within a row of where it was landing stays
    caught on that row: with the pull it had, if the scroll comes back within 250 ms
    (`pauseKeeps`), as the quicker seat takes most of the strain back within an 83 ms pause and
    the slow drag still never stepped; after that, with the pull its strain shows (`unheld`, the
    inverse of `held`). Measured after: the slow drag steps a row, and the pause mid-snap carries
    on to the next row.
  - _A late second move._ The wheel counted as at rest only once Motion's spring did, about 200 ms
    after it visibly stopped, and then the picked line flattened and its neighbours faded, a second
    move after the first. Now it's at rest once it shows its row, within 0.02 row, as a roll
    already was.
  - _Rolls, notches and the swap_ went back to `.snappy`: on `.smooth` a one-row roll took 674 ms
    to settle against 382 ms, and from rest `.snappy` passes by a third of a pixel. The spring-back
    Imo saw was the carried speed and the slow seat, not this.
  - _The ends._ Letting a momentum go past an end braked from 3.6 to 0.8 rows a second in a frame
    and crawled the last 0.11 row over 430 ms on `land`'s capped speed. A momentum now coasts to the
    end row like any other, and only a wheel already stretched past it springs back on `land`.
- **Reduced motion:** the wheel jumps a row each time the scroll has moved a row's height. No band,
  no springs, and the drum never bends.
- **A plain scroll snap instead** (Imo: "can you push the wheel snap like from the ground up to
  be like a simple motion scroll snap approach. or is it already simple? or are we
  overengineering it?"). It was overengineered: most of the ratchet's 523 lines patched what the
  catch itself caused. A spring chased every delta, so its landing speed needed a cap (`seated`);
  the catch held the wheel off its row through a momentum's long tail, so momentum had to be
  recognised and let go early (`coastFrom`); and a slow drag's pull leaked away in each pause, so
  the pause needed its own rule. Now the scroll moves the wheel straight along, two rows' height a
  row as before, and once it stops the wheel springs to a row, as the iOS picker and CSS scroll
  snap do. What's lost is the catch while scrolling, the magnetic feel: a row takes hold only once
  the scroll stops. Two rules stay. A scroll that stops between rows lands on the way it was going
  once it's 0.3 past a row (`onward`), since landing on the nearest sprang back half the time,
  which Imo had asked to be rid of. And a scroll back within 250 ms carries on from where it had
  taken the wheel (`pauseKeeps`): 3 px every 83 ms, as a slow turn of a Mac mouse wheel sends,
  otherwise landed back on its row in each pause and never moved. Measured in Chromium with
  trackpad-like deltas, every gesture seated within 0.35 s of its last event, without passing its
  row. A light flick's momentum now runs its whole tail, up to 2.6 s of tiny deltas, which the
  wheel follows as a slow drift before it seats; the ratchet cut that short. The tick plays as each
  row comes to the middle.
  - _The ends again_ (Imo, with a recording: "i quickly flicked scrolled but why is the bounce
    back so long?"). The plain snap dropped the ratchet's early let-go, so a flick past the last
    row held the wheel stretched over the empty end until its momentum ran out, 2.4 s in
    Chromium. Past an end, three shrinking deltas in a row are now taken as the momentum dying:
    the wheel springs back at once and the rest of that tail is ignored, so it seats about 0.35 s
    after passing the end. A delta the other way, or a bigger one, catches it again, from where it
    shows. One shrinking delta wasn't enough: a slow finger drag held past the end, its deltas
    wobbling between 2 and 4 px, sprang back and was caught again, a visible shiver. Three leave
    room for a wobble of two (`wheel-turner.test.ts`), and never did it.
  - _A bump, not a band_ (Imo, with a second recording: "can you check the motion docs? go for
    the simplest approach. here in this recording i simply flicked and then like i didnt do
    anything else and theres some weird stuff"). A flick up past Low shivered at the end four or
    five times over 3 s: a real momentum's deltas don't shrink evenly, so each slightly bigger
    one counted as fingers pushing again, caught the wheel and stretched it out, and the next
    three smaller ones let it go again. Guessing momentum from deltas was the mistake. Motion's
    inertia has the simple answer: it doesn't stretch past its `min` and `max`, it bumps against
    them, a spring with the speed it hit at. So a scroll that reaches past an end now stops at the
    end row and bumps out a little way and back, as a notch already did (4 rows a second, on
    `.snappy`), and the rest of that scroll that way does nothing; a scroll back catches the
    wheel. The rubber band went with it, 40 lines. Measured in Chromium with a momentum whose
    deltas wobble by 20%, every flick into an end goes out 0.13 row and comes back once, seated
    about 0.35 s after it got there. What's lost is the give under a finger held against the end:
    it bumps once and stays put, as a scroll that ignores the trackpad's momentum would have to.
- **The browser's own scroll snap** (Imo: "make a subagent redo it so it doesnt need a whole
  physics file and just start from scratch as a standard motion scroll snap? i feel scroll snap is
  super simple actually or am i wrong"). He wasn't wrong. Each wheel's DOM row now holds an unseen
  native scroller over its column (`WheelScroller`, hero.tsx), `scroll-snap-type: y mandatory`,
  one snap point tall, its snap points two rows' pitch apart (so a row still takes two rows'
  height of scroll), and the wheel's position is just its scroll in snap points. Everything the
  hand-made snap did, and kept getting wrong, is the browser's now: following the trackpad and its
  momentum, a mouse wheel's notches, the snap once a scroll ends, stopping at an end without
  scrolling the page (`overscroll-behavior: contain`), and keeping a scroll on the wheel it
  started on (scroll latching). `wheel-physics.ts` went, 344 lines, and its two tests, 100 more;
  `picker-wheels.ts` gained about 50 and the hero a scroller component. What's left of our own:
  a wheel turns from its scroller's first scroll event to `scrollend` (with a 120 ms quiet-time
  fallback where there's none), and a wheel that rolls to a pick on its own has its scroller put
  on the new row at once, its scroll event ignored, so the next scroll starts there. What's lost:
  the snap's timing and feel, and what an end does, are the browser's and can't be tuned (no
  `onward` bias, no 0.25 s spring, no bump), and they differ between Chrome and Safari; a
  scroll caught mid-roll jumps to the row the roll was going to, where the scroller already is.
  A finger on a touch screen now turns the wheels too.
  - _Give at the ends_ (Imo: "can it have like "elasticity" like i can scroll a bit over and like
    "snap back""). The browser's own bounce at an end, where there is one (Safari on a Mac),
    happens on the unseen scroller: its scroll never leaves its range, so the drum, following it,
    showed none. Now each scroller has a snap point's worth of empty scroll before its first row
    and after its last, with no snap point in it (`endSlack`): a scroll runs on into it and the
    mandatory snap pulls it back to the end row once it ends. The wheel shows the slack through an
    ease-out (`shownAt`), moving with the scroll at first and stiffening to a stop half a row out,
    so it gives like a rubber band. Measured in Chromium with mouse wheel scrolls: a push well
    past an end holds at half a row while it pushes and is back on the end row about half a
    second after it stops; a small push past the first row went 0.24 row out and was back in 270
    ms. A trackpad flick's momentum couldn't be tried there: browsers that aim a flick at a snap
    point as it starts would land it on the end row rather than run it into the slack, but whether
    they do here wants a real trackpad. We considered `proximity` snapping and kept `mandatory`: a
    picker has to rest on a row, and with `proximity` we'd have had to land it ourselves.
  - _A bounce off the ends_ (Imo, with a recording of a small flick past Haiku and a long one:
    "can it always be the quick rebound/spring of the first one instead of the long delayed one.
    im fine with going back to motion though btw"). The small flick sprang back in about a
    quarter of a second; the long one held out past the end for about 0.7 s, as the browser snaps
    only once a scroll, its momentum included, has ended. So the ends are Motion's now, and the
    rest stays the browser's. A scroll that reaches past an end bounces off it: the wheel stops
    following its scroller, springs out with the speed it hit at (from the scroll's last two
    events; Motion's `getVelocity` read 0 when frames came slowly), capped at 10 rows a second
    (`bounceSpeed`, about a third of a row out on `.snappy`), and back, and its turn ends there.
    What's left of the scroll runs out unseen in the slack, the snap brings the scroller back to
    the end row, and the wheel follows again once a scroll comes back in among the rows; a new
    scroll after that bounces again. The ease-out of the slack (`shownAt`) went. Measured in
    Chromium with mouse wheel scrolls: a push past an end that went on for 2.6 s bounced a third
    of a row out and was back on the end row, its turn over, 0.37 s after it got there; a slow
    drag into the end bounced 0.16 row; a scroll back after a bounce turned the wheel from the end
    row. A trackpad's momentum still wants trying on one.
  - _Elastic ends_ (Imo: "For dragging, there's like a nice drag constraint whenever trying to
    drag beyond basically beyond the edge ... Is it possible to have like the nice elasticity like
    in the drag constraints while like trying to, you know, scroll past the edge while still not
    being that sort of weird pause thing?"). At an end the wheel gave nothing under a push, only
    a bounce as a scroll arrived. A drag knows when the finger lifts, so Motion's constraints can
    follow it elastically and spring back on release; a scroll doesn't, since a trackpad's
    momentum comes as more scroll events, and both answers to that so far went wrong (waiting for
    the scroll's end paused, guessing the momentum shivered). So the stretch is a push that wears
    off all the while: what the scroll pushes into the slack (`endSlack`, now two snap points)
    adds up and eases toward nothing over 0.3 s, started again at each push (`wearOff`), shown
    through UIScrollView's rubber band up to half a row (`stretched`). A steady push holds it
    out, more the faster it comes; as the pushes stop or die away it eases back on its own and
    the turn ends, with the rest of that scroll in the slack ignored; and nothing switches state
    while it does, so a wobbly momentum can't make it shiver. A scroll back puts the scroller on
    the end row at once, so a deep slack leaves no dead stretch to scroll back through. In
    Chromium a flick into an end stretched it 0.1 to 0.2 row and it was back about 0.4 s later,
    and a scroll back right after turned the wheel from the end row. A held push couldn't be
    tried there: Chrome moves a mouse wheel's notches from snap point to snap point, so they
    don't go into the slack; a trackpad's scroll does.
  - _Testing it_ (Imo: "can you test this?", of "if I'm on Haiku and there's nothing under it,
    but I still try to scroll down"). Chrome's own synthesized scroll gestures
    (`Input.synthesizeScrollGesture`, smooth pixel scrolls like a trackpad's) did push into the
    slack, and showed three faults. A slow push, 150 px at 200 px/s, stretched the wheel half a
    pixel and gave up: its events came sparsely, and an ease-out started again at each one wore
    it away before the next. So the push now wears off every frame with a time constant (0.25 s,
    0.1 s once no push has come for 200 ms), and holds about as far as it pushes in that time.
    Then, as the gesture ended, Chrome moved the scroller back in among the rows by itself, 0.04
    to 0.3 of a snap point, and the wheel, taking it for a scroll back, dropped the stretch in a
    frame or slid up to 0.3 row back past Haiku; and the snap bringing a scroller back from deep
    in the slack, caught the same way, pulled the wheel a row back. Now each push puts the
    scroller back on the end row at once, so it's never deep in the slack, and while the wheel
    shows an end row an inward move with no wheel event or touch that way in the last 120 ms is
    the browser's, and the scroller goes back on the end row; a real scroll back follows at once,
    the stretch wearing off over it. Measured after: a slow push held the wheel 0.17 row past
    Haiku while it pushed and eased back in about half a second; a fast one stretched it 0.35
    row; scrolling back up right after a push went straight on to Opus; no dips below the end
    row. Synthesized touch gestures didn't reach the wheels' scrollers at all, untried further.
  - _Pushes from wheel events_ (Imo: "ok try it", of taking the pushes from the input rather than
    fighting the browser). The slack went, and with it putting the scroller back on the end row at
    each push and the 120 ms windows that guessed whether a move back in was the person's or the
    browser settling: about 60 lines. The scroller now stops dead at its ends
    (`overscroll-none`), and a wheel event there, the way it can't go, pushes the wheel past the
    end by as far as it would have scrolled, at most two snap points an event (`pushMost`), on
    the same wear-off and rubber band. Once a push has worn off, the rest of its scroll pushes no
    more until it pauses 200 ms or turns back. Measured in Chromium: a smooth push (25 events of
    12 px) held the wheel 7.6 px past Haiku and eased back to the row exactly; a decaying
    momentum tail rose to 11 px and settled with no second bump; a scroll back right after went
    on to Sonnet. Two things changed. A mouse wheel's notch at an end now stretches, about 11 px
    in one frame and back over a quarter second, where Chrome's snap had kept notches out of the
    slack. And a touch, which sends no wheel events, gets the platform's own overscroll at the
    ends (`overscroll-contain` for a coarse pointer), untried on a phone.
  - _A bounce, as macOS does_ (Imo: "this is a simple hard flick down on my trackpad can you see
    how its taking so long", with a screen recording). From Haiku, a hard flick held the wheel
    out about 0.4 s and crept back over 1.5 s more, 1.95 s in all: every momentum event topped the
    stretch up, so it lasted as long as the momentum. WebKit and Chrome on macOS ignore the rest of
    a momentum scroll once it reaches an end and bounce from its speed there (WebKit's
    ScrollingEffectsController, Chrome's elastic_overscroll_controller_exponential.cc). A wheel
    event has no phase, so the wheel reads one from the stream: deltas that hold up are fingers,
    and push through the rubber band as before; three in a row that don't grow, well under the
    stream's biggest, are momentum, and bounce, the rest of the stream ignored, through a stall
    too unless it comes back harder. A lone event, a notch, bounces. The bounce is Chrome's curve,
    (x0 + 0.31 v t) e^(-12.5 t), v in rows a second. Measured in Chromium with synthesized
    wheels: a notch eased out 4.5 px by 90 ms and was back by 0.33 s; a steady push held 6 to 7 px
    and sprang back in 0.2 s once it stopped; a flick at Haiku peaked at 15 px and was still by
    0.87 s; a flick from Opus turned to Haiku, bounced 13 px and was still by 0.83 s.
  - _Pushing at an edge again_ (Imo: "when I'm at that top or bottom and I try to keep going out
    of the edge, it doesn't do anything, right? Is that intentional?"). It wasn't. Three events
    in a row that didn't grow, under 0.85 of the biggest, took a finger's push for momentum: a
    push wobbles (5, 7, 6, 5), so within 50 ms it bounced 3.5 px and ignored the rest. Momentum
    fades smoothly event after event, so it now takes five in a row that haven't grown, down to
    under 0.75 of the biggest (`fadeRun`, `fadeTo`). A wobbly push of 24 events held the wheel
    out for its whole length and sprang back as it eased off; the notch, a steady push and both
    flicks measured as before.
    On Imo's MacBook Pro it still didn't: there a slow push comes as events of a few pixels some
    30 ms apart, and a push that hadn't yet stretched a third of a pixel was settled at once, every
    event, so it never built up. Now only a bounce settles; a push holds while it comes and
    bounces once it stops.
  - _Flicking again and again_ (Imo, flicking at an end on a trackpad: "it's extremely
    inconsistent… It doesn't flick. It doesn't go down… I can do it here, I can't do it here").
    A flick that bounced ignored the rest of its scroll, and a scroll only ended after 120 ms
    without an event. A Mac's momentum runs on for a second or two, so the next flick often
    started inside the last one's tail, or within 120 ms of it, and was ignored whole. Momentum
    only fades, so two events in a row that each grow by a tenth now count as a new flick: it
    pushes and bounces on its own fade. Three flicks with 60 ms between them bounced once
    before and three times now; so did three chained with no pause.
  - _Three small things in the same recording_, found frame by frame:
    - _A pop at the end of every bounce._ A stretch under 0.02 row counted as over, and the last
      0.8 pt went in one frame. It now settles under 0.002 (`pushOver`): a 0.08 pt step, about
      0.18 s later.
    - _A hitch after the peak._ The bounce eases its stretch through a tanh, so starting it from
      the stretch itself dropped 1.1 pt the frame a push handed over. It now starts from the
      stretch that eases to where the wheel is.
    - _"5.5" dimming for a moment_ as the tier wheel landed on Haiku: Opus's versions gave way to
      Haiku's, and two of the same row crossing each other drew it lighter for about 230 ms. A
      list whose row reads the same now just stands in.
  - _The rounded scroller_ (found on Imo's MacBook Pro). The scroller is 95.5 px tall there and
    `clientHeight` reads 96, so the last row's 382 px of scroll came to 3.98 rows and a push at
    the end never counted as one. A row's scroll is now the scroll between the first row and the
    last over the rows between (`rowScroll`), exact at the ends.
- **Held on its row again** (Imo: "trying to get it off of the selected row for a wheel, it seems
  heavier, like it takes more effort ... the more it's closer to the threshold, the more it'll like
  quickly snap back, but after going past the threshold of the heavy threshold, then it should have
  a satisfying snap to the next row then. when its heavy there should still be a like it slightly
  moving but like just heavier"). The ratchet's catch, back without what sank the ratchet: the
  scroll still runs free on the browser's own snap, and only what the wheel shows of it changes, a
  function of the scroll (`detent`) with nothing chasing it, so no catch-up, momentum rules or pause
  rules return.
  - _Heavy._ Off its row the wheel moves 45% as far as the scroll at first (`give`), through
    UIScrollView's rubber band up to 0.3 row (`reach`), so it strains harder the further it
    goes: 0.45 row of scroll shows as 0.12. Let go short of the breakaway, the snap brings the
    scroll back and the wheel with it, quicker the further out it was.
  - _The breakaway_ is at 0.58 row of scroll (`breakaway`), past the snap's own midpoint, so a hand
    resting about the midpoint doesn't flicker between rows, and the snap lands where the wheel
    went. There the wheel snaps on to the next row, from 0.14 to 0.9 in about 65 ms, on a quick
    spring with a touch of give (`snap`, the ratchet's 0.18 s at 0.1), and is held from that
    side as it comes in.
  - _Fast scrolls aren't held_ (`holdAt`): from 3 rows a second the hold wears away, gone at 10, so
    a flick rolls through smoothly rather than row by row. The speed goes up at once and falls over
    80 ms (`speedFalls`); smoothed both ways, a flick's first fast frame was still held, and taking
    each event's own speed, the hold flickered on and off between events. And the snap is the
    hold's own step at that scroll (`heldOn`), not the distance from where the wheel last showed,
    which took in the frame's own move too and left a fast flick trailing a row behind.
  - _At an end_, a snap still going carries on under the stretch, and a scroll ending on reaching
    the end row waits for it, or the wheel jumped the rest of the way.
  - Measured in Chromium, with the tier scroller moved in small steps (wheel events without a
    gesture's phase snap back between events there): the curve, the breakaway and the snap as
    above; a fast flick follows its scroll exactly; the ends, the bounces and every resting state as
    before. Reduced motion holds nothing.
  - _Tuned in DialKit_ (Imo: "can you put this to dialkit", after "dont use dialkit here anymore
    for the picker" above). The hold's settings are one object, `detentTuning` in
    `picker-wheels.ts`, which the wheels read at every scroll; on the dev tools
    `src/dev/detent-dials.tsx` puts them in DialKit's "Model picker wheels" panel (give, reach,
    breakaway, the snap's spring, and the speeds where the hold wears away) and writes the panel's
    values into it, persisted so a tuning survives a reload. Production keeps the defaults and
    leaves DialKit out. Only the picker you can turn mounts the panel, as each copy of the picker
    on the page showed one. DialKit's thumbnails, the GPU load that took the earlier panel out,
    come with it again on the dev tools.
  - _Scroll per row_ (Imo: "it seems the distance my fingers travel to scroll is the same as what
    it takes to snap into a new row ... I keep trying to modify the sliders, and it seems the same
    distance will just snap into the next row"). None of the hold's settings could change that:
    they shape only what the wheel shows, and the browser's snap decides the row at half the snap
    spacing, so a later breakaway only moved when the snap showed. The spacing, two rows' height,
    is now a setting too (`scrollPerRow`, "Scroll Per Row" in the panel, 1 to 6), through a CSS
    variable the panel sets on the page, as it's the scrollers' layout. Each scroller stays inside
    a clip two rows' pitch tall, which clips the pointer too, so a taller one doesn't take scrolls
    from above or below the popover; opening the picker puts each scroller back on its row in case
    the spacing changed while it was closed. Measured in Chromium: at 2, a 140 px push turns a
    row; at 4 the same push springs back, and 280 px turns it. Six is the default now (Imo: "6
    feels nice").
  - _Clicked on to the row's middle_ (Imo: "when I snap to the next row, can we make it so that
    the next row is perfectly centered ... like one of those combination locks, like bike locks,
    where they only snap to one place"). The snap used to land the wheel where the next row would
    hold it from behind, a little short of its middle, and it crept in only as the scroll did. Now
    the snap lands right on the middle and stays there (`lock` in `Held`, the way it snapped)
    until the scroll comes up to the row; past it, it strains as before, and back, it holds the
    middle until the breakaway back, which lands on the old row's middle the same way. A turn
    starts unlocked. Measured in Chromium with the tier scroller stepped slowly: the breakaway at
    0.6 row snaps the wheel to its row in about 70 ms, a thousandth over at most (the snap's
    0.1 bounce), and it shows exactly the row from there until the scroll ends.
  - _The popover leans_ (Imo: "when we are attempting to scroll with the effort, the heavy feeling
    of scrolling up or down, the whole glass popover should slightly go in that direction, up or
    down, and then when it goes to the next position, it should bounce back"; and of a bounce on
    the wheel's own snap, "maybe with that dont need the wheel bounce"). While a wheel strains
    off its row the whole popover goes the way its rows go, 20 pt a row of strain (`lean`; then 40, Imo: "make the popover lean 2x as far"), so
    about 3 pt by the breakaway, following on a spring (`leanSpring`, 0.35 s, bounce 0.5); as the
    wheel clicks on to its next row the strain goes and the popover springs back with one bounce.
    None while clicked on, on a flick (the hold has worn away) or with reduced motion. Measured in
    Chromium with the tier scroller stepped slowly: out to 2.7 pt up by the breakaway, and back
    over about 150 ms past its place by 0.2 pt at the spring's 0.35 bounce, which looked too
    little to read as a bounce, so 0.5.
  - _At the ends, the popover leans instead_ (Imo: "if its like the first or last item there
    should also be a lean instead of the elastic that we made for the wheel"). The stretch past an
    end keeps its push and its bounce (`wheeled`), but the wheel stays on its end row and the
    popover leans with it at once, at the same 40 pt a row (`leanWith`). Measured in Chromium with
    synthetic gestures at Haiku and Mythos: 4.3 to 4.8 pt for a slow 400 px push and 9.1 pt for
    a 900 px flick, back over about 0.5 s with nothing past its place but 0.02 pt.
  - _A review of the motion_, by a second agent measuring frame by frame in Chromium, found five
    things fixed here without changing the feel:
    - The hold came and went with the scroll's speed in a single frame: a slow drag that sped up
      jumped the wheel 0.29 row, and one that paused and went on, 0.2. Now anything the wheel
      shows that the scroll didn't make, the click on to a row and the hold changing alike, goes
      through the snap's spring (`snapBy`, with `lastHold`). The same drags now move it at most
      0.03 row a frame before the click.
    - A lab landing while the tier was being dragged rolled the tier back a row under the drag;
      now a wheel being turned keeps its place and only fades its new list in (`show`).
    - A drag that caught a wheel rolling to a pick started from the row it was leaving and broke
      away at once; now it starts from where the roll had it, at the roll's speed (`begin`).
    - A turn ending mid-snap waited for the snap and came back to end; now the snap lands the
      wheel on its own, a turn ending leaves it to (`land`, `stopTurning`'s `place`).
    - The end of a stretch dropped a snap still going; it now carries it (`settle`).
  - _No shiver as it settles_ (Imo: "also check if theres a shiver on settle"): through the same
    gestures the wheel never turned back on itself bar the snap's own 0.001 row past its row, and
    the popover went past its place once, the lean's one bounce (0.8 pt after a click on), and
    then 0.08 pt back, out of sight.
  - _The end lean follows how far, not how fast_ (Imo, recording long scrolls at the top end and
    calling each start and stop: "see if there's any jittering or there's any, you know,
    shivering in the popover lean"). Tracked frame by frame, the popover's edges moved together,
    so it was the lean, and on every long scroll it rose to about 6 pt in 0.2 s and was back to
    nothing in another 0.4 s while the fingers were still pushing, and on the longest it pulsed,
    6, 1, 6, 0, 2 pt, with the fingers' speed. The push wore off as it came in (0.25 s), so the
    lean showed the fingers' speed; and a slow scroll's events more than 120 ms apart each
    bounced on their own, as a notch does. Now the push adds up for the whole stream, through the
    rubber band up to 10 pt (`endReach`, 0.25 row), and leans the popover on the in-list lean's
    spring (`lean`), which springs back with its one bounce when the stream stops (120 ms with no
    event, as a web page can't see fingers resting on the trackpad) or turns to momentum (which is
    then ignored, as before). So the wheel's own stretch, push and bounce curves (`stretched`,
    `bounceAt`, `wearOff`) and their frame loop went: since the wheel no longer stretches, the lean
    is all that moves. The edges also moved in whole 1 pt steps, the popover's `top` being rounded
    to pixels; the lean is now a transform (`y`), which moves by fractions. Measured in Chromium
    with wheel events: an uneven 1.6 s push at Mythos rose steadily to 6.9 pt and held to the
    end, a steady slow one at Haiku to 5.2 pt, then each sprang back past its place by about
    1 pt and settled; a flick leaned 6 pt and sprang back as its momentum began; a notch, 2.6 pt.
  - _The lean follows momentum_ (Imo: "say its momentuming like we scroll several rows. should
    the popover lean sort of be true to the physics like initially a quick lean with the first
    scroll then it doesnt immediately snap back but sort of lingers as the momentum slows and it
    settles on a row?"). A flick wore the hold away, and with it the lean, so a scroll across
    several rows didn't lean at all, and one into an end sprang back as its momentum began. Now
    the popover also leans with the wheel's speed, through the same rubber band up to 10 pt
    (`flungBy`, `momentumLean`, 0.04 row of strain a row a second, about 6 pt at 10 rows a
    second), in as much as the hold has worn away: a flick leans it at once, the lean eases off as
    the momentum slows, and as the hold comes back the wheel strains and clicks on to its last
    rows with the lean's bounce, then lands. At an end, momentum leans it by its speed too, from
    the wheel events (`streamSpeed`), so it eases back as the momentum dies rather than at once;
    fingers still lean it by how far they push. A scroll that stops without ending (fingers
    resting) drops the speed's part after 80 ms (`scrollStall`). Measured in Chromium with a
    decaying scroll: from Mythos at 12 rows a second, out to 6 pt at once, easing to under 1 pt,
    then two strain-and-click cycles as it slowed on to Haiku; a fading flick of wheel events at
    Haiku, out to 5.6 pt and back over about 1.5 s with its tail.
  - _No bounce on the way back_ (Imo: "Remove that little rebound bounce after a popover lean
    after a normal scroll. Because the snap to the return position is already the bounce, so
    there shouldn't be another bounce on top of going to the normal position"). The lean's spring
    had a bounce of 0.5, so the popover went past its place by about 1 pt and came back; it's 0
    now (`leanSpring`), so it springs straight home, the wheel's click and the springing back
    being the bounce.
  - _The final motion review_ (Imo: "fire up a team of motion reviewers to do the final checks
    ... and then checking if there's anything we can simplify", and later, "I am fine and okay
    with having to do big rewrites for the motion again, as long as all of the cases and all of
    the little intricacies of the motion are still preserved"). Three reviewers measured it frame
    by frame; none found a rewrite that beat local fixes. What changed:
    - _A flick's lean lingers._ As a flick slowed from about 6 to 3 rows a second, its momentum
      lean faded before the hold's strain came in, and a click on to a row on the way left nothing:
      the lean dipped to 0.1 to 0.8 pt, then leaned again. It now keeps a floor that eases off
      over 0.4 s (`lingerFor`), fed only while the hold is under half there, so slow drags'
      strain and click are as they were. Measured: the dip now stays at 1.7 to 2.5 pt, the peaks
      unchanged; 1, 2 and 3 rows a second drags still lean 5.0, 4.0 and 2.8 pt before the click.
    - _Resting after a fast drag holds again._ With no more scroll events the speed never fell,
      so the wheel was left a third of the way to its next row, barely held. Once the scroll
      stalls (`scrollStall`) it's held again through the snap's spring: resting at 1.46 rows the
      wheel shows 1.12 and the popover leans 4.9 pt, as a slow drag there would.
    - _No lurch as the fingers lift._ The browser's snap brings the scroll back at up to 4 rows a
      second, which wore the hold away, so the wheel jerked away from its row by up to a sixth of
      a row for a frame. A scroll coming back to the row it's held on is now held fully
      (`returning`): no backward frames.
    - _The lean belongs to the wheel that made it_ (`leanBy`): one wheel's turn landing no longer
      drops another's lean, and closed, the popover never leans, so closing mid-strain springs it
      home even while the scroll is still ending.
    - _Reduce Motion is followed live_: Motion's hook read it once, so turning it on with the page
      open left the wheels leaning.
    - Simpler, frame for frame the same: one `rubberBand(x, d)` for the strain, the push past an
      end and the momentum lean; the end lean's flag and its release timer are one; the tick and
      the live pick share the click's one condition.
  - _Scroll Per Row back to three_ (Imo: "Remember when we had that row things, the row animation
    to make it heavy set to 6? Let's set it to 3"). A row now takes three rows' height of scroll,
    half what it did, so the heavy hold and the click come twice as soon under the fingers. The
    speeds that wear the hold away are in the wheel's rows a second, so they hold as they were,
    but a flick now covers twice the rows for the same hand.
  - _No more DialKit panel_ (Imo: "You can go ahead and remove dial kit for this component"). The
    hold's settings were tuned live in DialKit's "Model picker wheels" panel; they're now plain
    values in `detentTuning`, and the panel, its CSS variable for the scroll a row takes and
    `src/dev/detent-dials.tsx` are gone. Values saved in a browser from the panel no longer apply.
  - _A touch past an end_ (Imo, on his iPhone, dragging the first row a long way down: "I hear 2
    clicks ... whenever I scroll down like 50% down ... I hear a click, and then when I release my
    finger I hear another click"). Recorded, the wheel went to a blank row above the first halfway
    through the drag and back as he let go, and the popover jumped. iOS Safari rubber-bands the
    scroller itself and reports a scroll before its start while it's stretched, which the wheel
    read as rows: the hold broke away on to a row that isn't there, clicked, and clicked again as
    the stretch sprang back, whose speed read as a flick and threw the lean the other way. The
    wheel now reads the scroll held to its ends, and the stretch past them leans the popover
    through the same rubber band as a trackpad's push (`rubberBand`, up to `endReach`), holding
    while the finger rests and following the stretch back. Simulated in Chromium with a scroll
    taken 1.2 rows before the start and back: no click, the wheel on its first row throughout, the
    lean out to 7.2 pt and back to 0.
  - _A snappier momentum lean_ (Imo: "please make the momentum lean snappier"). The flick's lean
    followed the same 0.35 s spring as the strain's, so it trailed the momentum on the way in and
    out. When the lean is mostly momentum it now follows a 0.2 s spring of its own
    (`momentumSpring`); the strain's lean and the spring back after a click keep `leanSpring`.
    Measured in Chromium with decaying scrolls: 80% of the peak in about 140 ms rather than 210,
    the peak at about 200 ms rather than 295, and down to 30% of it in about 0.55 s rather than
    up to 1 s. A 250 ms linger with it made the mid-flick dip come back (to 0.9 pt), so the linger
    stays at 400 ms, holding it at about 2 pt; slow drags lean as they did.
  - _No mushy tail, and no twitch on the settle_ (Imo, with two recordings: "the momentum lean
    here still looks wayyy to like mushy and not snappy at all near the end of a flick", and "why
    does it do this slow twitch after a slow scroll near the settle end. might happen in a fast
    scroll too").
    - _The tail._ Measured off the recording, a flick leaned the popover out in 0.2 s and took 1.2
      s to come home: the lean followed the momentum's speed, and a trackpad's momentum takes
      over a second to die, so it crept home. The flick's lean now lasts only while the turn is a
      flick (the hold under half there, over 6.5 rows a second); once the momentum has slowed to
      where the hold takes over, it springs straight home on the quicker spring, and the rest of
      the momentum's clicks don't lean it again (they wobbled it) until the scroll stalls. With a
      momentum-like decay in Chromium: from the peak down to 30% in 200 to 320 ms rather than 520
      to 620, then to 5% in 55 to 80 ms rather than 150 to 300. The mid-flick floor is gone with
      it; slow drags lean as they did (5.0, 4.0 and 2.9 pt at 1, 2 and 3 rows a second).
    - _The twitch._ Frame by frame, 0.4 s after a slow scroll clicked on to Opus, the wheel
      jumped back toward Sonnet by about a sixth of a row in one frame and sprang back over 0.15
      s. Once the fingers lift, the browser's snap carries the scroll the rest of the way to the
      row, quickly, and its speed wore the hold away, so the locked wheel slipped back toward the
      scroll and came back as the snap slowed. A wheel that a slow turn clicked on to a row now
      stays right on its middle until the scroll reaches it, however fast it comes; a flick's
      clicks aren't held, so it still rolls on through. Simulated with snaps of 300, 150 and 90
      ms: the wheel strayed up to 0.04 of a row after the click; now 0.001.
  - _The card shows the last pick_ (Imo: "Make whatever the last selection is basically the same
    thing that's in the landing thumbnail for this doohickey"). Every picker on the page shares the
    last pick (`last-pick.ts`), kept in this browser's storage, so the homepage card shows what was
    picked in the open doohickey, and the two match as it flies back. The prerendered page and a
    first visit show Opus 5.5 at Medium; a kept pick that no longer names a model is dropped. The
    card's alt text no longer names Opus.
  - _A capped bounce at the ends_ (Imo, with a third recording: "the momentum of the popover lean
    is still too mushy. can you not see how its so slow here? should we add a cap or something?").
    These flicks were at the top of the tier wheel, on Fable, where the scroll can't go and the
    popover leans from the wheel events instead, and that lean still followed the momentum's
    speed: measured off the recording, out in 0.2 s and home only after 1.2 s, every time. Past
    an end, momentum now bumps the popover out once, as far as it was going fast, and springs it
    straight back after 150 ms (`endBounce`) on the quicker spring; the rest of that momentum is
    let go by, and a new flick (its events growing again) bumps it again. Fingers pushing still
    lean it by how far they push and hold. With wheel events in Chromium: a hard flick home in
    0.42 s rather than 1.75, a soft one in 0.42 s rather than 1.5, a push let go in 0.77 s rather
    than 1.3; peaks 5 to 7 pt rather than 6 to 8; three flicks in a row bump it three times.
  - _Scroll Per Row at four_ (Imo: "we changed it from 6 to 3, right? Now set it to 4"). A row
    takes four rows' height of scroll, a third more than at three, so the hold and the click come a
    little later under the fingers and a flick covers three quarters of the rows it did.
  - _The wheels' motion as a state machine_ (Imo, on a reviewer's proposal to rewrite it as "a
    small pure state machine per wheel": "im down with this"). A review counted 27 pieces of state
    per wheel, 3 timers cleared in 7 places and 8 places leaning the popover, rules added one
    recording at a time on top of each other. How a wheel moves is now one state machine with no
    DOM, timers or springs (`wheel-motion.ts`): scroll, wheel, `scrollend` and frame in; the
    snap's step, the click, the live pick, the lean and the landing out. `picker-wheels.ts`
    queues the scroller's events and drains them in Motion's frame, with a frame tick while the
    wheel is turning or leaning past an end, which does what the stall, end and quiet timers did.
    The scenarios tested by hand in a browser are unit tests now (`wheel-motion.test.ts`: a slow
    drag's strain, lean and one click; one click a row at a hovering speed; a flick rolling
    through; its lean springing home; the locked wheel through the browser's snap; the stall; the
    end push, bump and flick after flick; iOS's stretch; reduced motion), and breaking the lock or
    the bump's once-only rule fails them.
    - _A bug it fixed._ The snap's spring was restarted in the scroll event, between Motion's
      frames, and read its own speed over a fraction of a millisecond, 10 to 30 times too fast: a
      flick now and then threw the wheel back against its scroll by a tenth of a row, once by
      three (4 of 60 simulated flicks). In Motion's frame: none in 60.
    - Measured in Chromium against the code before: slow drags lean 5.0, 4.1 and 2.8 pt; the
      twitch, the end bumps (6.1 pt hard, home in 0.42 s), three flicks bumping three times, iOS's
      stretch (7.2 pt), closing mid-lean and the live picks all as they were; flicks' peaks within
      the runs' own spread. Kept as they were, not merged: the hold on a scroll coming back to its
      row and the lock held through the snap (merged, a scroll going away from a locked row
      would have worn the hold), and `linger`. With its types and comments it's longer, not
      shorter: 1,436 lines were 1,052 in `picker-wheels.ts` and 562 in `wheel-motion.ts`.

## The drum

- **Before the drum**, the wheels were DOM columns. Hovering one faded in its neighbours under a
  mask, which first reached nothing 4 pt inside the popover's edges on an ease that left the last
  stretch all but invisible, and then faded evenly to exactly the edges. Nothing picked anything
  yet.
- **One drum, not one per column.** Every wheel is a ring on one axle, seen by one camera in front
  of the popover's middle. So the side wheels are seen at an angle and their rows lean in toward
  one shared vanishing point as they roll away.
- **Truly bent.** The usual trick, rotateX per row, tilts each row as a flat card. Here every line
  of pixels sits at its own angle on the cylinder, so letters squash toward the top and bottom as
  on a real drum.
- **How it's drawn.** Each wheel's rows are drawn flat into a canvas of their own, then laid onto
  the drum one line of pixels at a time with 2D `drawImage`:
  - a line's height on screen is where the cylinder's surface at its angle meets the camera's view
    (R·sin θ, under perspective);
  - each line is then squeezed sideways about the popover's middle by its distance from the camera;
  - it dims toward the rim.
- **The numbers:**
  - the camera stands 4 radii away;
  - the drum's silhouette (where the view grazes it, at acos(1/5)) sits exactly at the popover's top
    and bottom edges, so nothing passes the popover;
  - the light falls off as a power of 1.5, because with a plain falloff the rows near the rim
    looked too bright.
  - the logos sit 14 pt apart and the words 8 pt, since a logo fills its row where a word's
    letters leave room above and below. They started at 8 and 2; Imo asked for more gap between
    the items within each wheel.
- **Shimmer.** Squashed lines sample several lines of the source at once, which shimmers as the
  wheel rolls. So each wheel is also drawn at half and a quarter height, and each line picks the
  copy that matches how squashed it is, like mipmaps.
- **Fast enough in 2D.** About 600 `drawImage` calls a frame, 3 to 4 ms in headless Chromium's
  software renderer, and lines with nothing on them are skipped. WebGPU (vgpu, as the live glass
  uses) was the fallback if 2D was too slow, and wasn't needed. That timing still wants checking on
  a real phone.
- **Not HTML-in-Canvas:** only Chrome has it.
- **It draws only while something moves**, at the device's pixel ratio.
- **Drawing less each frame** (Imo: "can you spawn a reviewer to check if theres anything else in
  this model picker that can be improved performance wise", then "can you take action now?"). A
  reviewer found four things in the drum, all changed, each checked against the old drum pixel by
  pixel on every frame of an open, a slow scroll and two flicks (no pixel off):
  - A still wheel isn't drawn again. Each wheel paints its lines onto its own canvas, kept while
    its row, width, reveal and the band's bend are the same, so while one wheel turns the others
    are only copied in. The canvas they all shared was cleared whole for each one.
  - Clears cover only what the last frame drew, not the whole canvas, three times over.
  - The glass draws only the parts that bend something: the straight edges only when a row reaches
    as deep as the bevel shows from, each round end only when a row reaches its rim, checked line
    by line through the perspective. The reviewer thought the picked row alone never reaches the
    ends, but the ends' corner rings show from inside the band, and rows showing above and below
    reach them in almost every moving frame. So this saves less than hoped: per frame of a scroll,
    3.4 million pixels drawn against 4.6 million, and about 640 calls against 730.
  - The draw ran a frame late: it was scheduled with `requestAnimationFrame` from Motion's update
    step, which lands on the next frame. It's now in Motion's own render step (`frame.render`), the
    same frame its values change in.
  - Found on the way: a spring's undershoot could squash a line by less than 1, which picked an
    atlas level of -1, and `drawImage` threw on it. The level is clamped now.
- **Nothing behind it draws while it's open.** The reviewer also found the Sunlit scene's WebGPU
  still rendering every frame under an open doohickey, and the homepage's endless animations still
  running. Now both stop while a doohickey covers the page, landed open, and start again as it
  closes (`src/lib/page-cover.ts`). This is the site's, not the picker's alone.
- **Real text stays in the page.** The DOM keeps the picked model as real text under the canvas,
  for screen readers and layout. Its text fill goes clear once the drum draws. In the homepage card,
  which is only a picture, there's no canvas and the DOM draws it.
- **Colours and font come from the page.** The canvas reads its colours from the DOM text, so the
  theme and the Sunlit scene's sunset tone carry over, and it redraws when the theme changes while
  open. The canvas text is Allo at 28 px with the canvas scaled to the pixel ratio, so the font's
  optical size matches the DOM's.
- **Only the picked row flat at rest** (Imo's call, after seeing it bent): "At rest … there should
  be no distortion at all." It first went in as the whole drum lying flat at rest, which wasn't
  what was meant: "only the active item, not all of it should become flat." Now only the band in
  the middle, where the picked rows show, lies flat at rest, so the picked model reads exactly as
  laid out, pixel for pixel, while the rows above and below stay bent and lean in. The band bends
  in on a 0.35 s spring as a scroll starts, so the rows rolling through the middle are on the drum,
  and flattens once the wheel has landed. Hovering counts as rest, since the popover opens on hover
  and the pointer is nearly always over it. The band is one for the whole drum, so turning one
  wheel bends the middle of every wheel a little: it is one drum.

- **The rim as a lens.** Imo asked about liquid glass's edge refraction and chromatic aberration;
  the first reading was the popover's glass bending what's behind it (which would need the site's
  WebGPU live glass and an image of the composer to refract). What was meant was the wheel's own
  rows, as they roll toward the popover's edge, as if passing under the rim of a piece of liquid
  glass. That is the drum's to draw, in a band 14 pt deep along the top and bottom edges. At first
  each line there showed the drum from up to 4 pt nearer the middle, so a row bulged as it reached
  the edge, the same fold-in from the middle the site's live glass bends by (dropped since: see
  below). And each line there is also drawn in red and in blue under the row, blue taken from
  nearer the middle and red from further out (blue bends more), split by up to 1.5 pt, so the row's
  edges fringe as they would through glass. A canvas has one alpha for all three colours, so a
  true per-channel split can't be composited over the glass; drawing tinted copies under the row
  reads the same. It costs about two more draws per line in the band, about 620 a frame in all.
- **The bend, from Imo's sketch.** Imo then drew how the refraction should look: a cross-section of
  the popover with a straight upright stroke that stays straight through the middle, bends
  sideways as it nears each rim and curls part of the way back right at the edge. So in the rim's
  band each line was also squeezed toward the popover's middle, by up to 3% of its width (further
  from the middle bends more, as through a lens), on a sin² curve: nothing at the band's inner side,
  its most two thirds of the way out, half at the edge.
- **Waviness, not a bend.** Zoomed in, Imo saw that it read as uneven waviness, not a stroke
  elegantly bending back the other way. Working a stroke's position down the band by hand showed
  why: the drum's perspective already leans a stroke 100 pt from the middle about 10 pt in across
  the band, faster and faster toward the edge, so the squeeze's curl back (about 1.5 pt) never
  turned it round, only made the lean uneven. The bulge made the letters' height uneven too, and
  the atlas switching to its half and quarter sizes at a set squash showed as steps from sharp to
  soft. Three changes:
  - the lens now sets the line's whole sideways scale, the perspective's included: one cubic
    through the band (`rimLean` in `drum.ts`) that starts on the perspective's own lean, so there's
    no kink where the band begins, leans in to 5% at 60% of the way through, and turns back out to
    the edge, about as far past where it started. A stroke traces one smooth curve with a single
    turn, the hook in the sketch, and the turn sits where the rows are still half lit;
  - the bulge is gone;
  - around each switch of the atlas's size, both sizes are mixed (added onto the empty line, then
    the split colours drawn under them), so a stroke softens evenly as it rolls toward the edge.
    It costs about the same, about 640 draws a frame.
- **A review against real glass.** Asked whether the rim could look more like liquid glass, a
  reviewing agent compared it with the site's live glass (`src/shaders/live-glass.wgsl`) and with
  bilalgursen/liquid-glass and kube.io's write-up. Its proposals (a fringe that follows the sideways
  bend, a rim glint, softening toward the edge) would all have dressed up the bend. Imo then asked
  the better question: is it accurate, if the popover were glass? It wasn't:
  - glass shifts what's behind it at right angles to its edge, along the normal, so along the top
    and bottom edges the shift is up and down, and an upright stroke stays upright. Only round the
    pill's ends does anything shift sideways, and there the rows were simply clipped;
  - the bulge that was dropped had been the right direction, just far too weak (4 pt against the
    live glass's 22.9) and without the fold;
  - a colour fringe is the difference between how far red and blue are shifted, so with nothing
    shifted under it, it read as a misprint. The live glass, fitted to iOS 27, has none.
- **The faithful glass.** So the bend and the fringe went, and the drum is now refracted as the live
  glass refracts its backdrop, by its fitted bevel (`glassPull`, the same Hermite curve through the
  same knots as the shader): each point within 14 pt of the edge shows the drum from further in,
  along the edge's normal, 22.9 pt at the edge, falling to nothing 14 pt in. The popover is 80 pt
  tall, bigger than the 56 pt shape the bevel was fitted to, so the bevel takes it at full strength
  (the live glass narrows it on smaller shapes only). What it looks like:
  - the bevel's outer 7 pt or so folds over: the rim shows a squeezed, flipped copy of what is just
    inside it (the bottom half of "Opus", flipped, reads "opao"), and never the drum's own outermost
    rows;
  - about 7 pt in, where the pull's slope reaches −1, it magnifies without limit (a caustic), so
    mid-spin strokes there stretch into streaks;
  - the picked row is untouched, so at rest it still shows with no distortion, and the pill's round
    ends refract the neighbouring logos rather than clip them.
    Imo kept it as it is. In 2D canvas it is a last pass: along the straight top and bottom edges each
    line shows another line, as tall a run of them as it squeezes; round each end, rings a device
    pixel wide, drawn from the outside in, each replace what's under them with the drum scaled about
    the end's middle (`copy`, so a ring that shows the same leaves no trace). Two bugs on the way: a
    hairline seam down the logo, where each ring's straight inner edge sat on a fractional pixel and
    its soft edge faded the same column some 30 times over (snapped to a whole pixel), and the rings
    first redrew the whole canvas, 6.3 ms a frame with peaks of 21 ms in headless Chromium; drawing
    only the square about each end brought it to about 5.3 ms (3.7 ms before the glass), on its
    software renderer.
- **Fading the bevel.** Imo asked whether the rows should fade more at the edges. They should: the
  fade toward the rim was never physics, it is what lets the picked row dominate, and the glass had
  undone it. Before the glass, the rim was drawn at about 43% 6 pt from the edge and 8% at it; the
  bevel shows the drum from 17 to 29 pt from the middle, lit at 62 to 88%, so the flipped copies sat
  nearly as strong as the rows inside. Two tries, compared side by side:
  - faded back to the light the drum has where each line shows, as if the glass weren't there. It
    changed little: most of the flipped copy sits 7 to 14 pt in, where the drum is still lit at 50
    to 70%, so only the outer few points faded hard;
  - that, times an ease across the whole bevel (a smoothstep from none 14 pt in to all of it at the
    edge). The flipped copies dissolve into the rim, and mid-spin the streaks fade off too. Imo
    kept this one.
    Either is one draw a frame: a column a pixel wide, worked out once, stretched across the canvas and
    drawn with `destination-out` at the glass's strength. The same column serves the round ends,
    where the light also goes by the height.

## When a list changes

- When a wheel's list changes (a new lab's tiers, a new tier's versions), the new list fades in over
  the old in 0.15 s. At 0.2 s the old and new lists overlapped too long.
- The wheel also rolls into its new row the way the turned wheel went. If the row reads the same in
  both lists, it doesn't roll.
- **When the other wheels move.** They used to wait for the turned wheel's scroll to end
  (`scrollend`), so after the click on to a row there was a dead gap, longer with fingers resting
  on the trackpad. Starting them at every click would make a flick across several rows churn them
  at each one. Imo chose the middle ground ("start them on the click when slow"): when the detent
  is holding (`hold` at least `liveHold`, 0.5, so under about 6.5 rows a second), the click on to a
  row picks it there and then, and the others roll at once; a fast flick picks only where it
  settles, which is usually the slowed end of the flick. Measured: a 1 row a second drag from Opus
  picked Sonnet at the click, 0.6 s in, and Haiku a second later, with the scroll ending after
  2.2 s; a 15 row a second flick from Mythos passed Fable, Opus and Sonnet without a pick and
  picked Haiku once, as it slowed.
- **Cut off.** Imo asked whether switching labs was cut off. Recorded frame by frame, it was: the
  wheels a pick changes aren't hovered or turning, so only the middle band showed for them, and a
  row rolling in through the band's edge (soft over only 1.6 pt) was sliced flat until it landed
  ("4 Hydroge High" missing the foot of its letters). The frames also showed the old list, fading
  out, riding the columns as Gemini swapped them, so for a moment it read "5.5 Opus". Imo wanted
  the rows to go through the glass and the fade like any other, and the columns to come in left to
  right. Now:
  - a wheel rolling on its own shows on the drum as a turning one does, its rows above and below
    in (`rolling`), so a row comes in over the drum, through the glass and the rim's fade, and the
    band bends while it rolls;
  - the old list rolls out with the new one, a row ahead of it, as one wheel would, in the column
    it had, fading as before;
  - the wheels that move go left to right in the new lab's order, 50 ms apart (the lab's own
    swap of the name's columns included, so Gemini's version comes before its tier);
  - a roll counts as landed once the wheel shows its row (within a twentieth of one): the spring
    only counts as at rest seconds later, and until then the rows above and below stayed in.
- **The name's columns swap places** (Imo: "going from openai to anthropic, the model and number
  should animate switch places"). OpenAI and Gemini write the version first (6.3 Astra, 4
  Hydrogen), Claude the tier (Opus 5.5). The columns were meant to slide past each other on the
  0.35 s spring, but recorded frame by frame the swap was over in one frame. A ResizeObserver on
  the content drew everything again whenever it resized, and the hidden DOM text resizes with
  every new pick, so it jumped the swap, and every new list's width spring with it, to where they
  end. It now draws again only for a new size of point. With the swap actually playing, two words
  sliding along one line run through each other ("6.3" over "Astra" mid-way, "Opus" and "5.5"
  crowded at the end). What we tried:
  - keeping the old words in their columns as those slide, so the words, not just the columns,
    trade places: right, but the collision stayed;
  - rolling the column going right against the turn, so the two separate vertically: the swap
    outran the rolls, and rolling a whole row brought each column's neighbouring rows (Mythos, 5)
    into the middle, where they collided in turn;
  - the swap on the landing spring, after the rolls: still crowded, and slower.

  What works is a swap of its own, as people pass in a corridor. The name's columns don't roll:
  the one going left arcs over the top of the drum and the one going right underneath, half a row
  each at the crossing, so they pass a row apart, bent and dimmed by the drum as they go
  (`swapTo`, `arcOf`). The old name goes over to the new one in the middle fifth of the swap, at the
  top of the arc, where the two are furthest apart, so the old and new of one column overlap only
  for a frame. The slide across is eased in and out, so near the ends, where the arc is low, they've
  hardly moved toward each other. A carried word shows off the band as a revealed row would,
  through the glass and the rim's fade, but its neighbours don't, not even in the band, or the row
  below "Opus" would rise into the middle as it arcs up (the drum's `held`). The swap runs on the
  wheels' landing spring (`land`, `.snappy` then `.smooth`), as the wheels around it land. A swap can only be caught by one
  back, which reverses it from where it is: the same column keeps the top, so the arc carries on
  without a jump, and the row on show stays, as the change-over window is symmetric about the
  middle.

## Sound

- A cuelume `select` tick plays as each row passes the middle, with its direction, like an iOS
  picker's detents. Ticks are at least 35 ms apart, so a fast spin doesn't rattle. It started
  subtle, as the Gallery lightbox's steps are; Imo wanted it louder, so it plays strong: measured in
  Chromium, its peak is about 4 dB up on subtle (-20.5 dBFS against -24.8; normal is -21.7), with a
  deeper knock under the click and the press theme's light let-go after it.
- Only the wheel being scrolled ticks. Wheels rolling to follow it stay quiet.
- **Silent until a click.** Browsers let a page make sound only after a click, tap or key press on
  it, and hovering and scrolling don't count. The picker opens on hover and turns on scroll, so on a
  fresh load (a reload, or a direct visit to the doohickey's address) it can be played with for as
  long as you like and make no sound, until something on the page is clicked. cuelume drops the
  ticks asked for before then and starts audio on the next click or key press, as its README says
  ("When the browser blocks a cue ... Cuelume starts audio on the next tap, click or key press
  instead"). Opening the doohickey from its card is a click, so that way it ticks at once. No
  gesture, no fix. Imo found this on Chrome.
- **Safari is stricter.** cuelume's audio sleeps a second after its last cue, and Safari wakes it
  only inside a gesture, so even after a click Safari may go quiet again a second after the last
  tick until something is clicked or tapped.

- _One click a row_ (Imo: "When I scroll between rows slowly, I can hear 2 clicks ... but its not
  all the time"). The tick played as the row the wheel showed came to the middle, and a slow
  scroll whose speed hovered about where the hold starts to wear away (3 rows a second,
  `holdAt`) let the wheel follow the scroll over the middle and then pulled it back, so it clicked
  two or three times a row, only on scrolls at that speed. It now plays as the hold lets go on to a
  row (`detent`'s row changing), which happens only past the breakaway either way, so it can't go
  back and forth. Measured in Chromium with the tier scroller stepped at a speed wobbling about
  3 rows a second: 3 clicks for 3 rows, where the middle was crossed 5 times.

## Accessibility

- Keyboard and screen-reader users can't turn the wheels: scroll-only was a deliberate choice.
  Enter and Space open and close the popover, and the button's label reads the picked model
  ("Model: Claude Opus 5.5, effort Medium").

## Building and testing it

- **Testing scrolls is hard.** Playwright's own `mouse.wheel` sends events too slowly: each one
  arrived more than 60 ms after the last, so each landed as its own gesture. That shows how short
  the stop detection is. The browser checks dispatch wheel events in the page every 16 ms instead,
  a trackpad's rate.
- **The React compiler** refused the first wiring, which read refs inside callbacks made during
  render. The picker's state (open, reduced motion, the pick, each lab's last pick) moved into one
  plain class (`PickerWheels`) that React talks to through a few calls.

## Still open

- How it performs on a real phone and an older laptop.
- The first tick in Safari.
- Whether the drum should bend in on hover, before any scroll (a one-line change).
- A keyboard way to turn the wheels, if that decision changes.

## No flash of the default pick on reload

Imo: "it seems when i reload, it briefly flashes the opus 5.5 one if i have it on another model". The page is prerendered with `firstPick`, so a returning visitor saw Opus 5.5 · Medium until React hydrated and swapped in their kept pick. Now the pick is kept in storage only while it differs from `firstPick`, and a tiny script in the head (`PICK_SCRIPT`, `pick-script.ts`) marks the document when it's there. The pill stays hidden until hydration renders the kept pick, then fades in over 150 ms. A first visit, or a visitor on the default, sees the prerendered pill straight away.

## A trace page, and the lean that ran away

Imo asked for "a dev page so its like a fixture of like we can track the movement of the trackpad", to screen-record and hand over. `/dev/model-picker-trace` shows the picker alone (`bare`, no composer), a running clock to line a recording up with the trace, a trackpad view of the wheel events (blue while fingers move, orange once they read as momentum), live graphs of one wheel (the wheel events, its scroll, what it shows and where it's held, the hold, the scroll's speed, the popover's lean and where it's heading, frame times), a readout, a log, and Copy trace / Download for the last 10 s as JSON. It fits one laptop screen ("would those actually fit in a screen recording i make"). The wheels report to it through `picker-trace.ts`, only in builds with the dev tools.

Its first run found a bug the state-machine rewrite brought in: during a slow, uneven push the lean asked for about 1 pt, but each restart of its spring, now started inside Motion's frame, carried on away from its target, about 1.5 times further each time, so the popover ran off 150 to 200 pt, out from under the pointer, which closed the picker. The commit before the rewrite moved it 0.6 px on the same push. The lean's spring now starts just after the frame (a microtask), and the same push moves it 1.4 px.

## The card plays by itself

Imo: "I want to enrich the thumbnail on the homepage, mainly by making it animated ... it'll expand and go through randomly ... It's also randomized in whether it's slow or fast, so it seems super organic and natural." And: "whenever someone does click the page and it transitions into the page, the animation should smoothly stop and go back to the default unhovered position, but still maintain the last state." Asked, Imo chose no cursor ("Ghost"), a loop for as long as the card is on screen, and the demo's picks kept only for the visit.

`demo.ts` runs it. While the card is mostly on screen (60%), no doohickey is open and motion isn't reduced, the picker opens, turns two to five wheels, then closes and rests 1.6 to 3.4 s, over and over. Each turn is a gesture fed into the wheel's real motion through `PickerWheels.drive`, as a scroll would be, so it strains, clicks on, leans and moves the other wheels exactly as a hand does: a drag of one row (sometimes two) at 0.8 to 2.4 rows a second, a quarter of them first straining a little and backing off, or (35% where there's room) a flick of two to four rows that slows as momentum does. Tier and effort turn most, the lab least. The card makes no sound.

Its picks show in the card and in the open doohickey (`showPick`), but aren't stored, so a reload goes back to the visitor's own pick. Opening the doohickey stops it: a wheel mid-turn eases to its nearest row in 140 ms and the picker closes as the card flies open, so the open view starts from the demo's last pick. The card only draws its drum once it has first been seen, so the homepage loads as before.

Two fixes after Imo watched it. "it doesnt seem to blur the things behind the picker because i can still see like the composer border and send button": from lg the Doohickeys row faded its cards before the contents with a mask on the whole row, and a masked ancestor cuts a card's own glass off from what's behind it, so the popover showed the composer sharp. The fade was first a mask on just the cards that reached it, and is now no mask at all: the wall's colour laid over the cards' left edge (`carousel.tsx`), which composites as the mask did, since the cards' fills are translucent over that same wall (measured within 3/255 of the old fade, light and dark). And "If it opens, then it transitions into the page. Is it able to animate the close normally?": not quite, since the demo stopped only once the doohickey's address had changed, about 0.3 s after the click, so the picker closed in a rush as the card lifted. The click itself now stops it, so it closes in full (about 0.35 s) before the card flies, as a closed pill.

Imo then asked to record the transition frame by frame, to check the close really animates. It didn't, quite: about a tenth of a second after the click the flight hides the card, still partway closed, and flies the open card's own picker, which started closed, so the close jumped. Now the open card's picker takes over from the card's (`cardOpening`): before its first paint it starts at the card's size, slide and offset, and closes at the card's speed during the flight. Logged each frame in Chromium, the flying picker goes 0.97, 0.85, 0.42, 0.15, 0.06 open over about half a second.

And "if I'm playing around with the model ... in the doohickey page, and then I go back into the home page, it doesn't preserve the state ... But naturally it starts the looping animation". The card did come back on the visitor's pick, but its demo started turning again about a second later, while the card was still landing, so the pick hardly showed. Back from the doohickey, it now rests 2.6 to 3.6 s on what was picked there before it plays on from it.

Imo's next recording showed it plainly: the open doohickey on Opus 5.5 · Medium, and going back, the card's picker turned to Gemini mid-flight and landed on 4 Neon · High, then turned on to 4 Carbon. The card's wheels had kept a turn of their own: the demo, stopped partway through turning a wheel, eased it to its nearest row and let it land, and a landing picks, a lab going back to its last pick there (the demo's Neon), over whatever was picked since in the doohickey. I couldn't make it happen in Chromium, but nothing else in the code picks on the card. Stopping now drops every turn under way and picks nothing (`PickerWheels.halt`): a wheel mid-turn rolls back to its row, so the card keeps the last pick it showed, and the doohickey's picks come back to it.

That held for one round trip and no more: "when I went into the doohickey page again and changed the model ... and then went back home again, it went back to the first one." This one was in the open doohickey's own picker. About 0.7 s after it closed, Chrome scrolled a wheel's scroller back to the row it had last snapped to before the turn (a scroll container re-snaps to its last snap target as its layout changes), and the picker took that scroll as a turn and landed it, picking the old row again. A closed picker now ignores its wheels' scrolls unless it closed mid-turn; opening puts each scroller back on the pick's row anyway. In Chromium, three round trips in a row (High, then Extra high, then Max) each came back to the card.

A simplification pass after that (four reviewers: reuse, simplification, efficiency, altitude) left the behaviour as it was and:

- took the fade's per-card masks out for the wall-coloured overlay above, so no card's glass sits under a mask and nothing runs on the row's scroll;
- has the card, hidden under the open doohickey, jump to each pick made there (`show(pick, still)`) instead of playing every roll unseen, which had roughly doubled the drawing of a turn in the open doohickey;
- starts the demo again when the card lands back (the flight's `data-lifted` goes), not when the address changes, and rests long only then: the long rest had stuck after the first return, so scrolling the card away and back waited three seconds;
- shares the demo's random helpers with the sleep Z's (`randomBetween` and `generator` in `src/lib/seeded-random.ts`), merges each wheel's drive and its cancel, and the picker's three copies of its hover.

## The frame doesn't scroll the page

Imo: "whenever my cursor is on top of the demo section at the top, the demo frame, because I think it relies on scrolling, so I don't want to accidentally scroll the page." The open card's frame (`useScrollGuard` in `hero.tsx`) drops any wheel event over it that isn't on a wheel's scroller, a pinch zoom aside, and takes `touch-none`, so a drag on it doesn't pan the page on a phone. A wheel's scroller is the nearest scroll container of a touch on it, so the frame's `touch-action` doesn't stop the wheels turning. It replaces the picker button's own guard, which only covered the open popover. Measured in Chromium: a wheel over the frame or the closed pill used to scroll the page 120 px and now doesn't, a touch drag on it 140 px and now doesn't; the wheels still turn, and the text below still scrolls both ways.

## Less fade at the glass's edge

Imo: "Decrease the fade a bit from the fade blur of the edges of the popover." The rows dissolving into the glass's bevel at its top and bottom edges now take 70% of that fade (`edgeFade` in `drum.ts`), so a little more of each refracted row shows before it goes. Screenshots of the hovered tier wheel, light and dark, differ only along the two edges, by up to about 48 colour levels.

## A snappier spring back after a push at an end

Imo: "make the push spring back snappier". Once a push past a wheel's first or last row stops, the popover now springs home on the quicker `momentumSpring` (0.2 s, no bounce), as a flick's bump already did, instead of `leanSpring` (0.35 s). The in-list lean keeps `leanSpring`.

## A snappier spring back after a click

Imo: "Make in-list snappier". When a slow drag clicks the wheel on to its next row, and when a turn lands, the popover now springs home on the quicker `momentumSpring` (0.2 s, no bounce) instead of `leanSpring` (0.35 s). The lean following the hold's strain as you drag still uses `leanSpring`, so it still feels heavy on the way out; only the way home is quicker. Every spring back is now the 0.2 s one.
