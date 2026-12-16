// Imo's round-3 answers, shown on each card under round 4's changes.
type Round3 = { verdict: 'love' | 'maybe' | 'nope'; note?: string }

const answers = new Map<string, Round3>([
  ['ink-timeline-bracket', { verdict: 'love' }],
  ['ink-wow-pop', { verdict: 'love', note: 'lets go for the holo foil one' }],
  ['ink-letters-shove', { verdict: 'love' }],
  [
    'live-java-zoom',
    { verdict: 'maybe', note: 'ok hmm this isnt as good as i thought it was gonna be' },
  ],
  [
    'live-flight-arc',
    {
      verdict: 'love',
      note: 'in dark mode the plane should be white fill with the main dark bg as the outline. also no shadow',
    },
  ],
  [
    'live-inline-avatar',
    {
      verdict: 'love',
      note: 'my pic should have the same like easing as the hands and at the end should just disappear fade so like they dont really get a good long look at me. like right now it seems it pauses when its really big',
    },
  ],
  [
    'live-rain',
    {
      verdict: 'love',
      note: 'i really like the 3d style of the icons. but can we try to recreate them ourselves so that it doesnt seem like its just a single cloud over the word jakarta? and also i feel like the weather effects itself like occational lightning and haze and like rain particle effects can be made a whole lot nicer',
    },
  ],
  [
    'objects-globe',
    {
      verdict: 'love',
      note: 'i think i like this better as the leading thing in front of jakarta but i think we need to refine the animation better. also, i dont like the satellite view, is there like a classic vector view you know like in apple maps',
    },
  ],
  ['objects-wave-hand', { verdict: 'love' }],
  [
    'objects-scales',
    {
      verdict: 'love',
      note: 'i like the drafting itself but the position shouldnt be next to the glass pill of docdraft',
    },
  ],
  [
    'objects-web-mobile-morph',
    {
      verdict: 'love',
      note: 'i like this, but instead of meeting ai, i think we should place it in between "apple" and "environment"',
    },
  ],
  [
    'stickers-academy-corner',
    { verdict: 'love', note: 'this looks great! the "hello" looks kinda off though' },
  ],
  ['stickers-puffy-name', { verdict: 'love' }],
  ['stickers-messy-bomb', { verdict: 'love' }],
  ['type-geist-hearts', { verdict: 'love' }],
  [
    'type-recursive-trio',
    {
      verdict: 'love',
      note: 'ooh lets combine the serif + mono with the marks. but the design engineering i want to use the Hearts in the dots one',
    },
  ],
  ['type-figma-how', { verdict: 'love', note: 'can you add an italic button alongside the bold' }],
  ['type-honk-wow', { verdict: 'love' }],
  ['type-fast-paced', { verdict: 'love' }],
  ['type-steve-1984', { verdict: 'love' }],
  [
    'type-glow-impression',
    {
      verdict: 'love',
      note: 'remove the i glow in the dark hint. in the tooltip add the charge percentage as a scritto animation like to the left of the text with a dot separator',
    },
  ],
  [
    'work-browser-preview',
    {
      verdict: 'love',
      note: 'its ok the binus academy restriction is for like so theres no automation to sign up for things. for like crawling and capturing the side its fine go ahead and do it. for the browser window, can you add somehting to the top right side so it balances the search bar. right now because of the traffic lights it looks off center. or like empty space is fine too just to make the search bar centered. for truncation if needed, do a fade truncation instead of a ... one.',
    },
  ],
  ['work-pen-sketch-pill', { verdict: 'love' }],
])

export const round3Of = (id: string) => answers.get(id)
