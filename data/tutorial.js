// =====================================================================
// data/tutorial.js — the guided tutorial at the start of every new game.
//
// The tutorial is a list of STEPS, played in order. Edit the text, add,
// remove or reorder steps here: no code changes needed. (The code that
// runs them is systems/Tutorial.js.)
//
// Each step can have:
//   id         a short name, used by `ifBookClosed` / `ifUndo` to jump
//              back to a step (so reordering steps doesn't break them)
//   message    the instruction shown on screen (see messageSize below). Coloured
//              words: {blue:word} = symbol ink blue, {purple:word} =
//              connecting ink purple. (Several words work too:
//              {blue:two words}.)
//   highlight  what glows to show where to click (a list):
//                "drawButton", "startButton", "mana",
//                "symbolPot", "connectPot", "undo", "clear", "save"
//   book       what's available in the spell book during this step:
//                spells: which entries are shown on the left page
//                tools:  which tools can be used ("symbolPot",
//                        "connectPot", "undo", "clear", "save")
//              (no `book` = the book works normally)
//   trace      symbols whose faint outline is shown on the page to
//              trace over, e.g. ["fire"] or ["fire", "split"]
//   guideLine  true = a faint dotted line between the traced symbols
//   noBook     true = the book can't be opened during this step
//   unlock     symbols learned when this step starts, e.g. ["split"]
//   clearPage  true = the drawing page starts blank in this step (not when
//              coming BACK to it after an undo)
//   wakeGoblin true = the tutorial goblin starts fighting in this step
//   showStart  true = the Start Wave button replaces Skip Tutorial
//   once       true = shown only the first time: if the player comes
//              back through this part (e.g. after an undo), it's skipped
//
//   doneWhen   what finishes the step:
//                "bookOpened"   the spell book is opened
//                "symbols"      every symbol in `trace` is drawn and recognised
//                "connected"    the traced symbols are linked into a working spell
//                "saved"        the spell is saved (quill or Enter)
//                "cast"         a spell is fired (spellHas: "split" = only one with Split)
//                "continue"     a click, or `wait` seconds pass
//                "goblinDead"   the tutorial goblin is defeated
//                "waveStarted"  the Start Wave button is clicked (ends the tutorial)
//   wait         seconds for "continue" steps
//   ifBookClosed if the book is closed during this step, go back to this
//                step (and the drawing is cleared)
//   ifUndo       if undo or clear is used during this step, go back to this step
// =====================================================================

const TUTORIAL_STEPS = [
  {
    id: "openBook",
    message: "Draw a spell.",
    highlight: ["drawButton"],
    doneWhen: "bookOpened",
  },
  {
    id: "drawFire",
    message: "Draw an {blue:element}.",
    book: { spells: ["fire"], tools: ["symbolPot"] },
    trace: ["fire"],
    doneWhen: "symbols",
    ifBookClosed: "openBook",
  },
  {
    id: "mistakes",
    once: true, // after an undo, drawing Fire again goes straight to "Save"
    message: "The hourglass undoes your last stroke, and the page flip clears everything.",
    highlight: ["undo", "clear"],
    book: { spells: ["fire"], tools: ["symbolPot", "undo", "clear"] },
    doneWhen: "continue",
    wait: 4,
    ifBookClosed: "openBook",
    ifUndo: "drawFire",
  },
  {
    id: "saveFire",
    message: "Save to continue.",
    highlight: ["save"],
    book: { spells: ["fire"], tools: ["symbolPot", "undo", "clear", "save"] },
    doneWhen: "saved",
    ifBookClosed: "openBook",
    ifUndo: "drawFire",
  },
  {
    id: "castFire",
    message: "Point and click to release.",
    noBook: true,
    doneWhen: "cast",
  },
  {
    id: "openBook2",
    message: "Now add a modifier.",
    highlight: ["drawButton"],
    doneWhen: "bookOpened",
  },
  {
    id: "drawBoth",
    message: "Modifiers can make elements stronger.",
    unlock: ["split"],
    clearPage: true,
    book: { spells: ["fire", "split"], tools: ["symbolPot", "connectPot", "undo", "clear"] },
    trace: ["fire", "split"],
    doneWhen: "symbols",
    ifBookClosed: "openBook2",
  },
  {
    id: "connect",
    message: "Use different ink to {purple:connect} the spells.",
    highlight: ["connectPot"],
    book: { spells: ["fire", "split"], tools: ["symbolPot", "connectPot", "undo", "clear"] },
    guideLine: true,
    doneWhen: "connected",
    ifBookClosed: "openBook2",
    ifUndo: "drawBoth",
  },
  {
    id: "saveSplit",
    message: "Save to continue.",
    highlight: ["save"],
    book: { spells: ["fire", "split"], tools: ["symbolPot", "connectPot", "undo", "clear", "save"] },
    doneWhen: "saved",
    ifBookClosed: "openBook2",
    ifUndo: "drawBoth",
  },
  {
    id: "castSplit",
    message: "Point and click to release.",
    noBook: true,
    doneWhen: "cast",
    spellHas: "split",
  },
  {
    id: "mana",
    message: "Mind your mana! Many modifiers can be added to an element, but the more you add, the more it costs.",
    highlight: ["mana"],
    noBook: true,
    doneWhen: "continue",
    wait: 4,
  },
  {
    id: "goblin",
    message: "Defeat the goblin.",
    wakeGoblin: true,
    doneWhen: "goblinDead",
  },
  {
    id: "startWave",
    message: "Start the wave when you're ready.",
    highlight: ["startButton"],
    showStart: true,
    doneWhen: "waveStarted",
  },
];

// How the tutorial looks and a few settings.
const TUTORIAL = {
  enabled: true,              // false = new games skip straight to the wave 1 break
  goblinType: "goblin",
  goblinOffset: { x: 170, y: -20 }, // where the goblin stands, from the player (map pixels)
  // Words marked {blue:…} / {purple:…}. Brighter than the book's inks
  // (BOOK_INK_SYMBOL / BOOK_INK_CONNECT) so they read on the black outline.
  colours: {
    blue: [70, 140, 255],
    purple: [175, 95, 235],
  },
  // The instruction sits just above the spell slots (book closed), or just
  // above the book (book open), shrinking only if a long message wouldn't
  // fit there.
  messageSize: 32,            // instruction text size (screen units)
  messageMinSize: 20,         // the smallest it may shrink to
  messageGap: 10,             // space between the message and the slots / book
  messageTop: 8,              // book open: the message never goes higher than this
  messageMaxWidth: 1000,      // lines wrap at this width (or 90% of the screen)
  messageLineGap: 1.2,        // line spacing (x the text size)
  continueText: "click to continue",
  continueSize: 18,
  tryAgainText: "Try again",  // in the book when a drawing isn't recognised (or isn't this step's spell)
  // Trace outlines (the symbol pictures from assets/ui/symbols/, in the
  // symbol ink colour, faint). Sizes and places are fractions of the
  // drawing page: one symbol sits in the middle; two sit side by side.
  traceOpacity: 0.25,
  traceHeight: 0.3,           // how tall a traced symbol is (x the page height)
  traceY: 0.42,               // its middle, from the top of the page
  traceTwoX: [0.26, 0.74],    // middles of two side-by-side symbols (x the page width)
  traceOneWidth: 0.7,         // the widest a single traced symbol may be (x the page width)
  traceTwoWidth: 0.4,         // the widest each of two side-by-side symbols may be
  // The dotted line between Fire and Split in the "connect" step.
  guideOpacity: 0.6,
  guideDotGap: 8,             // screen units from one dot to the next
  // Highlighted buttons / tools / bars: a big outline in outlineColour,
  // and every so often the thing grows a little and shrinks back, to
  // catch the eye.
  outlineColour: [255, 255, 255],
  outlineSize: 6,             // how thick the outline is (screen units)
  pulseGrow: 0.15,            // at the biggest, 15% bigger than normal
  pulseTime: 0.6,             // seconds to grow and shrink back
  pulseRest: 0.6,             // seconds at normal size before the next one
  // The skip button (drawn from button_start_wave.png with its words
  // wiped, then this written on it in Pixelify Sans).
  skipText: "Skip Tutorial",
  skipTextSize: 11,           // art pixels
  skipTextColour: [16, 52, 78],
};
