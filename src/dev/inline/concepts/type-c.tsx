import type { InlineConcept } from '../kit'
import { GlowImpression } from '../type/glow'

export const concepts: InlineConcept[] = [
  {
    id: 'type-glow-impression',
    name: 'Glow-in-the-dark impression',
    lens: 'Colour & material',
    note: '“lasting impression” is printed in phosphorescent ink. In light mode the words are their own charge bar: green fills them from the left, quickly at first and then a trickle. In dark mode there is no bar: the whole phrase glows, breathing slowly, and as the charge is spent only its brightness falls, down to a faint glow that stays. Hover the phrase and the site’s glass tooltip (the wand’s) trails the pointer with the charge, rolling over as it changes, before what a press does: “64% · Try switching to dark mode”, and a click switches the theme; in dark mode it reads “Recharge in light mode” and a click goes back. With the keyboard, or a tap on a touch screen, the tooltip sits above the phrase, and on touch the first tap shows it and the second switches. In dark mode a hover also flares the glow. The chips skip the wait.',
    changed:
      'The handwritten “i glow in the dark!” note and its arrow are gone. The tooltip now leads with the charge, “64% · Try switching to dark mode”, its figures rolling over with Scritto as the ink charges or fades.',
    Demo: GlowImpression,
  },
]
