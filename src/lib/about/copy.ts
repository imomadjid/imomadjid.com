// The About section's four paragraphs as plain text. Each treatment replaces a phrase of it with
// its own element (`anchored`, ./anchors.ts), so screen readers and the copy itself stay as written
// here. public/llms.txt quotes the intro and the Academy paragraph: change them there too.

export const aboutCopy = {
  intro:
    'Hey, I’m Imo. I’m a software engineer based in Jakarta, but in the fast-paced, messy world of tech we’re in, my love for design, engineering, and product is why I’d call myself a design engineer.',
  work: 'I’m a software engineer at DocDraft, building experiences that help Americans through high-stress, anxious legal situations. Before that, I was a UX engineer at Meeting.ai, where I designed and built apps across web and mobile that use AI before, during, and after meetings.',
  academy:
    'I was selected for the Apple Developer Academy, where I learned to build native experiences for the Apple ecosystem alongside world-class developers and mentors, in an environment Steve Jobs would call “insanely great.”',
  taste:
    'I want you to guess my taste in design and engineering from just playing around with this site. I’m the type of guy who cares less about what I’m building and more how to make it leave a lasting impression, something that inspires people and genuinely makes them say “wow.”',
} as const
