type Round2 = { verdict: 'love' | 'maybe'; note?: string }

/** Imo's round-2 verdicts and notes on the concepts that stayed, shown on each card. */
const answers = new Map<string, Round2>([
  ['ink-timeline-bracket', { verdict: 'love' }],
  [
    'ink-messy-tidies',
    {
      verdict: 'love',
      note: 'i feel like this style is a bit too similar to the fridge magnet one. maybe we should make it like each letter is different fonts and like weights and like italicized or regular. and the fonts should be distinct like mono, sans, serif, slab, gothic, handwriting, cursive, script, etc etc theres a lot to do. and on press will like randomize the font, like cycling then settling, not just a single press and just change the font immediately so its more fun',
    },
  ],
  [
    'ink-wow-pop',
    {
      verdict: 'love',
      note: 'can the glimm center come out from the wow itself? is that possible? if theres no way way to do  it then this is fine. also can the wow gradient itself be more of what traditional an iridescent gradient looks like. it looks fine now but we are so close to making it perfect go and make variations for me to pick',
    },
  ],
  [
    'ink-letters-shove',
    {
      verdict: 'love',
      note: 'feel like this should be like the refrigerator magnet style for the letters',
    },
  ],
  ['live-map-card', { verdict: 'maybe' }],
  [
    'live-java-zoom',
    {
      verdict: 'love',
      note: 'can we sorta combine this with the "A little map of Jakarta’s bay, leading the city"? like maybe this one should be like a full color texture earth type graphic like apple maps but instead of java, should be like zoomed in on jakarta, then when hovered shows indonesia. i also feel like the map of jakarta should sort of have a nice faded effect at the edge thatt goes below the surrounding stuff. similar to what i did in https://www.docdraft.ai/texas in the texas state outline illustration in the heading',
    },
  ],
  ['live-flight-arc', { verdict: 'love', note: 'add a little white outer outline to the plane' }],
  [
    'live-rain',
    {
      verdict: 'love',
      note: 'this looks really good. but i feel like the graphics can be better. like find illustrations online of like minimalist 3d weather styles. i also dont think we should distinguish between day and night because the illustration might get too complicated',
    },
  ],
  [
    'live-inline-avatar',
    { verdict: 'love', note: 'my face should also grow and like approach the user' },
  ],
  [
    'objects-globe',
    {
      verdict: 'maybe',
      note: 'this is cool, but can it be combined with like the jakarta map thing above',
    },
  ],
  ['objects-wave-hand', { verdict: 'love' }],
  [
    'objects-scales',
    {
      verdict: 'maybe',
      note: 'i do feel like for docdraft there should be a graphic or illustration but the current one here just doesnt seem right',
    },
  ],
  [
    'objects-web-mobile-morph',
    {
      verdict: 'love',
      note: 'ok please refine it so that it actually looks like the devices better. also for the backgrounds, use like the wallpapers that come from the default apple one. like the iphone one should be the iphone 18 pro wallpaper, the ipad pro wallpaper should be the newest ipad pro wallapper, then the macbook pro should be the newest ipad propled dynamic island design and wallpaper. also please add an iphone duo thats closed. add a variant where instead of like realistic graphics like this, we use sf pro icons.',
    },
  ],
  [
    'stickers-company-vinyl',
    {
      verdict: 'maybe',
      note: 'ok this doesnt really look like actual holographic stickers and just look like overdone rainbow stickers. also it doesnt actually look like its like a classic white outline sticker',
    },
  ],
  [
    'stickers-academy-corner',
    {
      verdict: 'maybe',
      note: 'can you actually search for real like apple sticker designs but you might need to search cleverly because you might just get like a bunch of apple logo stickers that people get from the device boxes. like the current stickers here look cool and we are close but seem overdone and ike i just want it to be accurate like apple stickers like people get from apple park',
    },
  ],
  [
    'stickers-puffy-name',
    {
      verdict: 'love',
      note: 'the color should be normal color of the text, not multicolor. also can we sort of make the morph better because it looks kinda off right now',
    },
  ],
  ['stickers-messy-bomb', { verdict: 'love' }],
  [
    'stickers-fridge-magnets',
    {
      verdict: 'maybe',
      note: 'pretty cool, but shouldnt be for imo. the fridge magnets i feel like should be in the playing around. also i feel like the 3d effect of the fridge magnet can be better because it just looks like a hard shadow',
    },
  ],
  [
    'type-geist-hearts',
    {
      verdict: 'love',
      note: 'i would like for in default there are like hearts without needing any interaction first',
    },
  ],
  [
    'type-recursive-trio',
    {
      verdict: 'maybe',
      note: 'hmm is there a better varation to sort of differentiate design engineering and product without overdoing it?',
    },
  ],
  [
    'type-figma-how',
    {
      verdict: 'love',
      note: 'feel like the glass bar shouldnt need the font name since theres already the blue one.',
    },
  ],
  ['type-honk-wow', { verdict: 'love', note: 'ok this is pretty cool' }],
  [
    'type-fungal-messy',
    { verdict: 'maybe', note: 'this looks cool but feel like the other messy one is better' },
  ],
  ['type-fast-paced', { verdict: 'love' }],
  [
    'type-steve-1984',
    {
      verdict: 'love',
      note: 'why is it mentioning like "anything else ive known in indnesia" that sounds kinda cringe. that was just like context. how about somethingsimple like "... developers and menotors in an environment Steve JObs would call ..." no "unlike..." .. also can we improve the steve jobs glasses because it looks like a stock vector graphic. make it like a tabler icon (but not a tabler icon)',
    },
  ],
  [
    'type-letterpress',
    {
      verdict: 'love',
      note: 'look up "debossed" effect online for inspiration and to make the effect better here because it still looks off.',
    },
  ],
  [
    'type-glow-impression',
    {
      verdict: 'love',
      note: 'in dark mode, the charge going down shouldnt be the masked horizontal progress thing, only the brightness. the charge effect should only be in light mode. remove the weird black frame hover effect in light mode, and make it so that theres a glass tooltip like when hovering on lasting impression says "Try switching to dark mode" and when pressed should switch to dark mode',
    },
  ],
  ['type-how-leans', { verdict: 'maybe' }],
  [
    'work-browser-preview',
    {
      verdict: 'love',
      note: 'the windows shouldnt show up within the pills. it should only show on hover. also the recording for docdraft seems off. also for apple should it be https://developeracademy.apps.binus.ac.id/. other than that, refine the window design even more because if you look, the traffic lights for macos 27 are now more glassy (look online for images) and like for the long apple url it looks off. also the tooltip window thing should have like a following the cursor effect when my mouse moves around with a slight elasticity to it',
    },
  ],
  [
    'work-pen-sketch-pill',
    {
      verdict: 'maybe',
      note: 'this should ONLY be the enter animation, the final state should be the glass one. no hover effect too',
    },
  ],
])

export const round2Of = (id: string) => answers.get(id)
