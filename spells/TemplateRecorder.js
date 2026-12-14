// =====================================================================
// spells/TemplateRecorder.js — a tool screen for teaching the game YOUR
// symbols. Open it from the title screen with T.
//
// RECORD mode: pick a symbol on the left, draw it in the box. Every
//              stroke you finish is saved as one example ("template")
//              of that symbol. Aim for 5+ per symbol, drawn a little
//              differently each time (faster, slower, bigger, sloppier),
//              so the game learns how much variation to accept.
// TEST mode:   draw anything; the game says which symbol it thinks it is
//              and how sure it is. Use this to find symbols that get
//              mixed up, then record more examples of them.
//
// Templates save to the browser automatically. Press E to export them
// as text for data/templates.js.
// =====================================================================

class TemplateRecorder {
  constructor(recognizer) {
    this.recognizer = recognizer;
    this.selected = 0;           // index into recognizer.symbols
    this.mode = "record";        // "record" or "test"
    this.lastResult = null;      // last recognition result in test mode
    this.message = "";
    this.messageTimer = 0;

    // Reuse the spell drawing panel, without connectors or its help text.
    this.canvas = new DrawingCanvas({
      x: 360, y: 110, w: 540, h: 460,
      title: "DRAW HERE",
      showHelp: false,
      allowConnectors: false,
    });
    this.canvas.isOpen = true;
    // "=>" keeps "this" meaning the TemplateRecorder inside the function.
    this.canvas.onStrokeFinished = (stroke) => this.onStroke(stroke);
  }

  get selectedSymbol() {
    return this.recognizer.symbols[this.selected];
  }

  showMessage(text) {
    this.message = text;
    this.messageTimer = 3;
  }

  // ---------------- input ----------------

  // intent: this frame's intent. pointerEvents: mouse events this frame.
  handleInput(intent, pointerEvents, gameScreen) {
    const count = this.recognizer.symbols.length;
    // "+ count" before "% count" stops -1 becoming a negative index.
    if (intent.menuUp) this.selected = (this.selected - 1 + count) % count;
    if (intent.menuDown) this.selected = (this.selected + 1) % count;

    if (intent.recorderMode) {
      this.mode = this.mode === "record" ? "test" : "record";
      this.canvas.strokes = [];
      this.lastResult = null;
    }

    if (intent.undo && this.mode === "record") {
      const sym = this.selectedSymbol;
      if (this.recognizer.removeLastTemplate(sym.id)) {
        this.showMessage("Deleted the newest " + sym.name + " template");
      } else {
        this.showMessage(sym.name + " has no templates to delete");
      }
      this.canvas.strokes = [];
    }

    if (intent.exportTemplates) this.exportTemplates();

    for (const ev of pointerEvents) this.canvas.handlePointer(ev, gameScreen);
  }

  // Called by the canvas whenever a stroke is finished.
  onStroke(stroke) {
    // Only keep the latest stroke on screen.
    this.canvas.strokes = [stroke];

    if (this.mode === "record") {
      const sym = this.selectedSymbol;
      this.recognizer.addTemplate(sym.id, stroke.points);
      this.showMessage("Saved " + sym.name + " template #" + this.recognizer.count(sym.id));
    } else {
      this.lastResult = this.recognizer.recognize(stroke.points);
    }
  }

  exportTemplates() {
    const text = this.recognizer.exportText();
    console.log(text); // always available in the console as a backup
    // Copy to the clipboard. This is "asynchronous": it finishes a moment
    // later, then runs either the .then() or the .catch() part.
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text)
        .then(() => this.showMessage("Copied! Paste it into data/templates.js"))
        .catch(() => this.showMessage("Couldn't copy. Open the browser console and copy it from there."));
    } else {
      this.showMessage("Couldn't copy. Open the browser console and copy it from there.");
    }
  }

  update(dt) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    this.canvas.update(dt);
  }

  // ---------------- drawing ----------------

  draw() {
    // Background.
    noStroke();
    fill(90);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    // Title and mode.
    fill(255);
    textAlign(LEFT, TOP);
    textSize(26);
    text("SYMBOL TEMPLATE RECORDER", 40, 30);
    textSize(16);
    const modeText = this.mode === "record"
      ? "MODE: RECORD — every stroke you draw is saved as a " + this.selectedSymbol.name + " template"
      : "MODE: TEST — draw anything to see what it's recognised as";
    text(modeText, 40, 68);

    this.drawSymbolList();
    this.canvas.draw(false, false);
    if (this.mode === "record") this.drawThumbnails();
    else this.drawTestResult();

    // Message.
    if (this.messageTimer > 0) {
      fill(255);
      textAlign(CENTER, TOP);
      textSize(16);
      text(this.message, this.canvas.x + this.canvas.w / 2, this.canvas.y + this.canvas.h + 12);
    }

    // Help.
    fill(220);
    textAlign(LEFT, BOTTOM);
    textSize(14);
    text("↑/↓ or W/S = choose symbol     Tab = switch RECORD / TEST     Backspace = delete newest template" +
      "     E = export     T or Esc = back to title", 40, CONFIG.GAME_HEIGHT - 20);
  }

  drawSymbolList() {
    const x = 40;
    let y = 110;
    textAlign(LEFT, CENTER);
    for (let i = 0; i < this.recognizer.symbols.length; i++) {
      const s = this.recognizer.symbols[i];
      const n = this.recognizer.count(s.id);
      const isSel = i === this.selected;

      // Highlight box for the selected symbol.
      noStroke();
      fill(isSel ? 235 : 120);
      rect(x, y, 290, 44, 6);

      fill(isSel ? 20 : 240);
      textSize(17);
      text(s.name.toUpperCase(), x + 12, y + 15);
      textSize(12);
      text(s.kind.toUpperCase(), x + 12, y + 32);

      // How many templates, with a hint if there aren't enough yet.
      textAlign(RIGHT, CENTER);
      textSize(14);
      text(n + " template" + (n === 1 ? "" : "s") + (n < 3 ? "  (need 3+)" : ""), x + 278, y + 22);
      textAlign(LEFT, CENTER);

      y += 52;
    }
  }

  // Small previews of every template of the selected symbol, so you can
  // check they're consistent (and spot a bad one to delete).
  drawThumbnails() {
    const sym = this.selectedSymbol;
    const list = this.recognizer.raw[sym.id];
    const x0 = 930, y0 = 110, box = 96, gap = 8, cols = 3;

    fill(255);
    noStroke();
    textAlign(LEFT, BOTTOM);
    textSize(14);
    text(sym.name.toUpperCase() + " TEMPLATES (newest has a thick border)", x0, y0 - 6);

    // Show the newest 12.
    const start = Math.max(0, list.length - 12);
    for (let i = start; i < list.length; i++) {
      const k = i - start;
      const bx = x0 + (k % cols) * (box + gap);
      const by = y0 + Math.floor(k / cols) * (box + gap);
      const isNewest = i === list.length - 1;

      fill(235);
      stroke(30);
      strokeWeight(isNewest ? 4 : 1);
      rect(bx, by, box, box, 4);
      this.drawStrokeInBox(list[i], bx, by, box);
    }

    if (list.length === 0) {
      fill(220);
      noStroke();
      textAlign(LEFT, TOP);
      textSize(14);
      text("None yet. Draw " + sym.name + " in the box.", x0, y0 + 4);
    }
  }

  // Draw a stored stroke ([[x,y],...]) shrunk to fit inside a square box.
  drawStrokeInBox(points, bx, by, box) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [px, py] of points) {
      minX = Math.min(minX, px); maxX = Math.max(maxX, px);
      minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    }
    const pad = 10;
    const size = Math.max(maxX - minX, maxY - minY) || 1;
    const s = (box - pad * 2) / size;
    // Centre the shape inside the box.
    const ox = bx + pad + ((box - pad * 2) - (maxX - minX) * s) / 2;
    const oy = by + pad + ((box - pad * 2) - (maxY - minY) * s) / 2;

    noFill();
    stroke(30);
    strokeWeight(2);
    beginShape();
    for (const [px, py] of points) vertex(ox + (px - minX) * s, oy + (py - minY) * s);
    endShape();
  }

  drawTestResult() {
    const x0 = 930;
    let y = 110;
    noStroke();
    fill(255);
    textAlign(LEFT, TOP);
    textSize(16);
    text("RESULT", x0, y);
    y += 30;

    const r = this.lastResult;
    if (!r) {
      fill(220);
      textSize(14);
      text("Draw something in the box.", x0, y);
      return;
    }

    textSize(22);
    if (r.id) {
      text(this.recognizer.getSymbol(r.id).name.toUpperCase() + "  " + Math.round(r.score * 100) + "%", x0, y);
    } else {
      text("UNKNOWN", x0, y);
      y += 28;
      textSize(13);
      text(r.reason, x0, y);
    }
    y += 40;

    // Every symbol's score, best first. If the top two are close, those
    // two symbols look too alike: make them more different, or record
    // more examples of both.
    textSize(14);
    text("All scores (minimum to count: " + Math.round(CONFIG.RECOGNIZE_MIN_SCORE * 100) + "%):", x0, y);
    y += 24;
    for (const c of r.candidates) {
      const name = this.recognizer.getSymbol(c.id).name;
      fill(220);
      text(name, x0, y);
      // A little bar for the score.
      fill(160);
      rect(x0 + 100, y + 2, 180, 12);
      fill(240);
      rect(x0 + 100, y + 2, 180 * c.score, 12);
      fill(220);
      text(Math.round(c.score * 100) + "%", x0 + 290, y);
      y += 22;
    }
  }
}
