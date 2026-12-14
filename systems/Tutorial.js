// =====================================================================
// systems/Tutorial.js — runs the steps in data/tutorial.js.
//
// A Tutorial exists only while the tutorial is running (game.tutorial;
// null the rest of the time). It's started by Game.startRun() at the
// beginning of every new game, and ends when the Start Wave button is
// clicked in the last step, or when Skip Tutorial is pressed
// (Game.endTutorial). Nothing about it is saved: a new game always
// starts again from step 1.
//
// HOW A STEP FINISHES
// Every frame, Game.update calls tutorial.update(dt, game, intent).
// The intent carries what happened in the spell book this frame
// (intent.book, filled in by sketch.js, because the book is local UI):
//   open        is the book open right now?
//   closed      was it closed this frame?
//   symbols     ids of the symbols recognised on the page
//   spell       the spell the page builds right now (or null)
//   undid       undo or clear was used this frame
//   saved       the spell was saved this frame
//   continued   a "click to continue" click happened this frame
// and the Game adds its own events (a spell was cast) with note().
// The step's `doneWhen` says which of these finishes it.
//
// The rest of the game asks the tutorial questions instead of reading
// the steps itself: bookAllowed(), toolAllowed(), spellShown(),
// highlighted(), showStartButton().
// =====================================================================

// The tool names used in data/tutorial.js → the spell book's own names
// for them (BOOK_TOOLS in config.js).
const TUTORIAL_TOOL_NAMES = {
  symbolPot: "potSymbol",
  connectPot: "potConnect",
  undo: "hourglass",
  clear: "pageClear",
  save: "quill",
};

class Tutorial {
  constructor(game) {
    this.index = 0;     // which step (position in TUTORIAL_STEPS)
    this.time = 0;      // seconds spent in this step
    this.events = [];   // things the Game saw this frame, e.g. "cast"
    this.traced = [];   // the symbols of the latest step that had a trace
    this.seen = new Set(); // ids of steps already shown (for `once` steps)
    this.goblin = game.spawnTutorialGoblin();
    this.enter(game, 0);
  }

  // The current step's data.
  get step() {
    return TUTORIAL_STEPS[this.index];
  }

  // Step number for people (1, 2, 3…).
  get number() {
    return this.index + 1;
  }

  // The position of the step with this id (or -1).
  indexOf(id) {
    return TUTORIAL_STEPS.findIndex((s) => s.id === id);
  }

  // Start step number `index`. back = true when going back to it (book
  // closed / undo): then its clearPage doesn't apply, so an undo in a
  // later step doesn't wipe the rest of the drawing.
  enter(game, index, back = false) {
    this.index = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, index));
    this.time = 0;
    const s = this.step;
    if (s.id) this.seen.add(s.id);
    // Spells learned in this step (for every player).
    for (const id of s.unlock || []) {
      for (const p of game.players) if (!p.unlocked.includes(id)) p.unlocked.push(id);
    }
    if (s.trace) this.traced = s.trace;
    if (s.wakeGoblin && this.goblin) this.goblin.asleep = false;
    // Ask the spell book (sketch.js) to start on a blank page.
    if (s.clearPage && !back) game.uiRequests.push("clearPage");
    console.log("Tutorial step " + this.number + ": " + (s.id || ""));
  }

  // Jump to the step with this id (used by ifBookClosed / ifUndo).
  goBackTo(game, id, clearPage) {
    const i = this.indexOf(id);
    if (i === -1) {
      console.warn("Tutorial: no step with id " + id);
      return;
    }
    if (clearPage) game.uiRequests.push("clearPage");
    this.enter(game, i, true);
  }

  // The Game saw something happen (e.g. note("cast", spell)).
  note(kind, data = null) {
    this.events.push({ kind, data });
  }

  // Called by Game.update every frame while the tutorial runs (after the
  // world has moved, so this frame's casts are already noted).
  update(dt, game, intent) {
    const s = this.step;
    const book = intent.book || {};
    this.time += dt;

    if (this.isDone(s, game, book, intent)) {
      this.events = [];
      if (s.doneWhen === "waveStarted") {
        game.endTutorial(true);
        return;
      }
      // On to the next step, skipping `once` steps already shown.
      let next = this.index + 1;
      while (next < TUTORIAL_STEPS.length - 1 && TUTORIAL_STEPS[next].once && this.seen.has(TUTORIAL_STEPS[next].id)) next++;
      this.enter(game, next);
      return;
    }
    this.events = [];

    // Going back: closing the book in the middle of a drawing step, or
    // undoing in a step that needs the drawing as it was.
    if (s.ifBookClosed && book.closed) this.goBackTo(game, s.ifBookClosed, true);
    else if (s.ifUndo && book.undid) this.goBackTo(game, s.ifUndo, false);
  }

  // Has step s just been completed?
  isDone(s, game, book, intent) {
    switch (s.doneWhen) {
      case "bookOpened":
        return !!book.open;
      case "symbols":
        return !!book.open && (s.trace || []).every((id) => (book.symbols || []).includes(id));
      case "connected": {
        const spell = book.spell;
        if (!spell) return false;
        const used = [spell.element, ...spell.modifiers];
        return this.traced.every((id) => used.includes(id));
      }
      case "saved":
        return !!book.saved;
      case "cast":
        return this.events.some((e) => e.kind === "cast" &&
          (!s.spellHas || [e.data.element, ...e.data.modifiers].includes(s.spellHas)));
      case "continue":
        return !!book.continued || this.time >= (s.wait ?? 4);
      case "goblinDead":
        return !this.goblin || this.goblin.dead;
      case "waveStarted":
        return !!intent.startWave;
    }
    console.warn("Tutorial: unknown doneWhen " + s.doneWhen);
    return false;
  }

  // DEBUG ([ and ] during the tutorial): move one step back or forward.
  jump(game, by) {
    this.enter(game, this.index + by);
  }

  // ---------------- questions the rest of the game asks ----------------

  // May the spell book be opened right now?
  bookAllowed() {
    return !this.step.noBook;
  }

  // Is this book tool usable ("symbolPot", "connectPot", "undo", "clear", "save")?
  toolAllowed(tool) {
    const b = this.step.book;
    return !b || b.tools.includes(tool);
  }

  // Is this spell's entry shown in the book (and may it be drawn)?
  spellShown(id) {
    const b = this.step.book;
    return !b || b.spells.includes(id);
  }

  // What the spell book may show during this step, in the book's own
  // tool names (BOOK_TOOLS in config.js), or null = everything as normal:
  //   { tools: [...], spells: [...], glow: [...], trace: [...], guideLine, tryAgain }
  // sketch.js hands this to the DrawingCanvas every frame.
  bookLimits() {
    const b = this.step.book;
    const s = this.step;
    const glow = (s.highlight || []).filter((h) => TUTORIAL_TOOL_NAMES[h]).map((h) => TUTORIAL_TOOL_NAMES[h]);
    if (!b) return glow.length ? { tools: null, spells: null, glow } : null;
    return {
      tools: b.tools.map((t) => TUTORIAL_TOOL_NAMES[t]),
      spells: b.spells,
      glow,
      trace: s.trace || [],                     // faint outlines to trace over
      guideLine: s.guideLine ? this.traced : null, // dotted line between these symbols
      tryAgain: TUTORIAL.tryAgainText,          // message for a drawing that isn't recognised
    };
  }

  // Should this thing glow ("drawButton", "save", "mana"…)?
  highlighted(name) {
    return (this.step.highlight || []).includes(name);
  }

  // Start Wave button instead of Skip Tutorial?
  showStartButton() {
    return !!this.step.showStart;
  }

  // Is this step waiting for a "click to continue"?
  waitingForClick() {
    return this.step.doneWhen === "continue";
  }
}
