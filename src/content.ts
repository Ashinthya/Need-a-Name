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
    // Spoken from the dark behind the doors.
    voice: "What is the name someone used to call you?",
    prompt: "Only one name opens this door.",
    touchLabel: "touch here and write your name",
    writeLabel: "Write your name in the book",
    answer: "Elfie", // checked case-insensitively, spaces ignored
    submitLabel: "Alohomora",
    hintLabel: "Need a hint?",
    hintCaption: "The page remembers your name, but not its order",
    reshuffleLabel: "shuffle again",
    wrong: [
      "No such name in the book.",
      "The ink won't hold that name. Think of who used to say it.",
      "The page stays blank. Try again…",
      "Not that one. The book might give you a hint.",
    ],
    welcome: "Welcome back.",
    // Already written in the Book of Admittance, in faded ink.
    pastNames: {
      left: [
        "Hannah Abbott",
        "Susan Bones",
        "Terry Boot",
        "Lavender Brown",
        "Justin Finch-Fletchley",
        "Seamus Finnigan",
        "Hermione Granger",
        "Neville Longbottom",
        "Parvati Patil",
      ],
      right: ["Harry Potter", "Dean Thomas", "Ronald Weasley"],
    },
  },


  // Chapter 1. Floating candles in the Great Hall; each one lights a memory.
  // photo: a file in public/photos (e.g. "/photos/first-day.jpg"), or "" for
  // a placeholder frame.
  hall: {
    eyebrow: "The Great Hall",
    title: "Every candle holds a memory",
    instruction: "Tap a candle to light it",
    progress: "{lit} of {total} lit",
    closeLabel: "Let it float back",
    doneTitle: "Every one of them is still burning.",
    continueLabel: "Follow the light",
    // The 3D models' licences ask for credit.
    credits: "Great Hall model by Tigerar1 · candles by LiliumLetifer and Batuhan13 (CC BY 4.0)",
    memories: [
      { photo: "", caption: "[A memory. The day, the place, one detail.]" },
      { photo: "", caption: "[Another memory.]" },
      { photo: "", caption: "[Something that made you both laugh.]" },
      { photo: "", caption: "[A quiet moment you still think about.]" },
      { photo: "", caption: "[A trip, a meal, a song.]" },
      { photo: "", caption: "[One more.]" },
    ],
  },

  // Chapter 2. The map stays blank until she says the words, then footprints
  // walk between your places. x / y are where each place sits on the map, in %.
  map: {
    eyebrow: "Messrs. Moony, Wormtail, Padfoot & Prongs present",
    title: "The Map of Us",
    prompt: "Touch your wand to the parchment and say the words",
    placeholder: "I solemnly swear…",
    passphrase: "I solemnly swear that I am up to no good",
    hintLabel: "Forgot the words?",
    wrong: "The parchment stays politely blank. Try again.",
    nextLabel: "Follow the footprints",
    closeLabel: "Mischief managed",
    places: [
      { name: "[Where we met]", note: "[One line about it.]", x: 16, y: 72 },
      { name: "[First date]", note: "[One line about it.]", x: 34, y: 30 },
      { name: "[Our place]", note: "[One line about it.]", x: 55, y: 62 },
      { name: "[A trip]", note: "[One line about it.]", x: 72, y: 24 },
      { name: "[Somewhere that matters]", note: "[One line about it.]", x: 85, y: 70 },
    ],
  },

  // Chapter 3. She dives into the Pensieve and relives memories one by one.
  pensieve: {
    eyebrow: "The Pensieve",
    title: "Some memories are worth keeping",
    enterLabel: "Lean in",
    nextLabel: "Another memory",
    leaveLabel: "Rise out",
    memories: [
      { title: "[A memory]", text: "[Tell it the way you remember it.]", photo: "" },
      { title: "[Another memory]", text: "[What happened, and what it meant.]", photo: "" },
      { title: "[One more]", text: "[The small details are the best part.]", photo: "" },
    ],
  },

  // Chapter 4. The mirror shows what you wish for her.
  mirror: {
    eyebrow: "The Mirror of Erised",
    inscription: "Erised stra ehru oyt ube cafru oyt on wohsi",
    title: "It shows the deepest desire of your heart",
    lookLabel: "Look into the mirror",
    intro: "[When I look into it, I see you…]",
    wishes: [
      "[…happy, in a way that has nothing to do with anyone else.]",
      "[…doing the thing you always talked about.]",
      "[…surrounded by people who see how special you are.]",
      "[…and never doubting yourself again.]",
    ],
    closing: "It does not do to dwell on dreams and forget to live.",
    leaveLabel: "Step away",
  },

  // Chapter 5. Her Patronus forms out of silver light, then leads her to the
  // letter. animal: any emoji; its silhouette becomes the Patronus.
  patronus: {
    eyebrow: "Expecto Patronum",
    title: "Think of your happiest memory",
    note: "…and hold on to it.",
    castLabel: "Expecto Patronum",
    caption: "[The happy memory that makes yours]",
    followLabel: "Follow it",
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
