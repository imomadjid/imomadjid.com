type Round1 = { verdict: 'love' | 'maybe' | 'note'; note?: string }

/** Imo's round-1 verdicts and notes on the concepts that stayed, shown on each card. */
const answers = new Map<string, Round1>([
  ['ink-squiggle-messy', { verdict: 'maybe' }],
  [
    'ink-timeline-bracket',
    {
      verdict: 'love',
      note: 'i like this but shouldnt replay the enter animation on hover. instead, can we make like a ripple effect when hovered like from left to right the letters become "brighter" and like bolder in a wave rightwards and the scribble underneath also the color sort of shines across.',
    },
  ],
  ['ink-jakarta-sketch', { verdict: 'maybe' }],
  [
    'ink-messy-tidies',
    {
      verdict: 'love',
      note: 'i like this, but when not interacting, it should already be like sort of naturally floating and be animated in a messy animated state slowly. not something eratic so its still visible. only when pressed should it do the crazier animations. the goal is again if looked at without interacting shouldnt look like a boring text block. also it seems when spamming the word it like has no limits so it crashes the page.',
    },
  ],
  [
    'ink-wow-pop',
    {
      verdict: 'love',
      note: 'it should continually have the holographic sheen. also when pressed, it doesnt need to do its own per letter wave but rather i want a glimm wave with html in canvas originating from the wow. https://glimm.dev/ https://glimm.dev/#best-practices  https://github.com/nomanjack/glimm-skill',
    },
  ],
  [
    'ink-letters-shove',
    {
      verdict: 'maybe',
      note: 'again, the goal is for it to naturally look better without interacting. the interacting stuff is a plus sure but this still looks like a boring text block',
    },
  ],
  [
    'ink-tidy-game',
    {
      verdict: 'love',
      note: 'i dont want an obvious reset button. i like the implicit one of the tidy up with the dotted frame better. but again this suffers from the problem i said where it still looks like a boring text block',
    },
  ],
  [
    'live-map-card',
    {
      verdict: 'love',
      note: 'would rather have a leading pill next to jakarta of like a yes small colored map of like greater jakarta where you can see the jakarta bay water. not supposed to be an exact marker or have any labels. just recreate from maps using svg and make sure its accurate. base the colors and liek gradients and stuff from apple maps. should be both light and dark mode.',
    },
  ],
  [
    'live-java-zoom',
    {
      verdict: 'love',
      note: 'ok i actually really like this, the hover trigger should be on the jakarta word too.  also i dont want any container of the illustration to be like clipping or like overflow hiding the parts of the illustrationso that their enter animations are not cut off',
    },
  ],
  [
    'live-flight-arc',
    {
      verdict: 'love',
      note: 'this is really cool. use a plane icon though. do the number animations use script because the animation looks a bit weird. the trail of the airplane should be colored. for americans it should be miles',
    },
  ],
  [
    'live-rain',
    {
      verdict: 'love',
      note: 'can we actually get a free weather api for jakarta so like theres an animation for different weathers. and i want the animation to be constant, not only on hover',
    },
  ],
  ['live-coordinates', { verdict: 'maybe' }],
  ['live-clock', { verdict: 'maybe' }],
  [
    'live-sky-window',
    {
      verdict: 'love',
      note: "actually please take a look at https://dribbble.com/luyuhang's designs because his widgets are really nice and i want to sort of copy the style https://apps.apple.com/us/app/touch-time-world-clock/id6753721487",
    },
  ],
  ['live-time-of-day-word', { verdict: 'love' }],
  [
    'live-sleep-api-chip',
    {
      verdict: 'love',
      note: 'oh this is interesting, but i would prefer not the text shift on the animation',
    },
  ],
  [
    'live-postmark-stamp',
    {
      verdict: 'maybe',
      note: 'feel like if there is a stamp, then jakarta deserves better than just a vague map outline. also dont like certain hints like "yours at the bottom of the homepage"',
    },
  ],
  [
    'live-boarding-pass',
    {
      verdict: 'love',
      note: 'ok yeah this is cool but feel like our mental model should be like this ticket should sort of be visible as a tiny icon like leading or trailing then when jaakrta is hovered will zoom into the ticket. again so that it doesnt look like a boring text block',
    },
  ],
  [
    'live-inline-avatar',
    {
      verdict: 'maybe',
      note: 'feel like this can be an easter egg like if a person spams my image, then over my profile i can have https://i.pinimg.com/1200x/79/9b/3b/799b3b899bbccd41ac9cef7a6caba3e9.jpg then like it sort of jumpscares and like zooms in really big and then disappears',
    },
  ],
  [
    'objects-globe',
    {
      verdict: 'love',
      note: 'for globes i like to use https://github.com/shuding/cobe https://cobe.vercel.app/ also feel like on press should expand the globe to actualy see where it is on the map',
    },
  ],
  ['objects-wave-hand', { verdict: 'love' }],
  [
    'objects-scales',
    {
      verdict: 'love',
      note: 'i like the sticker style https://uiarc.dev/components/sticker-peel https://metalforge.xyz/sticker https://reactbits.dev/animations/sticker-peel https://iamnoman.com/stickers',
    },
  ],
  ['objects-meeting-trio', { verdict: 'maybe' }],
  ['objects-wow-fall', { verdict: 'maybe' }],
  [
    'objects-wind-up-wow',
    {
      verdict: 'maybe',
      note: "ok this is kinda cool but kinda confused on how this connects to a wow. maybe if like the o's grow or something? also there seems to be slight layout shifting when it unwinds as the letters grow",
    },
  ],
  [
    'objects-web-mobile-morph',
    {
      verdict: 'love',
      note: 'this is pretty cool. would be cooler if the illustration used is like an actual accurate illustration of like an iphone that morphs into a macbook then ipad then iphone duo. or like get the sf symbols of each device and morph between them',
    },
  ],
  [
    'objects-hey-word',
    {
      verdict: 'maybe',
      note: 'again because this isnt noticeable, the only way i can think of to not make it seem like aboring text block is to occasionalymake it animate by itself',
    },
  ],
  [
    'stickers-wow-peel',
    {
      verdict: 'love',
      note: 'i really like the rainbow animation of the wow. the sticker peel should be able to be done with a click and not just with a drag for accesibility reasons',
    },
  ],
  [
    'stickers-company-vinyl',
    {
      verdict: 'maybe',
      note: 'if we want it to be like this, then it should be holo and the sticker should trace the outline of the logos and the text like real stickers instead of boring pill ones',
    },
  ],
  [
    'stickers-academy-corner',
    {
      verdict: 'love',
      note: 'feel like theres a lot of apple sticker graphics available online like the famous hello script and maybe even from inspo from https://basicappleguy.com/',
    },
  ],
  ['stickers-apple-peel-keep', { verdict: 'love' }],
  [
    'stickers-puffy-name',
    {
      verdict: 'maybe',
      note: 'i like dynapuff but i was thinking of something more like its first my imo logo then each individual shape of the imo logo since its 3 shapes will morph to the normal Imo text',
    },
  ],
  [
    'stickers-label-tape',
    {
      verdict: 'maybe',
      note: 'i kinda like clear and departure mono but i questio if this is the best like graphic and design to represent a role. maybe do another parallel quick inspiration pass n these types of specific part. you might not find any at all so just tell me and sure im ok with this unless you can come up with something better or alternatives yourself',
    },
  ],
  [
    'stickers-holo-foil',
    {
      verdict: 'love',
      note: 'these are cool but the colors should be more contrasty. in light theyre too dark and muddy and in dark mode theyre too light and pastel',
    },
  ],
  ['stickers-messy-bomb', { verdict: 'love' }],
  [
    'stickers-fridge-magnets',
    {
      verdict: 'love',
      note: 'ok yeah this is kinda cool. feel like the enter animation can be made more like as if they are assembled r being stuck on',
    },
  ],
  [
    'type-play-dough',
    {
      verdict: 'love',
      note: 'maybe should subtly shimmer to hint for the interaction so users actually hover over it',
    },
  ],
  [
    'type-geist-hearts',
    {
      verdict: 'note',
      note: 'oh geist mono here and rose hearts are kinda cool. but i kinda want you to remove the "worthy of being called" cuz that sounds kinda corny.',
    },
  ],
  ['type-recursive-trio', { verdict: 'maybe' }],
  [
    'type-figma-how',
    {
      verdict: 'love',
      note: 'oh i really like this. i feel like the copy should just be the blue figma frame',
    },
  ],
  [
    'type-honk-wow',
    {
      verdict: 'maybe',
      note: 'this is cool but the font looks way too different. a like super thick rounded inflated font would be better or like the highest weight possible for allo. because the morph to the other font looks off',
    },
  ],
  [
    'type-fungal-messy',
    {
      verdict: 'love',
      note: 'this is rally cool. would be cooler if like mushrooms were to grow or something. would',
    },
  ],
  [
    'type-fast-paced',
    {
      verdict: 'love',
      note: 'feel like we can do a lot with "fast-paced" like a constantly animating "fast" animation or somehting',
    },
  ],
  [
    'type-name-sweep',
    {
      verdict: 'maybe',
      note: 'dont really understand the use of this. but i really like the dia like animation in https://sanyam.sh/ of his name entering in',
    },
  ],
  [
    'type-steve-1984',
    {
      verdict: 'love',
      note: 'use like a leading steve jobs glasses icon and the steve jobs use like the classic serif font that was used in like apple all the time back then. also the copy i dont like like "even steve jobs would love" is there someting less cringe. still would like to use steve\'s name',
    },
  ],
  [
    'type-letterpress',
    {
      verdict: 'love',
      note: 'i feel like the impression effect can be a lot better. like with innter shadows. like the text bg should be just a tiny slightly darker than the background and like the top inner/inset shadow is like lighter and the bottom one is the dark one',
    },
  ],
  [
    'type-glow-impression',
    {
      verdict: 'love',
      note: 'oh this is so cool. i feel like the hint should be better because it looks kinda weird being in between the text lines. and it should be like "switch to light mode to charge!" and the charge percentage instead of showing explicitly, it should be like first of faster and also like the text is mask like a bar grows to the right. also in light mode the hint should be like "i glow in the dark!"',
    },
  ],
  [
    'type-three-inks',
    { verdict: 'love', note: 'cool but again at rest they need to be way more contrasty' },
  ],
  ['type-how-leans', { verdict: 'love' }],
  [
    'work-browser-preview',
    { verdict: 'maybe', note: 'cool but dont like the little captions under' },
  ],
  [
    'work-academy-seal',
    {
      verdict: 'love',
      note: 'really cool but the morph can be made a lot cleaner. like maybe if the glass of the pill was taken off of the text. use cohort and year too',
    },
  ],
  [
    'work-pen-sketch-pill',
    {
      verdict: 'love',
      note: 'oh this is cool. would be better if the sketch was like vaguely the company logo',
    },
  ],
])

/** A concept's round-1 answer, if it had one. */
export const round1Of = (id: string) => answers.get(id)
