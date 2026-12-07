// Everything she reads lives here, so you can edit the words without touching the code.

export const content = {
  opening: {
    video: "/videos/01-owl-flight.mp4",
    eyebrow: "Owl Post",
    title: "Something is on its way to you",
    note: "Sound on · headphones if you have them",
    beginLabel: "Tap to begin",
    skipLabel: "Skip",
  },

  gate: {
    eyebrow: "A letter is waiting",
    prompt: "Type the name someone used to call you",
    placeholder: "your name…",
    answer: "Elfie", // checked case-insensitively, spaces ignored
    submitLabel: "Alohomora",
    hintLabel: "Need a hint?",
    hintCaption: "The letters got jumbled by a mischievous spell",
    reshuffleLabel: "shuffle again",
    wrong: [
      "The lock didn't budge. Try again.",
      "Not quite. Think of who used to say it.",
      "Close the book and think for a moment…",
      "That's not the one. The hint might help.",
    ],
    opening: "Alohomora…",
  },

  letter: {
    envelopeTo: "For Elfie",
    envelopeNote: "Delivered by owl, opened by you",
    sealLetter: "E",
    openLabel: "Break the seal",
    greeting: "Dear Elfie,",
    // One string per paragraph. Replace these with your own words.
    paragraphs: [
      "[Start here. Say the thing you most want her to know.]",
      "[A memory you two share. Something small and specific works best.]",
      "[What you hope for her from here on.]",
    ],
    signOff: "Always,",
    signature: "[your name]",
    footer: "Mischief managed.",
  },
};
