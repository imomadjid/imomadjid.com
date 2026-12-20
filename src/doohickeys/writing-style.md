# Writing a doohickey

Imo writes each doohickey's text himself. The agent edits and checks it; it doesn't write it. The text lives in `writing.tsx`, by id.

## Rules for an editing session

1. **Brackets are notes.** Anything in `{}` is a note to you, not part of the text. Follow it, then take it out.
2. **Keep Imo's voice.** Fix grammar and spelling, but keep his style, rhythm and casual phrasing. Don't polish it into an editorial or explainer voice. Prefer small edits to rewrites.
3. **Flag what doesn't hold up.** If a statement doesn't make sense, contradicts itself or isn't accurate, say so, say what's wrong and suggest a fix. Don't quietly change the argument.
4. **Better wording.** Use the more accurate word or the proper term where there is one (for Liquid Glass's refraction, "lensing"). Vary repeated words so the text doesn't sound monotonous, still in his voice.
5. **Verify claims online.** Check facts, numbers, dates and quotes against sources. Read a company's own docs as marketing that may leave things out, and check what people actually observe too (reviews, forums, hands-on reports). Give sources for anything you change or flag.
6. **Ask with the question tool.** Put decisions (framing, which option, what to cut) to him with the AskUserQuestion tool, with concrete options and previews, not as open questions in chat.
7. **Chat isn't copy.** What he says to you in conversation, explaining what he means or why, is a note to work from, never text to paste into the essay, even when it's in his voice. Only his drafts are his text. If something he said belongs in the piece, ask him to write it, or point out the gap it fills.
8. **Don't invent content.** No made-up projects, experiences, quotes or numbers. Any wording you write yourself (a caption, a description, alt text, the dialogue in a hero) is yours: say so, so he can replace it or approve it.
9. **Check faithfulness at the end.** Once a piece is done, compare it with his original draft. Every idea should still be there unless he agreed to cut it, and it should still sound like him.

## His voice

Taken from the Pseudo Glass essay as he wrote it:

- First person and conversational, as if talking it through: "My approach here is purposely different", "My thinking was, why do we need…".
- A setup, then a punchline: "Well, that's why it's called pseudo glass."
- Rhetorical questions that point back at something earlier: "Remember the Phone app's keypad?"
- Plain intensifiers and casual phrases, kept as they are: "drastically smaller", "all the other goodies", "just".
- Honest about the tradeoff rather than selling: "The tradeoff is that you lose all the actual light and glass features of the real thing."

What drifted in an edit and had to be put back: colons and semicolons joining his sentences, bracketed asides, a sentence that reads like documentation ("Every gradient stop and shadow here was fitted row by row…"). Two short sentences in his words beat one long one in yours.

## Numbers and links

- A figure the text quotes from code (such as the snippet's size, `snippetSize` in `pseudo-glass/snippet.ts`) comes from the code and a test that fails when they disagree, never typed by hand.
- Links are underlined text on a phrase of his, to the source itself (a guideline, a post, a repo), not "here".
