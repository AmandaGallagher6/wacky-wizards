// =====================================================================
// spells/DrawingCanvas.js — the panel where you draw spells.
//
// It records what you draw as STROKES. A stroke is everything between
// pressing the mouse button and releasing it: a list of points.
//
//   Left-drag          → a SYMBOL stroke (one stroke = one symbol, for now)
//   Shift + left-drag  → a CONNECTING LINE stroke
//
// Points are stored RELATIVE TO THE PANEL'S TOP-LEFT corner, so it
// doesn't matter where the panel sits on screen. Each stroke looks like:
//   { type: "symbol", points: [ {x: 12, y: 40}, {x: 14, y: 42}, ... ] }
//
// It records strokes, asks the SymbolRecognizer what each symbol is
// (snapping recognised ones to clean icons), asks the SpellBuilder to
// build a spell from the drawing, and shows the result live.
//
// This is a "local" UI object: it lives on this computer and isn't part
// of the shared game state. In online co-op, each player has their own
// canvas, and only the finished spell would be sent to the game.
// =====================================================================

class DrawingCanvas {
  // options (all optional) let the template recorder reuse this class:
  //   x, y, w, h       panel position and size (default: centred spell panel)
  //   title            text in the top-left corner
  //   showHelp         draw the key help along the bottom
  //   allowConnectors  false = Shift+drag draws a normal symbol stroke
  //   recognizer       a SymbolRecognizer; if given, every symbol stroke
  //                    is recognised as soon as you finish drawing it
  //   buildSpells      true = after every change, try to build a spell
  //                    from the drawing and show the result live
  //   book             a loaded BookArt: draw the spell book around the
  //                    canvas, and only let strokes start on its right page
  constructor(options = {}) {
    this.isOpen = false;
    this.strokes = [];          // finished strokes
    // Book only: symbols it didn't recognise, shown grey for a moment and
    // then faded away (they never become part of the drawing):
    // [{ stroke, time }] (time = seconds since it was drawn).
    this.fadingStrokes = [];
    this.currentStroke = null;  // the stroke being drawn right now (or null)

    // A short message shown at the bottom of the panel ("Undid stroke").
    this.message = "";
    this.messageTimer = 0;      // seconds left to show it

    // Panel size and position (default: centred in the 1280x720 game).
    // "??" means "use the right side if the left side is missing".
    this.w = options.w ?? CONFIG.DRAW_PANEL_WIDTH;
    this.h = options.h ?? CONFIG.DRAW_PANEL_HEIGHT;
    // No position given = keep it centred (see layout()).
    this.autoCentre = options.x === undefined;
    this.x = options.x ?? 0;
    this.y = options.y ?? (CONFIG.GAME_HEIGHT - this.h) / 2;
    this.book = options.book ?? null;
    // The book's chosen pen: "symbol" (blue pot) or "connector" (purple
    // pot). Holding Shift uses the connector pen for as long as it's held.
    this.pen = "symbol";
    // Set when the quill is clicked; sketch.js treats it like Enter.
    this.buildRequested = false;
    // How far each unlocked spell on the left page has faded in (0 to 1),
    // by symbol id. A spell missing here hasn't been shown yet.
    this.listFade = {};
    this.title = options.title ?? "SPELL CANVAS";
    this.showHelp = options.showHelp ?? true;
    this.allowConnectors = options.allowConnectors ?? true;
    this.recognizer = options.recognizer ?? null;
    this.buildSpells = options.buildSpells ?? false;
    // Symbol ids the player has unlocked (null = all). sketch.js keeps
    // this up to date from the player.
    this.unlocked = null;

    // The latest SpellBuilder result (or null when the canvas is empty).
    this.buildResult = null;

    // Height of the area you can draw in. With spell building on, the
    // bottom of the panel is kept free for the spell preview and help.
    this.drawAreaH = this.buildSpells ? this.h - 120 : this.h;
    // With the book, the panel is the right page instead (set by layout()).
    this.layout();

    // Optional function called with each finished stroke. The template
    // recorder uses this to grab strokes as they're drawn.
    this.onStrokeFinished = null;
  }

  // ---------------- opening / closing ----------------

  toggle() {
    if (this.isOpen) this.hide();
    else this.open();
  }

  // Re-centre (if it's a centred panel). Called when the window changes.
  // The symbol legend sits to its left, so the pair is centred together.
  layout() {
    if (this.book) {
      // The panel = the rectangle around the book's drawable page.
      // (Stroke points stay relative to its top-left, as before.)
      this.book.layout();
      const r = this.book.pageRect();
      this.x = r.x; this.y = r.y; this.w = r.w; this.h = r.h;
      this.drawAreaH = r.h;
      return;
    }
    if (!this.autoCentre) return;
    const legendSpace = this.buildSpells ? 304 : 0;
    this.x = (CONFIG.GAME_WIDTH - this.w + legendSpace) / 2;
  }

  // Opening always starts with a BLANK canvas.
  open() {
    this.isOpen = true;
    this.fadingStrokes = [];
    this.pen = "symbol"; // every opening starts with the blue pot
    this.buildRequested = false;
    this.strokes = [];
    this.currentStroke = null;
    this.refreshSpell();
  }

  // Close the canvas. (The drawing is wiped next time it opens.)
  hide() {
    this.finishStroke();
    this.isOpen = false;
  }

  // Close AND throw the drawing away.
  cancel() {
    this.currentStroke = null;
    this.strokes = [];
    this.isOpen = false;
    this.refreshSpell();
  }

  // ---------------- editing ----------------

  undo() {
    if (this.strokes.length === 0) {
      this.showMessage("Nothing to undo");
      return;
    }
    // pop() removes the LAST item of a list.
    const removed = this.strokes.pop();
    this.showMessage("Removed last " + (removed.type === "symbol" ? "symbol" : "connecting line"));
    this.refreshSpell();
  }

  // quiet = true: no "Canvas cleared" message (the tutorial uses this).
  clear(quiet = false) {
    this.strokes = [];
    this.fadingStrokes = [];
    this.currentStroke = null;
    if (!quiet) this.showMessage("Canvas cleared");
    this.refreshSpell();
  }

  // Re-build the spell from the current drawing (cheap, so we simply
  // redo it after every change).
  refreshSpell() {
    if (!this.buildSpells) return;
    this.buildResult = this.strokes.length > 0 ? SpellBuilder.build(this.getDrawing(), this.unlocked) : null;
  }

  showMessage(text) {
    this.message = text;
    this.messageTimer = 2.5; // seconds
  }

  // Everything needed later to recognise and build the spell.
  // (filter() keeps only the items where the test is true.)
  getDrawing() {
    return {
      symbols: this.strokes.filter((s) => s.type === "symbol"),
      connectors: this.strokes.filter((s) => s.type === "connector"),
    };
  }

  // ---------------- mouse handling ----------------

  // Called with each mouse event from the InputManager.
  // ev = { type: "down" | "move" | "up", x, y, shift } in WINDOW pixels.
  handlePointer(ev, gameScreen) {
    // Window pixels → game coordinates → panel coordinates.
    const g = gameScreen.toGame(ev.x, ev.y);
    const px = g.x - this.x;
    const py = g.y - this.y;

    if (ev.type === "down" && this.book) {
      // A click on a tool does what that tool's key does.
      const tool = this.toolAt(g.x, g.y);
      if (tool) {
        this.useTool(tool);
        return;
      }
    }

    if (ev.type === "down") {
      // Only start a stroke if the click is inside the panel (with the
      // book: on the white part of draw_area.png).
      if (this.book ? !this.book.isDrawable(g.x, g.y) : !this.isInsidePanel(px, py)) return;
      if (this.strokes.length >= CONFIG.MAX_STROKES) {
        this.showMessage("Too many strokes — undo or clear first");
        return;
      }
      const connector = (ev.shift || this.pen === "connector") && this.toolAllowed("potConnect");
      this.currentStroke = {
        type: (connector && this.allowConnectors) ? "connector" : "symbol",
        points: [{ x: px, y: py }],
        length: 0, // total distance travelled, in pixels
      };
    } else if (ev.type === "move") {
      this.addPoint(px, py);
    } else if (ev.type === "up") {
      this.addPoint(px, py);
      this.finishStroke();
    }
  }

  // The book's tools: each does the same as its key.
  // ---------------- tutorial guides ----------------

  // The recognised symbol stroke with this id on the page (or null).
  strokeOf(id) {
    return this.strokes.find((s) => s.type === "symbol" && s.recognized && s.recognized.id === id) || null;
  }

  // Faint outlines of the symbols this tutorial step asks for (from the
  // book's symbol pictures, in the symbol ink colour). One symbol: in the
  // middle of the page; two: side by side. Each one disappears once
  // that symbol is drawn and recognised. Drawn in page units.
  drawTrace() {
    const ids = this.limits && this.limits.trace;
    if (!ids || ids.length === 0) return;
    const T = TUTORIAL, book = this.book;
    const xs = ids.length === 1 ? [0.5] : T.traceTwoX;
    ids.forEach((id, i) => {
      const img = book.symbolsTrace[id];
      if (!img || this.strokeOf(id)) return; // drawn already: gone
      const box = book.symbolBoxes[id];
      // As big as allowed (traceHeight tall, and no wider than its share
      // of the page), rounded DOWN to a whole number of book pixels per
      // art pixel (keeps the pixels square and even).
      const maxW = this.w * (ids.length === 1 ? T.traceOneWidth : T.traceTwoWidth);
      const wanted = Math.min((this.h * T.traceHeight) / box.h, maxW / box.w) / book.scale;
      const s = Math.max(1, Math.floor(wanted)) * book.scale;
      const cx = this.w * xs[i % xs.length], cy = this.h * T.traceY;
      const x = book.snap(cx - (box.x + box.w / 2) * s), y = book.snap(cy - (box.y + box.h / 2) * s);
      drawingContext.save();
      drawingContext.globalAlpha = T.traceOpacity;
      drawingContext.imageSmoothingEnabled = false;
      image(img, x, y, img.width * s, img.height * s);
      drawingContext.restore();
    });
  }

  // A faint dotted line (connecting ink purple) between the two symbols
  // the step wants linked, from edge to edge of where they were drawn.
  // Square dots, like the ink's pixels.
  drawGuideLine() {
    const ids = this.limits && this.limits.guideLine;
    if (!ids || ids.length < 2) return;
    const a = this.strokeOf(ids[0]), b = this.strokeOf(ids[1]);
    if (!a || !b || !a.icon || !b.icon) return;
    const A = a.icon, B = b.icon;
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
    const from = A.r, to = len - B.r; // start and end, outside each symbol
    if (to - from < 4) return;
    const T = TUTORIAL;
    const size = CONFIG.BOOK_INK_THICKNESS * CONFIG.BOOK_INK_PIXEL * this.book.scale;
    const c = CONFIG.BOOK_INK_CONNECT;
    noStroke();
    fill(c[0], c[1], c[2], 255 * T.guideOpacity);
    for (let d = from; d <= to; d += T.guideDotGap) {
      const x = A.x + (dx / len) * d, y = A.y + (dy / len) * d;
      rect(this.book.snap(x - size / 2), this.book.snap(y - size / 2), size, size);
    }
  }

  // ---------------- tutorial limits ----------------
  // this.limits (set by sketch.js every frame from the tutorial, or null):
  //   { tools: [book tool names] or null, spells: [...] or null, glow: [...] }
  // A tool that isn't allowed is hidden and does nothing (its key too).

  toolAllowed(name) {
    return !this.limits || !this.limits.tools || this.limits.tools.includes(name);
  }

  // The (allowed) tool under this screen point, or null.
  toolAt(gx, gy) {
    return this.book ? this.book.toolAt(gx, gy, (name) => this.toolAllowed(name)) : null;
  }

  useTool(tool) {
    if (tool === "potSymbol") this.pen = "symbol";
    else if (tool === "potConnect") this.pen = "connector";
    else if (tool === "hourglass") { this.undo(); this.undoUsed = true; }  // = Backspace
    else if (tool === "pageClear") { this.clear(); this.undoUsed = true; } // = C
    // (undoUsed tells the tutorial that undo / clear was used; sketch.js resets it.)
    else if (tool === "quill") this.buildRequested = true; // = Enter
  }

  // True once after the quill is clicked (then resets).
  takeBuildRequest() {
    const asked = this.buildRequested;
    this.buildRequested = false;
    return asked;
  }

  isInsidePanel(px, py) {
    return px >= 0 && px <= this.w && py >= 0 && py <= this.drawAreaH;
  }

  addPoint(px, py) {
    const stroke = this.currentStroke;
    if (!stroke) return; // not drawing right now

    // Keep the point inside the panel even if the mouse wanders out.
    px = constrain(px, 0, this.w);
    py = constrain(py, 0, this.drawAreaH);

    // Skip points that are almost on top of the previous one. The
    // browser sends LOTS of mouse events; most add nothing to the shape.
    const last = stroke.points[stroke.points.length - 1];
    const gap = dist(last.x, last.y, px, py); // p5 distance function
    if (gap < CONFIG.STROKE_MIN_POINT_GAP) return;

    if (stroke.points.length >= CONFIG.STROKE_MAX_POINTS) return;

    stroke.points.push({ x: px, y: py });
    stroke.length += gap;
  }

  finishStroke() {
    const stroke = this.currentStroke;
    if (!stroke) return;
    this.currentStroke = null;

    // A tiny stroke is almost certainly an accidental click: ignore it.
    if (stroke.length < CONFIG.STROKE_MIN_LENGTH) return;

    // Recognise symbol strokes straight away, so you get instant feedback.
    // (Recognition happens once per stroke, never every frame, so it
    // doesn't cost frame rate.)
    if (stroke.type === "symbol" && this.recognizer) {
      stroke.recognized = this.recognizer.recognize(stroke.points);
      // Recognised → SNAP it to a clean icon where you drew it.
      if (stroke.recognized.id) stroke.icon = this.makeIcon(stroke);
      if (!stroke.recognized.id) {
        // (The exact reason is in stroke.recognized.reason; the recorder's
        // TEST mode shows it.)
        this.showMessage(this.limits && this.limits.tryAgain
          ? this.limits.tryAgain // (tutorial: short and simple)
          : "Unknown symbol. Try again, or record more templates (title → T).");
        // In the book it turns grey, then fades away: it isn't kept.
        if (this.book) {
          this.fadingStrokes.push({ stroke, time: 0 });
          return;
        }
      } else if (this.book && this.unlocked && !this.unlocked.includes(stroke.recognized.id)) {
        // Recognised, but a spell you haven't found yet: in the book it
        // fades away too (and stays blank on the left page).
        this.showMessage(this.limits && this.limits.tryAgain ? this.limits.tryAgain : "You haven't found that spell yet.");
        this.fadingStrokes.push({ stroke, time: 0 });
        return;
      }
    }

    this.strokes.push(stroke);
    this.refreshSpell();
    if (this.onStrokeFinished) this.onStrokeFinished(stroke);
  }

  // The icon a recognised symbol snaps to: a round-cornered tile centred
  // where you drew, about the size you drew it (within limits).
  makeIcon(stroke) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of stroke.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const size = Math.max(maxX - minX, maxY - minY) / 2;
    return {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      r: constrain(size, CONFIG.ICON_MIN_RADIUS, CONFIG.ICON_MAX_RADIUS),
    };
  }

  // A short name for a recognised stroke, e.g. "FIRE 91%" or "UNKNOWN".
  strokeLabel(stroke) {
    const r = stroke.recognized;
    if (!r) return "SYMBOL";
    if (!r.id) return "UNKNOWN SYMBOL";
    const sym = this.recognizer.getSymbol(r.id);
    return sym.name.toUpperCase() + " " + Math.round(r.score * 100) + "%";
  }

  // ---------------- per-frame ----------------

  update(dt) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    // Unrecognised symbols: age them, drop the ones that have faded out.
    for (const f of this.fadingStrokes) f.time += dt;
    this.fadingStrokes = this.fadingStrokes.filter((f) => f.time < CONFIG.BOOK_UNKNOWN_SHOW + CONFIG.BOOK_UNKNOWN_FADE);
    // Newly unlocked spells fade in on the left page (only while the book
    // is open, so you actually see it happen).
    if (this.isOpen) {
      for (const id of Object.keys(this.listFade)) {
        this.listFade[id] = Math.min(1, this.listFade[id] + dt / CONFIG.BOOK_UNLOCK_FADE_TIME);
      }
    }
  }

  // Draws the panel. Call it inside gameScreen.beginGame()/endGame().
  // shiftHeld: is Shift held right now (to show which "pen" you're using)
  // timeSlowed: is the world currently slowed down because of drawing
  draw(shiftHeld, timeSlowed) {
    if (!this.isOpen) return;
    if (this.book) {
      this.drawBook(shiftHeld, timeSlowed);
      return;
    }

    push();
    translate(this.x, this.y); // from here on, (0,0) = panel's top-left

    // Panel background and border. Solid, so the world behind it can't be
    // mistaken for part of your drawing. (The world stays visible around it.)
    fill(235);
    stroke(30);
    strokeWeight(3);
    rect(0, 0, this.w, this.h, 8); // last number = rounded corners

    // Title.
    noStroke();
    fill(30);
    textAlign(LEFT, TOP);
    textSize(18);
    text(this.title, 12, 10);

    // Which pen is active.
    if (this.allowConnectors) {
      textAlign(RIGHT, TOP);
      textSize(14);
      text(shiftHeld ? "PEN: CONNECTING LINE (Shift)" : "PEN: SYMBOL", this.w - 12, 12);
    }

    if (timeSlowed) {
      fill(80);
      textAlign(CENTER, TOP);
      text("TIME SLOWED", this.w / 2, 12);
    }

    this.drawStrokes();

    if (this.buildSpells) this.drawSpellPreview();

    // Help text along the bottom.
    if (this.showHelp) {
      noStroke();
      fill(70);
      textAlign(CENTER, BOTTOM);
      textSize(13);
      text("Drag = symbol    Shift+drag = connecting line    Backspace = undo    C = clear",
        this.w / 2, this.h - 26);
      text("Enter = confirm spell    Q or Esc = close    (the canvas starts blank each time)",
        this.w / 2, this.h - 8);
    }

    // Temporary message, if any (just under the title).
    if (this.messageTimer > 0) {
      noStroke();
      fill(30);
      textAlign(CENTER, TOP);
      textSize(14);
      text(this.message, this.w / 2, 36);
    }

    // The symbol legend, to the left of the panel.
    if (this.buildSpells && this.recognizer) this.drawLegend();

    pop();
  }

  // The spell book version: the book and tools, the strokes on the right
  // page, and the spell preview in a strip under the book.
  drawBook(shiftHeld, timeSlowed) {
    const book = this.book;
    push();
    // The pot being used gets the outline (Shift = the purple one).
    const connectorPen = (shiftHeld || this.pen === "connector") && this.toolAllowed("potConnect");
    book.draw(connectorPen ? "potConnect" : "potSymbol", (name) => this.toolAllowed(name),
      this.limits ? this.limits.glow : []);
    textFont(book.font); // every bit of text in the book uses Pixelify Sans
    this.drawSpellList();
    this.drawControlsHint();

    push();
    translate(this.x, this.y); // (0,0) = top-left of the drawable page
    this.drawTrace();      // tutorial: faint symbols to trace over (under the ink)
    this.drawInk();
    this.drawGuideLine();  // tutorial: dotted line showing what to connect
    // Temporary message, if any, across the top of the page.
    if (this.messageTimer > 0) {
      noStroke();
      fill(CONFIG.BOOK_INK);
      textAlign(CENTER, TOP);
      textSize(book.fontSize("small"));
      // (22 down: the page's top edge curves, so the very top isn't paper.)
      text(this.message, 8, 22, this.w - 16); // wraps inside the page
    }
    pop();

    // The spell preview hint: a small dark box in the bottom-left corner.
    this.drawHint(timeSlowed);
    pop();
  }

  // ---------------- the left page: spell list ----------------

  // ELEMENTS then MODIFIERS, each spell in its own slot: symbol, name,
  // mana cost and description. A locked spell's slot is left completely
  // blank, so you can see something is missing.
  drawSpellList() {
    const book = this.book;
    const L = CONFIG.BOOK_SPELL_LIST;
    const textW = (L.rightX - L.textX) * book.scale;
    // Symbols recognised on the right page right now: those turn blue.
    // (Worked out from the strokes each frame, so undo, clear and closing
    // the book put them back automatically.)
    const drawn = new Set();
    for (const s of this.strokes) {
      if (s.type === "symbol" && s.recognized && s.recognized.id) drawn.add(s.recognized.id);
    }
    let lastKind = null;
    for (const sym of this.recognizer.symbols) {
      // Section heading when the kind changes.
      if (sym.kind !== lastKind) {
        lastKind = sym.kind;
        const h = book.toScreen(L.headingX, L.headings[sym.kind]);
        noStroke();
        fill(CONFIG.BOOK_INK_SOFT);
        textAlign(LEFT, CENTER);
        textSize(book.fontSize("heading"));
        text(sym.kind === "element" ? "ELEMENTS" : "MODIFIERS", book.snap(h.x), book.snap(h.y));
      }

      const id = sym.id;
      const known = !this.unlocked || this.unlocked.includes(id);
      if (!known) {
        delete this.listFade[id]; // locked again (new run): fade in next time
        continue;                 // blank slot
      }
      // First time we show it: starting spells appear at once, others
      // (unlocked from a drop) fade in.
      if (this.listFade[id] === undefined) {
        this.listFade[id] = CONFIG.STARTING_SYMBOLS.includes(id) ? 1 : 0;
      }

      drawingContext.globalAlpha = this.listFade[id];
      this.drawSpellSlot(sym, textW, drawn.has(id));
      drawingContext.globalAlpha = 1;
    }
  }

  // One known spell's slot. drawn = it's on the right page (blue symbol).
  drawSpellSlot(sym, textW, drawn) {
    const book = this.book;
    const L = CONFIG.BOOK_SPELL_LIST;
    const rowY = L.rows[sym.id];
    const data = sym.kind === "element" ? ELEMENTS[sym.id] : MODIFIERS[sym.id];

    // The symbol picture, centred on its slot, pixels kept square.
    const img = (drawn ? book.symbolsBlue : book.symbols)[sym.id];
    if (img) {
      const b = book.symbolBoxes[sym.id];
      const p = book.toScreen(L.symbolX - (b.x + b.w / 2), rowY - (b.y + b.h / 2));
      drawingContext.imageSmoothingEnabled = false;
      image(img, book.snap(p.x), book.snap(p.y), img.width * book.scale, img.height * book.scale);
      drawingContext.imageSmoothingEnabled = true;
    }

    // Name and mana on the first line; for elements, the description
    // under them (modifiers show just their name and cost).
    const nameSize = book.fontSize("normal");
    const smallSize = book.fontSize("small");
    const desc = sym.kind === "element" ? (data.short || "") : "";
    textSize(smallSize);
    const descLines = desc ? Math.max(1, Math.ceil(textWidth(desc) / textW)) : 0;
    const blockH = nameSize + (desc ? 2 + descLines * (smallSize + 2) : 0);
    const left = book.toScreen(L.textX, rowY);
    const right = book.toScreen(L.rightX, rowY);
    const top = book.snap(left.y - blockH / 2);
    const x = book.snap(left.x);

    noStroke();
    fill(CONFIG.BOOK_INK);
    textAlign(LEFT, TOP);
    textSize(nameSize);
    text(data.name.toUpperCase(), x, top);
    fill(CONFIG.BOOK_INK_SOFT);
    textAlign(RIGHT, TOP);
    textSize(smallSize);
    const mana = sym.kind === "element" ? data.baseCost + " mana" : "+" + data.cost + " mana";
    text(mana, book.snap(right.x), book.snap(top + (nameSize - smallSize)));
    if (desc) {
      textAlign(LEFT, TOP);
      text(desc, x, book.snap(top + nameSize + 2), textW); // wraps inside textW
    }
  }

  // The short controls hint along the bottom of the right page.
  drawControlsHint() {
    const book = this.book;
    const H = CONFIG.BOOK_CONTROLS_HINT;
    noStroke();
    fill(CONFIG.BOOK_INK_SOFT);
    textAlign(CENTER, CENTER);
    textSize(book.fontSize("heading"));
    for (const line of H.lines) {
      const p = book.toScreen(H.x, line.y);
      text(line.text, book.snap(p.x), book.snap(p.y));
    }
  }

  // The hint box's lines, sized to fit them, in the bottom-left corner.
  drawHint(timeSlowed) {
    const book = this.book;
    const lines = this.previewLines();
    if (timeSlowed) lines.push({ text: "TIME SLOWED", main: false });
    const size = book.fontSize("hint");
    const lineH = size + 4;
    const pad = 8;
    textSize(size);
    let w = 0;
    for (const l of lines) w = Math.max(w, textWidth(l.text));
    w = Math.min(w + pad * 2, CONFIG.GAME_WIDTH - 2 * CONFIG.BOOK_PREVIEW_MARGIN);
    const h = lines.length * lineH + pad * 2 - 4;
    const x = book.snap(CONFIG.BOOK_PREVIEW_MARGIN);
    const y = book.snap(CONFIG.GAME_HEIGHT - CONFIG.BOOK_PREVIEW_MARGIN - h);
    // White text with a black outline (no box behind it).
    textAlign(LEFT, TOP);
    lines.forEach((l, i) => {
      noFill();
      stroke(0);
      strokeWeight(Math.max(2, size * 0.2));
      strokeJoin(ROUND);
      text(l.text, x + pad, book.snap(y + pad + i * lineH));
      noStroke();
      fill(l.main ? 255 : 225);
      text(l.text, x + pad, book.snap(y + pad + i * lineH));
    });
  }

  // The spell preview as lines of text: { text, main } (main = the
  // first, brighter line). Same wording as the plain panel's preview.
  previewLines() {
    const r = this.buildResult;
    const lines = [];
    if (!r) {
      lines.push({ text: "Draw an element symbol, add modifiers, and connect them with Shift+drag lines.", main: false });
      return lines;
    }
    if (r.ok) {
      lines.push({ text: "SPELL: " + r.spell.name + "   —   " + r.spell.cost + " mana  (" +
        SpellBuilder.quickCost(r.spell) + " when quick-cast)", main: true });
      lines.push({ text: SpellBuilder.describeStats(r.spell), main: false });
    } else {
      lines.push({ text: "CAN'T CAST: " + r.errors[0], main: true });
      if (r.errors.length > 1) lines.push({ text: r.errors.slice(1).join("  •  "), main: false });
    }
    if (r.warnings.length > 0) lines.push({ text: "Note: " + r.warnings.join("  •  "), main: false });
    return lines;
  }

  // ---------------- the book's pixel ink ----------------

  // The book version of drawStrokes(). Two differences:
  //  1. Every stroke stays exactly as you drew it. Recognised symbols are
  //     NOT swapped for clean icons, and connecting lines aren't
  //     straightened. (The icon is still worked out, unseen, because the
  //     SpellBuilder uses its area to decide what a line touches.)
  //  2. Strokes are drawn as chunky square pixels, the same size as the
  //     book art's pixels, so they match its style.
  // The pixels are drawn into a small picture (one pixel per ink pixel),
  // which is then stretched up WITHOUT smoothing, so each pixel stays a
  // crisp square.
  drawInk() {
    const r = this.buildResult;
    const ink = this.inkLayer();
    const labels = []; // written as text after the pixels
    let lineNum = 0;
    for (const s of this.strokes) {
      if (s.type === "symbol") {
        const status = r ? r.symbolStatus.get(s) : "used";
        let label = this.strokeLabel(s);
        if (status === "ignored") label += " (IGNORED)";
        if (status === "problem") label = "PROBLEM: " + label;
        if (status === "locked") label = "LOCKED: " + label;
        this.inkStroke(ink, s, status);
        labels.push([s, label, status]);
      } else {
        const status = r ? r.connectorStatus.get(s) : "linked";
        const label = "LINE " + (++lineNum) + (status === "loose" ? " (LOOSE)" : "");
        this.inkStroke(ink, s, status);
        if (r) this.inkLineEnds(ink, s, r.connectorEnds.get(s));
        labels.push([s, label, status]);
      }
    }
    if (this.currentStroke) this.inkStroke(ink, this.currentStroke, "drawing");
    // Unrecognised symbols: grey, then fading out.
    for (const f of this.fadingStrokes) {
      const fade = Math.max(0, f.time - CONFIG.BOOK_UNKNOWN_SHOW) / CONFIG.BOOK_UNKNOWN_FADE;
      const alpha = Math.round(255 * Math.max(0, 1 - fade));
      this.inkPath(ink, f.stroke.points, CONFIG.BOOK_UNKNOWN_INK, CONFIG.BOOK_INK_THICKNESS, false, alpha);
    }

    // Stretch the ink picture over the page, pixels kept square.
    ink.g.updatePixels();
    drawingContext.imageSmoothingEnabled = false;
    image(ink.g, 0, 0, ink.w * ink.px, ink.h * ink.px);
    drawingContext.imageSmoothingEnabled = true;

    for (const [s, label, status] of labels) this.drawStrokeLabel(s, label, status);
  }

  // The (re-used) ink picture, cleared. px = screen units per ink pixel.
  inkLayer() {
    const px = CONFIG.BOOK_INK_PIXEL * this.book.scale;
    const w = Math.ceil(this.w / px), h = Math.ceil(this.h / px);
    if (!this.ink || this.ink.width !== w || this.ink.height !== h) {
      if (this.ink) this.ink.remove();
      this.ink = createGraphics(w, h);
      this.ink.pixelDensity(1); // exactly one real pixel per ink pixel
    }
    this.ink.loadPixels();
    this.ink.pixels.fill(0); // all see-through
    return { g: this.ink, px, w, h };
  }

  // Colour one ink pixel (x, y) with c = [r, g, b].
  inkDot(ink, x, y, c, alpha = 255) {
    if (x < 0 || y < 0 || x >= ink.w || y >= ink.h) return;
    const i = (y * ink.w + x) * 4;
    if (alpha < 255 && ink.g.pixels[i + 3] > alpha) return; // don't fade out other ink
    ink.g.pixels[i] = c[0];
    ink.g.pixels[i + 1] = c[1];
    ink.g.pixels[i + 2] = c[2];
    ink.g.pixels[i + 3] = alpha;
  }

  // One stroke in ink. Same shades as drawStroke(): pale = not part of
  // the spell, thicker = a problem, dashed = a connecting line.
  inkStroke(ink, s, status) {
    const faded = status === "ignored" || status === "loose" || status === "locked";
    let size = CONFIG.BOOK_INK_THICKNESS;
    if (s.type === "symbol" && status === "problem") size += 1;
    const ink0 = s.type === "symbol" ? CONFIG.BOOK_INK_SYMBOL : CONFIG.BOOK_INK_CONNECT;
    // Pale = mixed part of the way toward the paper colour.
    const c = faded ? ink0.map((v, i) => Math.round(lerp(v, CONFIG.BOOK_PAPER[i], CONFIG.BOOK_INK_FADE))) : ink0;
    this.inkPath(ink, s.points, c, size, s.type === "connector");
  }

  // Stamp a size x size square of pixels all along a list of points
  // (in panel units). dashed = leave gaps, like the old dashed lines.
  inkPath(ink, pts, c, size, dashed, alpha = 255) {
    const dash = 8 / ink.px, gap = 6 / ink.px; // in ink pixels
    const half = (size - 1) / 2;
    const stamp = (x, y) => {
      const x0 = Math.floor(x - half), y0 = Math.floor(y - half);
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) this.inkDot(ink, x0 + dx, y0 + dy, c, alpha);
      }
    };
    if (pts.length === 1) stamp(pts[0].x / ink.px, pts[0].y / ink.px);
    let along = 0; // distance walked so far (for the dashes)
    for (let i = 1; i < pts.length; i++) {
      const ax = pts[i - 1].x / ink.px, ay = pts[i - 1].y / ink.px;
      const bx = pts[i].x / ink.px, by = pts[i].y / ink.px;
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(1, Math.ceil(len * 2)); // half-pixel steps
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        if (dashed && (along + len * t) % (dash + gap) >= dash) continue;
        stamp(ax + (bx - ax) * t, ay + (by - ay) * t);
      }
      along += len;
    }
  }

  // A connecting line's two ends: a solid dot = touching a symbol, a
  // ring = touching nothing (like drawLineEnds()).
  inkLineEnds(ink, s, ends) {
    if (!ends) return;
    const pts = [s.points[0], s.points[s.points.length - 1]];
    const r = 4.5 / ink.px; // ink pixels
    for (let i = 0; i < 2; i++) {
      const cx = pts[i].x / ink.px, cy = pts[i].y / ink.px;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d <= r && (ends[i] || d >= r - 1)) this.inkDot(ink, x, y, CONFIG.BOOK_INK_CONNECT);
        }
      }
    }
  }

  // All finished strokes, then the one being drawn. When spell
  // building is on, each stroke gets a status from the build result,
  // which changes how it's drawn (e.g. greyed out = ignored).
  drawStrokes() {
    const r = this.buildResult;
    let lineNum = 0;
    for (const s of this.strokes) {
      if (s.type === "symbol") {
        const status = r ? r.symbolStatus.get(s) : "used";
        let label = this.strokeLabel(s);
        if (status === "ignored") label += " (IGNORED)";
        if (status === "problem") label = "PROBLEM: " + label;
        if (status === "locked") label = "LOCKED: " + label;
        if (s.icon) this.drawIcon(s, label, status);   // snapped
        else this.drawStroke(s, label, status);        // unrecognised scribble
      } else {
        const status = r ? r.connectorStatus.get(s) : "linked";
        const label = "LINE " + (++lineNum) + (status === "loose" ? " (LOOSE)" : "");
        const targets = r ? r.connectorTargets.get(s) : null;
        if (targets && targets[0] && targets[1] && targets[0].icon && targets[1].icon && status === "linked") {
          this.drawSnappedLine(targets[0].icon, targets[1].icon, label);
        } else {
          this.drawStroke(s, label, status);
          if (r) this.drawLineEnds(s, r.connectorEnds.get(s));
        }
      }
    }
    if (this.currentStroke) this.drawStroke(this.currentStroke, "", "drawing");
  }

  // ---------------- icons, snapped lines, legend ----------------

  // A recognised symbol: a clean tile showing the most typical example
  // of that symbol (from your own recordings), instead of your scribble.
  drawIcon(s, label, status) {
    const faded = status === "ignored" || status === "locked";
    const { x, y, r } = s.icon;
    rectMode(CENTER);
    fill(faded ? 228 : 252);
    stroke(faded ? 175 : 30);
    strokeWeight(status === "problem" || status === "locked" ? 4 : 2);
    rect(x, y, r * 2, r * 2, 8);
    rectMode(CORNER);

    stroke(faded ? 170 : 25);
    strokeWeight(2.5);
    const pad = r * 0.3;
    drawPointsFitted(this.recognizer.representative(s.recognized.id), x - r + pad, y - r + pad, (r - pad) * 2, (r - pad) * 2);

    noStroke();
    fill(faded ? 150 : 30);
    textAlign(CENTER, BOTTOM);
    textSize(11);
    text(label, x, Math.max(y - r - 4, 56));
  }

  // A linked connecting line, straightened: from the edge of one icon to
  // the edge of the other, with a dot at each end.
  drawSnappedLine(a, b, label) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const x1 = a.x + ux * a.r, y1 = a.y + uy * a.r;
    const x2 = b.x - ux * b.r, y2 = b.y - uy * b.r;

    stroke(90);
    strokeWeight(3);
    drawingContext.setLineDash([8, 6]);
    line(x1, y1, x2, y2);
    drawingContext.setLineDash([]);
    fill(90);
    strokeWeight(2);
    circle(x1, y1, 8);
    circle(x2, y2, 8);

    noStroke();
    fill(90);
    textAlign(CENTER, BOTTOM);
    textSize(10);
    text(label, (x1 + x2) / 2, (y1 + y2) / 2 - 6);
  }

  // A panel to the LEFT of the canvas listing every symbol: its typical
  // drawing, name, cost and what it does.
  drawLegend() {
    const w = 290;
    const lx = -w - 14; // panel coordinates: left of the canvas
    const symbols = this.recognizer.symbols;
    const rowH = Math.min(72, (this.h - 70) / symbols.length);

    fill(235);
    stroke(30);
    strokeWeight(3);
    rect(lx, 0, w, this.h, 8);

    noStroke();
    fill(30);
    textAlign(LEFT, TOP);
    textSize(16);
    text("SYMBOLS", lx + 12, 10);
    textSize(11);
    fill(80);
    text("Draw one ELEMENT + any MODIFIERS, then link them", lx + 12, 30);

    let y = 52;
    let lastKind = null;
    for (const sym of symbols) {
      // A small heading when the kind changes.
      if (sym.kind !== lastKind) {
        fill(110);
        textSize(10);
        textAlign(LEFT, TOP);
        text(sym.kind === "element" ? "ELEMENTS (pick exactly one)" : "MODIFIERS (optional)", lx + 12, y);
        y += 14;
        lastKind = sym.kind;
      }
      const data = sym.kind === "element" ? ELEMENTS[sym.id] : MODIFIERS[sym.id];
      const box = rowH - 16;
      const locked = this.unlocked && !this.unlocked.includes(sym.id);

      // The symbol's typical drawing in a small tile.
      fill(locked ? 215 : 252);
      stroke(locked ? 150 : 30);
      strokeWeight(1.5);
      rect(lx + 12, y, box, box, 6);
      const rep = this.recognizer.representative(sym.id);
      if (rep) {
        stroke(locked ? 160 : 25);
        strokeWeight(2);
        drawPointsFitted(rep, lx + 18, y + 6, box - 12, box - 12);
      } else {
        noStroke();
        fill(130);
        textAlign(CENTER, CENTER);
        textSize(9);
        text("not\nrecorded", lx + 12 + box / 2, y + box / 2);
      }

      // Name, cost, short description.
      noStroke();
      fill(locked ? 140 : 25);
      textAlign(LEFT, TOP);
      textSize(14);
      text(data.name.toUpperCase(), lx + box + 22, y + 2);
      textAlign(RIGHT, TOP);
      textSize(11);
      fill(locked ? 110 : 70);
      text(locked ? "LOCKED" : (sym.kind === "element" ? data.baseCost + " mana" : "+" + data.cost + " mana"),
        lx + w - 12, y + 4);
      textAlign(LEFT, TOP);
      text(data.short || "", lx + box + 22, y + 22, w - box - 34); // wraps inside that width
      y += rowH;
    }
  }

  // The box at the bottom of the panel describing the spell so far.
  drawSpellPreview() {
    const top = this.drawAreaH;
    const r = this.buildResult;

    // A line separating the drawing area from the preview.
    stroke(150);
    strokeWeight(1);
    line(12, top, this.w - 12, top);

    noStroke();
    textAlign(LEFT, TOP);
    let y = top + 8;
    const line1 = (str) => { fill(20); textSize(16); text(str, 14, y); y += 22; };
    const lineSmall = (str) => { fill(70); textSize(13); text(str, 14, y); y += 18; };

    if (!r) {
      lineSmall("Draw an element symbol, add modifiers, and connect them with Shift+drag lines.");
      return;
    }
    if (r.ok) {
      line1("SPELL: " + r.spell.name + "   —   " + r.spell.cost + " mana  (" +
        SpellBuilder.quickCost(r.spell) + " when quick-cast)");
      lineSmall(SpellBuilder.describeStats(r.spell));
    } else {
      line1("CAN'T CAST: " + r.errors[0]);
      if (r.errors.length > 1) lineSmall(r.errors.slice(1).join("  •  "));
    }
    if (r.warnings.length > 0) lineSmall("Note: " + r.warnings.join("  •  "));
  }

  // Dots on each end of a connecting line: filled = touching a symbol,
  // hollow = touching nothing.
  drawLineEnds(s, ends) {
    if (!ends) return;
    const pts = [s.points[0], s.points[s.points.length - 1]];
    for (let i = 0; i < 2; i++) {
      stroke(80);
      strokeWeight(2);
      if (ends[i]) fill(80);
      else fill(235);
      circle(pts[i].x, pts[i].y, 9);
    }
  }

  // status changes the shade: "ignored" and "loose" strokes are pale,
  // so you can see at a glance what is NOT part of the spell.
  drawStroke(s, label, status) {
    const faded = status === "ignored" || status === "loose";
    noFill();
    if (s.type === "symbol") {
      stroke(faded ? 175 : 30);
      strokeWeight(status === "problem" ? 6 : 4);
    } else {
      // Connecting lines: lighter and dashed, so they look different.
      // drawingContext is the browser's own canvas, which p5 draws on;
      // setLineDash([dash, gap]) isn't in p5 itself but works through it.
      stroke(faded ? 185 : 110);
      strokeWeight(3);
      drawingContext.setLineDash([8, 6]);
    }

    beginShape();
    for (const p of s.points) vertex(p.x, p.y);
    endShape();
    drawingContext.setLineDash([]); // back to solid lines

    this.drawStrokeLabel(s, label, status);
  }

  // Small label just above the stroke, so it never covers the drawing.
  drawStrokeLabel(s, label, status) {
    const faded = status === "ignored" || status === "loose" || status === "locked";
    if (label) {
      let minX = Infinity, minY = Infinity;
      for (const p of s.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
      }
      noStroke();
      fill(faded ? 150 : (s.type === "symbol" ? 30 : 110));
      textAlign(LEFT, BOTTOM);
      textSize(this.book ? this.book.fontSize("label") : 11);
      text(label, minX, Math.max(minY - 6, 56)); // stay below the title & message
    }
  }
}
