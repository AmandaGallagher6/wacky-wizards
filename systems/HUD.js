// =====================================================================
// systems/HUD.js — everything drawn ON TOP of the world: health and
// mana bars, the spell in hand, wave info, banners, the title / pause /
// game over screens, and the (hidden by default) debug info.
//
// Like the Renderer, it only READS the game; it never changes it.
// Everything is placeholder greyscale, laid out in fixed screen spots:
//
//   ┌ health / mana / spell ┐   WAVE 3 · 12 left    ┌ kills / best ┐
//   └ [shield] [empowered]  ┘
//                       (banners: WAVE 3, CLEARED…)
//
//                     [ spell bar along the bottom ]
// =====================================================================

class HUD {
  // ------------------------------------------------------------------
  // Loading the art (once, in setup)
  // ------------------------------------------------------------------
  async load() {
    this.art = {};
    for (const [name, path] of Object.entries(HUD_ART)) {
      try {
        this.art[name] = await loadImage(path);
      } catch (err) {
        console.warn("HUD art: couldn't load " + path);
      }
    }
    // The bars: wherever bars_full and bars_empty differ. Rows with
    // differences are grouped into bands; the top band is health, the
    // bottom one mana. Each band keeps a picture of JUST its bar pixels
    // (everything else see-through), so drawing it never covers the frame.
    if (this.art.barsFull && this.art.barsEmpty) this.bars = this.findBars(this.art.barsFull, this.art.barsEmpty);
    // Where each panel's solid part starts and ends (the PNGs have
    // see-through borders), so they can sit snugly in the corners.
    this.solid = {};
    for (const name of ["barsEmpty", "wavePanel", "spellSlots", "buttonDraw", "buttonStartWave", "title"]) {
      if (this.art[name]) this.solid[name] = this.solidBox(this.art[name]);
    }
    // The Skip Tutorial button: button_skip_tutorial.png if there is one
    // (then its words are part of the picture), otherwise made from the
    // Start Wave button with its words wiped off (the words are then
    // written on in Pixelify Sans when it's drawn).
    try {
      this.art.buttonSkip = await loadImage("assets/ui/hud/button_skip_tutorial.png");
      this.skipHasText = true;
    } catch (err) {
      if (this.art.buttonStartWave) this.art.buttonSkip = this.blankButton(this.art.buttonStartWave);
      this.skipHasText = false;
    }
    if (this.art.buttonSkip) this.solid.buttonSkip = this.solidBox(this.art.buttonSkip);
    // The bars as drawn: they slide down smoothly instead of jumping.
    this.shown = null;
  }

  findBars(fullImg, emptyImg) {
    const w = fullImg.width, h = fullImg.height;
    const read = (img) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(img.canvas || img.elt, 0, 0, w, h);
      return g.getImageData(0, 0, w, h);
    };
    const full = read(fullImg), empty = read(emptyImg);
    const differs = new Uint8Array(w * h);
    const rowHas = new Array(h).fill(false);
    for (let i = 0; i < w * h; i++) {
      const k = i * 4;
      const d = Math.abs(full.data[k] - empty.data[k]) + Math.abs(full.data[k + 1] - empty.data[k + 1]) +
        Math.abs(full.data[k + 2] - empty.data[k + 2]) + Math.abs(full.data[k + 3] - empty.data[k + 3]);
      if (d > 30) { differs[i] = 1; rowHas[(i / w) | 0] = true; }
    }
    // Bands = runs of rows that have differences.
    const bands = [];
    for (let y = 0; y < h; y++) {
      if (!rowHas[y]) continue;
      const last = bands[bands.length - 1];
      if (last && y <= last.y1 + 1) last.y1 = y;
      else bands.push({ y0: y, y1: y });
    }
    const make = (band) => {
      let x0 = w, x1 = -1;
      for (let y = band.y0; y <= band.y1; y++) for (let x = 0; x < w; x++) {
        if (differs[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      }
      // A canvas with only this band's bar pixels from the full picture.
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const g = c.getContext("2d");
      const out = g.createImageData(w, h);
      for (let y = band.y0; y <= band.y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x;
        if (!differs[i]) continue;
        for (let j = 0; j < 4; j++) out.data[i * 4 + j] = full.data[i * 4 + j];
      }
      g.putImageData(out, 0, 0);
      return { canvas: c, x: x0, y: band.y0, w: x1 - x0 + 1, h: band.y1 - band.y0 + 1 };
    };
    if (bands.length < 2) {
      console.warn("HUD art: couldn't find two bars in bars_full.png / bars_empty.png");
      return null;
    }
    return { health: make(bands[0]), mana: make(bands[bands.length - 1]) };
  }

  // A copy of a button picture without its words: the dark letter pixels
  // inside the button are replaced by the nearest glass pixel in the
  // same row (so the diagonal shine stripes carry on through), leaving
  // the outline and edges alone. Returns a plain canvas.
  blankButton(img) {
    const w = img.width, h = img.height;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img.canvas || img.elt, 0, 0, w, h);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    const box = this.solidBox(img);
    // Letters = much darker than the glass (and solid), and well inside
    // the button (not its dark rim).
    const brightness = (i) => px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2];
    const inset = 6;
    const isLetter = (x, y) => {
      if (x < box.x0 + inset || x > box.x1 - inset || y < box.y0 + inset || y > box.y1 - inset) return false;
      const i = y * w + x;
      return px[i * 4 + 3] > 200 && brightness(i) < 260; // (glass is 300+, letters 120–215)
    };
    const letter = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) letter[y * w + x] = isLetter(x, y) ? 1 : 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!letter[y * w + x]) continue;
        // Nearest non-letter pixel along the row (left or right).
        for (let d = 1; d < w; d++) {
          const xs = [x - d, x + d].filter((xx) => xx >= 0 && xx < w && !letter[y * w + xx]);
          if (xs.length === 0) continue;
          const j = (y * w + xs[0]) * 4, i = (y * w + x) * 4;
          for (let k = 0; k < 4; k++) px[i + k] = px[j + k];
          break;
        }
      }
    }
    g.putImageData(data, 0, 0);
    return c;
  }

  // The box around a picture's solid (not see-through) pixels.
  solidBox(img) {
    const w = img.width, h = img.height;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img.canvas || img.elt || img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < w * h; i++) {
      if (d[i * 4 + 3] < 128) continue;
      const x = i % w, y = (i / w) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { x0, y0, x1, y1 };
  }

  // Screen units per art pixel: about HUD_LAYOUT.scale, rounded so each
  // art pixel covers a whole number of real screen pixels.
  artScale() {
    const k = gameScreen.scale * pixelDensity();
    return Math.max(1, Math.round(CONFIG.HUD_LAYOUT.scale * k)) / k;
  }

  // The scale for the bottom bar (Draw button + spell slots + Start Wave
  // button): the usual art scale, stepped down (still whole real pixels
  // per art pixel) until the whole row fits between the screen edges
  // with HUD_LAYOUT.margin to spare on each side. (Both buttons count even
  // when Start Wave is hidden, so the bar doesn't change size.)
  bottomScale() {
    const k = gameScreen.scale * pixelDensity();
    let n = Math.max(1, Math.round(CONFIG.HUD_LAYOUT.barScale * k));
    const width = (name) => this.solid[name] ? this.solid[name].x1 - this.solid[name].x0 + 1 : 0;
    const artW = width("spellSlots") + width("buttonDraw") + width("buttonStartWave");
    const room = CONFIG.GAME_WIDTH - 4 * CONFIG.HUD_LAYOUT.margin; // 2 edges + 2 gaps
    while (n > 1 && (artW * n) / k > room) n--;
    return n / k;
  }

  // Round a screen position to a whole real pixel (keeps pixel art sharp).
  snap(v) {
    const k = gameScreen.scale * pixelDensity();
    return Math.round(v * k) / k;
  }

  // A crisp Pixelify Sans size near `artPx` art pixels (each font pixel =
  // a whole number of real pixels, like the book's text).
  pixelFontSize(artPx) {
    const k = gameScreen.scale * pixelDensity();
    const wanted = artPx * this.artScale();
    const fontPixel = Math.max(1, Math.round(wanted * CONFIG.BOOK_FONT_PIXEL * k));
    return fontPixel / (CONFIG.BOOK_FONT_PIXEL * k);
  }

  // ------------------------------------------------------------------
  // During play (break, wave, and behind the pause screen).
  // ------------------------------------------------------------------
  drawPlay(game) {
    const p = game.players[0];
    const bottom = this.bars ? this.drawArtPlayerPanel(game, p) : this.drawPlayerPanel(game, p);
    this.drawStatusTags(game, p, bottom + 6);
    this.topBoxesBottom = bottom; // (the tutorial text stays below the boxes up top)
    if (this.art && this.art.wavePanel) {
      const waveBottom = this.drawArtWavePanel(game);
      this.drawScorePanel(game, waveBottom + 6);
      this.topBoxesBottom = Math.max(bottom, this.scoreBottom || 0);
      this.drawBanner(game);
    } else {
      this.drawScorePanel(game);
      this.drawWaveInfo(game);
    }
    this.drawHurtFlash(p);
  }

  // Top-left, with the art: bars_empty.png, then each bar cropped from
  // the left to the (smoothly shown) fraction. Under it: the spell in
  // hand. Returns the bottom of what it drew.
  drawArtPlayerPanel(game, p) {
    const L = CONFIG.HUD_LAYOUT;
    const img = this.art.barsEmpty;
    const s = this.artScale();
    // Top-left corner: the solid edge's first `edgeOverlap` columns and
    // rows hang just off the screen.
    const box = this.solid.barsEmpty;
    const x = this.snap(-(box.x0 + L.edgeOverlap) * s), y = this.snap(-(box.y0 + L.edgeOverlap) * s);

    // Shown values: slide DOWN smoothly (95% in barShrinkTime), jump up.
    const dt = Math.min(deltaTime / 1000, 0.1);
    if (!this.shown) this.shown = { hp: p.hp, mana: p.mana };
    const k = 1 - Math.exp((-3 * dt) / L.barShrinkTime);
    for (const [key, actual] of [["hp", p.hp], ["mana", p.mana]]) {
      if (actual < this.shown[key]) this.shown[key] += (actual - this.shown[key]) * k;
      else this.shown[key] = actual;
    }

    const ctx = drawingContext;
    ctx.imageSmoothingEnabled = false;
    image(img, x, y, img.width * s, img.height * s);
    // Health: below 25% it pulses, so you notice you're in danger.
    const low = p.hp / p.maxHp < 0.25;
    ctx.globalAlpha = low ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(millis() / 120)) : 1;
    this.drawBarArt(this.bars.health, x, y, s, this.shown.hp / p.maxHp);
    // Mana: dimmer when you can't afford the spell in hand.
    const cost = p.currentCost();
    const canAfford = !p.readySpell || p.mana >= cost;
    ctx.globalAlpha = canAfford ? 1 : 0.55;
    this.drawBarArt(this.bars.mana, x, y, s, this.shown.mana / p.maxMana);
    ctx.globalAlpha = 1;
    // Tutorial: the mana bar gets an outline (that pulses bigger) when a
    // step points at it.
    if (game.tutorial && game.tutorial.highlighted("mana")) {
      const m = this.bars.mana;
      this.outlineRect(x + m.x * s, y + m.y * s, m.w * s, m.h * s);
    }
    ctx.imageSmoothingEnabled = true;
    // "HEALTH" and "MANA" just above their bars.
    push();
    noStroke();
    fill(L.ink);
    textAlign(LEFT, BOTTOM);
    textSize(this.pixelFontSize(L.barLabelSize));
    for (const [bar, label] of [[this.bars.health, "HEALTH"], [this.bars.mana, "MANA"]]) {
      text(label, this.snap(x + bar.x * s), this.snap(y + (bar.y - L.barLabelGap) * s));
    }
    // How much mana you have ("37 / 100"), at the right end of the same line.
    const mb = this.bars.mana;
    textAlign(RIGHT, BOTTOM);
    text(Math.floor(p.mana) + " / " + p.maxMana,
      this.snap(x + (mb.x + mb.w) * s), this.snap(y + (mb.y - L.barLabelGap) * s));
    pop();

    // A tick on the mana bar: what the next cast costs.
    if (p.readySpell) {
      const m = this.bars.mana;
      const tickX = x + (m.x + m.w * Math.min(1, cost / p.maxMana)) * s;
      stroke(255);
      strokeWeight(2);
      line(tickX, y + (m.y - 2) * s, tickX, y + (m.y + m.h + 2) * s);
    }

    // The spell in hand, under the panel (its solid bottom edge), in a box
    // no wider than the panel: from `margin` to the panel's right edge.
    // Long lines wrap.
    this.panelWidth = (box.x1 + 1 - box.x0 - L.edgeOverlap) * s; // (also used by the KILLS box)
    const tx = L.margin;
    const ty = y + (box.y1 + 1) * s + 4;
    const tw = this.panelWidth - L.margin;
    const pad = 6, lineH = L.infoSize + 4;
    textSize(this.crisp(L.infoSize));
    const rows = []; // [text, reddish?]
    const add = (str, red = false) => {
      for (const l of this.wrapText(str, tw - 2 * pad)) rows.push([l, red]);
    };
    if (p.readySpell) {
      add("IN HAND: " + p.readySpell.name);
      add(cost + " mana (" + (p.freshCast ? "fresh" : "quick-cast") + ")");
      add(canAfford ? "left-click to cast" : "not enough mana", !canAfford); // reddish when you can't afford it
    } else {
      add("IN HAND: nothing");
      add("Q = draw a spell");
    }
    const th = rows.length * lineH + 2 * pad - 4;
    this.stoneBox(tx, ty, tw, th, L.stoneDark);
    noStroke();
    textAlign(LEFT, TOP);
    rows.forEach(([l, red], i) => {
      fill(red ? [110, 60, 50] : L.ink);
      text(l, this.snap(tx + pad), this.snap(ty + pad - 1 + i * lineH));
    });
    return ty + th;
  }

  // Split text into lines no wider than maxW (at the current text size).
  wrapText(str, maxW) {
    const lines = [];
    let line = "";
    for (const word of str.split(" ")) {
      const tryLine = line ? line + " " + word : word;
      if (line && textWidth(tryLine) > maxW) {
        lines.push(line);
        line = word;
      } else {
        line = tryLine;
      }
    }
    lines.push(line);
    return lines;
  }

  // One bar from the full picture, the left `fraction` of it.
  drawBarArt(bar, x, y, s, fraction) {
    const f = constrain(fraction, 0, 1);
    if (f <= 0) return;
    const sw = bar.w * f;
    drawingContext.drawImage(bar.canvas, bar.x, bar.y, sw, bar.h, x + bar.x * s, y + bar.y * s, sw * s, bar.h * s);
  }

  // Top-right: wave_panel.png with the wave number and, during a break,
  // the time until the next wave / during a wave, the enemies left.
  // Returns its bottom edge.
  drawArtWavePanel(game) {
    const L = CONFIG.HUD_LAYOUT, T = L.waveText;
    const img = this.art.wavePanel;
    const s = this.artScale();
    // Top-right corner: the solid edge's last `edgeOverlap` columns and
    // first rows hang just off the screen.
    const box = this.solid.wavePanel;
    const x = this.snap(CONFIG.GAME_WIDTH - (box.x1 + 1 - L.edgeOverlap) * s);
    const y = this.snap(-(box.y0 + L.edgeOverlap) * s);
    drawingContext.imageSmoothingEnabled = false;
    image(img, x, y, img.width * s, img.height * s);
    drawingContext.imageSmoothingEnabled = true;

    const w = game.waves;
    const state = game.state === STATES.PAUSED ? game.stateBeforePause : game.state;
    const onBreak = state === STATES.BREAK;
    const title = "WAVE " + (onBreak ? w.waveNumber + 1 : w.waveNumber);
    // (During the tutorial the countdown is hidden: it isn't running.)
    const info = game.tutorial ? "TUTORIAL"
      : onBreak ? "STARTS IN " + Math.ceil(w.breakTimeLeft) + "s" : w.enemiesLeft(game) + " ENEMIES LEFT";
    push();
    if (bookArt && bookArt.font) textFont(bookArt.font);
    noStroke();
    fill(CONFIG.BOOK_INK);
    textAlign(CENTER, CENTER);
    textSize(this.pixelFontSize(T.titleSize));
    text(title, this.snap(x + T.x * s), this.snap(y + T.titleY * s));
    textSize(this.pixelFontSize(T.infoSize));
    text(info, this.snap(x + T.x * s), this.snap(y + T.infoY * s));
    pop();

    return y + (box.y1 + 1) * s;
  }

  // ---------------- a new spell's reveal paper ----------------

  // Called every frame before the game updates. Follows the first spell
  // in game.revealQueue: times its pop-up, waits (after a short guard)
  // for any click or key, fades it out, then removes it from the queue
  // (the next one, if any, pops up after). Returns true while a paper is
  // showing, so sketch.js can keep other input away from the game.
  updateReveal(game, input, camera) {
    if (game.revealQueue.length === 0) {
      this.reveal = null;
      return false;
    }
    const L = CONFIG.REVEAL_LOOK;
    const dt = Math.min(deltaTime / 1000, 0.1);
    const item = game.revealQueue[0];
    if (!this.reveal || this.reveal.item !== item) {
      // Where the scroll is on screen right now (the paper grows from there).
      const z = camera.zoom;
      this.reveal = {
        item, t: 0, out: -1,
        fromX: (item.x - camera.snapWorld(camera.x)) * z,
        fromY: (item.y - camera.snapWorld(camera.y)) * z,
      };
    }
    const r = this.reveal;
    r.t += dt;
    const pressed = input.keysPressed.size > 0 ||
      input.pointerEvents.some((e) => e.type === "down" || e.type === "rightdown");
    if (r.out < 0 && r.t >= L.inputGuard && pressed) r.out = 0; // start fading out
    if (r.out >= 0) {
      r.out += dt;
      if (r.out >= L.fadeTime) {
        game.revealQueue.shift(); // done: the game carries on (or the next paper)
        this.reveal = null;
      }
    }
    return true;
  }

  // The paper: growing from the scroll's spot to the middle of the
  // screen (fast, then slowing down), the game behind darkened a little;
  // fading out once closed. Only the paper itself, no text.
  drawReveal(game) {
    const r = this.reveal;
    if (!r) return;
    const img = REVEAL_IMAGES[r.item.id];
    if (!img) return;
    const L = CONFIG.REVEAL_LOOK;
    const pop = constrain(r.t / L.popTime, 0, 1);
    const grow = 1 - Math.pow(1 - pop, 3); // ease-out
    const fade = r.out >= 0 ? constrain(1 - r.out / L.fadeTime, 0, 1) : 1;
    const ctx = drawingContext;

    noStroke();
    fill(0, 255 * L.dim * grow * fade);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    const k = gameScreen.scale * pixelDensity();
    const full = Math.max(1, Math.round(L.scale * k)) / k; // whole real pixels per art pixel
    const s = full * (0.1 + 0.9 * grow);
    const cx = lerp(r.fromX, CONFIG.GAME_WIDTH / 2, grow);
    const cy = lerp(r.fromY, CONFIG.GAME_HEIGHT / 2, grow);
    ctx.globalAlpha = fade;
    ctx.imageSmoothingEnabled = false;
    const w = img.width * s, h = img.height * s;
    image(img, pop >= 1 ? this.snap(cx - w / 2) : cx - w / 2, pop >= 1 ? this.snap(cy - h / 2) : cy - h / 2, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;

    // Above the paper, once it has popped up: what kind of spell it is
    // and its name.
    if (pop >= 1) {
      const id = r.item.id;
      const isElement = !!ELEMENTS[id];
      const name = (ELEMENTS[id] || MODIFIERS[id]).name.toUpperCase();
      const a = 255 * fade;
      const top = cy - h / 2;
      textAlign(CENTER, BOTTOM);
      this.outlinedText(isElement ? "NEW ELEMENT" : "NEW MODIFIER", this.snap(cx), this.snap(top - 46), 18, [230, 220, 190, a], a);
      this.outlinedText(name, this.snap(cx), this.snap(top - 6), 40, [255, 255, 255, a], a);
    }
  }

  // ---------------- the Draw / Start Wave buttons ----------------

  // The two buttons' screen rectangles (their solid part), next to the
  // spell slots along the bottom: Draw to the left, Start Wave to the
  // right, HUD_LAYOUT.margin apart. Start Wave only during a break.
  // During the tutorial, Skip Tutorial takes Start Wave's place (until
  // the tutorial's last step brings Start Wave back).
  // Neither while the spell book is open (the spell bar is hidden then).
  buttons(game) {
    const art = spellBook && spellBook.artLayout();
    if (!art || !this.art.buttonDraw || drawingCanvas.isOpen) return [];
    const L = CONFIG.HUD_LAYOUT, s = this.bottomScale();
    if (!this.buttonBoxes) {
      this.buttonBoxes = { draw: this.solid.buttonDraw };
      if (this.art.buttonStartWave) this.buttonBoxes.start = this.solid.buttonStartWave;
    }
    const bottom = CONFIG.GAME_HEIGHT - L.margin;
    const place = (name, img, box, rightEdge, leftEdge) => {
      const w = (box.x1 - box.x0 + 1) * s, h = (box.y1 - box.y0 + 1) * s;
      const x = rightEdge !== undefined ? rightEdge - w : leftEdge;
      return { name, img, box, x, y: bottom - h, w, h, s };
    };
    const list = [place("draw", this.art.buttonDraw, this.buttonBoxes.draw, art.box.x - L.margin)];
    const state = game.state;
    const right = art.box.x + art.box.w + L.margin;
    if (game.tutorial && !game.tutorial.showStartButton()) {
      if (this.art.buttonSkip) list.push(place("skip", this.art.buttonSkip, this.solid.buttonSkip, undefined, right));
    } else if (state === STATES.BREAK && this.buttonBoxes.start) {
      list.push(place("start", this.art.buttonStartWave, this.buttonBoxes.start, undefined, right));
    }
    return list;
  }

  // Which button (name) is at this screen point, or null.
  buttonAt(game, gx, gy) {
    for (const b of this.buttons(game)) {
      if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) return b.name;
    }
    return null;
  }

  // Draw them. Under the mouse: a little bigger and brighter; held down:
  // a little smaller (pressed in). Scaled around their middle.
  drawButtons(game) {
    const L = CONFIG.HUD_LAYOUT;
    const m = gameScreen.toGame(mouseX, mouseY);
    const ctx = drawingContext;
    for (const b of this.buttons(game)) {
      const over = m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
      // Tutorial: the button a step points at gets an outline and grows
      // and shrinks with the pulse.
      const glowName = { draw: "drawButton", start: "startButton" }[b.name];
      const lit = game.tutorial && glowName && game.tutorial.highlighted(glowName);
      const k = (over ? (mouseIsPressed ? L.buttonPressScale : L.buttonHoverScale) : 1) * (lit ? this.pulseScale() : 1);
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const img = b.img;
      const src = img.canvas || img.elt || img; // (a p5 image or a plain canvas)
      const fullW = img.width * b.s * k, fullH = img.height * b.s * k;
      // The picture's top-left, so its solid part stays centred on (cx, cy).
      const ix = cx - ((b.box.x0 + (b.box.x1 - b.box.x0 + 1) / 2) * b.s * k);
      const iy = cy - ((b.box.y0 + (b.box.y1 - b.box.y0 + 1) / 2) * b.s * k);
      if (lit) this.outlineImage(img, ix, iy, fullW, fullH);
      ctx.imageSmoothingEnabled = false;
      // The book can't be opened in this tutorial step: Draw looks faded.
      const locked = b.name === "draw" && game.tutorial && !game.tutorial.bookAllowed();
      if (locked) ctx.globalAlpha = 0.45;
      ctx.drawImage(src, ix, iy, fullW, fullH);
      ctx.globalAlpha = 1;
      if (b.name === "skip" && !this.skipHasText) {
        // The words, in the middle of the button's solid part.
        push();
        noStroke();
        fill(TUTORIAL.skipTextColour);
        textAlign(CENTER, CENTER);
        textSize(this.pixelFontSize(TUTORIAL.skipTextSize) * (b.s / this.artScale()) * k);
        text(TUTORIAL.skipText, this.snap(cx), this.snap(cy));
        pop();
      }
      if (over && !mouseIsPressed && !locked) {
        // Brighter: the same picture again, added on top faintly.
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.15;
        ctx.drawImage(src, ix, iy, fullW, fullH);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      ctx.imageSmoothingEnabled = true;
    }
  }

  // The big banner in the middle ("WAVE 3", "WAVE 3 CLEARED"), fading out.
  drawBanner(game) {
    const w = game.waves;
    const cx = CONFIG.GAME_WIDTH / 2;
    let bannerText = null;
    let alpha = 255;
    if (w.isIncoming(game)) {
      bannerText = "WAVE " + (w.waveNumber + 1) + " INCOMING  " + Math.ceil(w.breakTimeLeft);
    } else if (w.banner) {
      bannerText = w.banner.text;
      alpha = 255 * Math.min(1, w.banner.timeLeft / 0.5);
    }
    if (!bannerText) return;
    textAlign(CENTER, CENTER);
    this.outlinedText(bannerText, cx, 182, 40, [255, 255, 255, alpha], alpha);
  }

  // Top-left (placeholder version, used if the art is missing): health,
  // mana, spell in hand. Returns its bottom edge.
  drawPlayerPanel(game, p) {
    const x = 12, y = 12, w = 410, h = 96;
    this.panel(x, y, w, h);

    // ---- HEALTH ----
    // Below 25% the bar pulses, so you notice you're in danger.
    const low = p.hp / p.maxHp < 0.25;
    const pulse = low ? 150 + 105 * (0.5 + 0.5 * Math.sin(millis() / 120)) : 245;
    this.bar(x + 70, y + 12, 200, 16, p.hp / p.maxHp, pulse);
    this.label("HEALTH", x + 10, y + 20);
    this.value(Math.ceil(p.hp) + " / " + p.maxHp + (low ? "  LOW!" : ""), x + 278, y + 20);

    // ---- MANA ----
    // If you can't afford the spell in hand, the bar dims; a tick mark
    // shows how much the next cast costs.
    const cost = p.currentCost();
    const canAfford = !p.readySpell || p.mana >= cost;
    this.bar(x + 70, y + 36, 200, 16, p.mana / p.maxMana, canAfford ? 200 : 120);
    if (p.readySpell) {
      const tickX = x + 70 + 200 * Math.min(1, cost / p.maxMana);
      stroke(255);
      strokeWeight(2);
      line(tickX, y + 33, tickX, y + 55);
    }
    this.label("MANA", x + 10, y + 44);
    this.value(Math.floor(p.mana) + " / " + p.maxMana + "  +" + p.manaRegen + "/s", x + 278, y + 44);

    // ---- SPELL IN HAND ----
    noStroke();
    textAlign(LEFT, CENTER);
    textSize(13);
    if (p.readySpell) {
      fill(255);
      const how = p.freshCast ? "freshly drawn" : "quick-cast";
      text("IN HAND: " + p.readySpell.name, x + 10, y + 68);
      fill(canAfford ? 210 : 150);
      textSize(11);
      text(cost + " mana (" + how + ")" + (canAfford ? "  —  left-click to cast" : "  —  not enough mana"),
        x + 10, y + 84);
    } else {
      fill(210);
      text("IN HAND: nothing  —  press Q to draw a spell", x + 10, y + 74);
    }
    return y + h;
  }

  // Small "pill" tags under the player panel for anything active.
  drawStatusTags(game, p, y = 114) {
    const tags = [];
    p.shields.forEach((sh, i) => {
      tags.push((i === 0 ? "SHIELD " : "INNER SHIELD ") + Math.ceil(sh.absorb) + " · " + sh.timeLeft.toFixed(1) + "s");
    });
    if (p.empower > 0) tags.push("NEXT SPELL +" + Math.round(p.empower * 100) + "%");
    if (p.growTimer > 0) tags.push("GROWN · " + p.growTimer.toFixed(1) + "s");
    const clone = game.clones.find((c) => c.ownerId === p.id);
    if (clone) tags.push("CLONE READY · " + clone.timeLeft.toFixed(1) + "s");
    if (game.timeScale < 1) tags.push("TIME SLOWED");

    let x = 12;
    textSize(11);
    for (const t of tags) {
      const w = textWidth(t) + 16;
      noStroke();
      fill(230, 220);
      rect(x, y, w, 20, 10);
      fill(30);
      textAlign(CENTER, CENTER);
      text(t, x + w / 2, y + 10);
      x += w + 6;
    }
  }

  // Top-right: kills and best wave.
  // (With the art: no wider than the health/mana panel, the same size
  // text as the IN HAND box.)
  drawScorePanel(game, y = 12) {
    const L = CONFIG.HUD_LAYOUT;
    const art = this.panelWidth > 0;
    const lineH = art ? L.infoSize + 4 : 20;
    const w = art ? this.panelWidth - L.margin : 200, h = 2 * lineH + 8;
    const x = CONFIG.GAME_WIDTH - w - L.margin;
    this.stoneBox(x, y, w, h, L.stoneDark);
    this.scoreBottom = y + h;
    // Under it, reminders: sound off, debug mode on.
    textAlign(RIGHT, TOP);
    if (sounds && sounds.muted) {
      this.outlinedText("SOUND OFF (M)", this.snap(x + w), this.snap(this.scoreBottom + 4), 11, 255);
      this.scoreBottom += 18;
    }
    if (game.debugMode) {
      this.outlinedText("DEBUG KEYS ON", this.snap(x + w), this.snap(this.scoreBottom + 4), 11, 255);
      this.scoreBottom += 18;
    }
    noStroke();
    fill(L.ink);
    textSize(this.crisp(art ? L.infoSize : 12));
    const row1 = y + 4 + lineH / 2, row2 = row1 + lineH;
    textAlign(LEFT, CENTER);
    text("KILLS", this.snap(x + 6), this.snap(row1));
    text("BEST WAVE", this.snap(x + 6), this.snap(row2));
    textAlign(RIGHT, CENTER);
    text(String(game.kills), this.snap(x + w - 6), this.snap(row1));
    text(String(Math.max(game.bestWave, game.waves.waveNumber)), this.snap(x + w - 6), this.snap(row2));
  }

  // Top-centre: wave number / break countdown. Middle: big banners
  // ("WAVE 3", "WAVE 3 CLEARED", "WAVE 4 INCOMING").
  drawWaveInfo(game) {
    const w = game.waves;
    // Centred, but on a narrow window pushed right so it never overlaps
    // the player panel on the left (which ends at x = 422).
    const cx = Math.max(CONFIG.GAME_WIDTH / 2, 600);
    const state = game.state === STATES.PAUSED ? game.stateBeforePause : game.state;

    noStroke();
    fill(255);
    textAlign(CENTER, TOP);
    textSize(24);
    if (state === STATES.BREAK) {
      text("BREAK  ·  wave " + (w.waveNumber + 1) + " in " + Math.ceil(w.breakTimeLeft) + "s", cx, 12);
      textSize(13);
      fill(220);
      text("Draw and test spells freely  ·  N = start the wave now", cx, 42);
    } else {
      text("WAVE " + w.waveNumber, cx, 12);
      textSize(14);
      fill(220);
      text("Enemies left: " + w.enemiesLeft(game), cx, 42);
    }

    // Big banner, fading out.
    let bannerText = null;
    let alpha = 255;
    if (w.isIncoming(game)) {
      bannerText = "WAVE " + (w.waveNumber + 1) + " INCOMING  " + Math.ceil(w.breakTimeLeft);
    } else if (w.banner) {
      bannerText = w.banner.text;
      alpha = 255 * Math.min(1, w.banner.timeLeft / 0.5); // fade over the last half second
    }
    if (bannerText) {
      fill(0, alpha * 0.5);
      rectMode(CENTER);
      rect(cx, 180, 540, 70, 10);
      rectMode(CORNER);
      fill(255, alpha);
      textAlign(CENTER, CENTER);
      textSize(40);
      text(bannerText, cx, 182);
    }
  }

  // A white flash around the screen edges right after you lose health.
  drawHurtFlash(p) {
    if (p.hurtTimer <= 0) return;
    const a = 140 * (p.hurtTimer / CONFIG.HURT_FLASH_TIME);
    noFill();
    stroke(255, a);
    strokeWeight(24);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);
  }

  // ------------------------------------------------------------------
  // Full-screen states: title, pause, game over.
  // ------------------------------------------------------------------
  drawScreens(game, recognizer) {
    if (![STATES.TITLE, STATES.PAUSED, STATES.GAME_OVER].includes(game.state)) return;
    // These screens are designed 1000 units wide. On a narrower window,
    // shrink them (around the top-centre) so nothing runs off the sides.
    const fit = Math.min(1, CONFIG.GAME_WIDTH / 1000);
    this.dimScreen(game.state === STATES.GAME_OVER ? 185 : 175);
    push();
    translate(CONFIG.GAME_WIDTH / 2, 0);
    scale(fit);
    const cx = 0; // centre line (after the translate above)
    const cy = CONFIG.GAME_HEIGHT / 2;

    if (game.state === STATES.TITLE) {
      // The title card (title.png), or the words if it didn't load.
      // Everything below is pushed down by `y` so it sits under the card.
      let y = 0;
      if (this.art.title) {
        y = this.drawTitleCard(cx, 24) - 150;
      } else {
        this.bigText("WACKY WIZARDZ", cx, 150, 72);
      }
      this.smallText("Draw spells. Survive the waves.", cx, y + 205, 18);
      this.smallText("ENTER = start     T = record your spell symbols", cx, y + 250, 20);
      this.smallText("DEBUG:   U = start with every symbol  [" + (CONFIG.START_WITH_ALL_SYMBOLS ? "ON" : "OFF") +
        "]      [ / ] = start at wave  [" + CONFIG.DEBUG_START_WAVE + "]", cx, y + 280, 15);
      if (game.bestWave > 0) this.smallText("Best: wave " + game.bestWave, cx, y + 304, 15);
      this.drawControls(cx, y + 340);
    } else if (game.state === STATES.PAUSED) {
      this.bigText("PAUSED", cx, 130, 56);
      this.smallText("P, Esc or H to resume", cx, 178, 18);
      // DEBUG mode (L): its state, and while on, the keys and the next wave.
      const next = game.waves.waveNumber + (game.stateBeforePause === STATES.WAVE ? 0 : 1);
      this.smallText("DEBUG:   L = debug keys anytime  [" + (game.debugMode ? "ON" : "OFF") + "]" +
        (game.debugMode ? "      [ / ] = change wave  (" + (game.stateBeforePause === STATES.WAVE ? "now in wave " : "next: wave ") + next +
          ")      U = unlock every symbol" : ""), cx, 212, 15);
      this.drawControls(cx, 250);
    } else if (game.state === STATES.GAME_OVER) {
      this.bigText("GAME OVER", cx, cy - 70, 64);
      this.smallText("You reached wave " + game.waves.waveNumber + "   ·   Enemies defeated: " + game.kills, cx, cy, 20);
      this.smallText(game.newBest ? "NEW BEST!" : "Best: wave " + game.bestWave, cx, cy + 34, 20);
      this.smallText("R = restart", cx, cy + 90, 20);
    }
    pop();
  }

  // The title card: only its solid part (the PNG has a lot of see-through
  // space around the words), CONFIG.HUD_LAYOUT.titleScale screen units
  // per art pixel, centred on cx with its top at `top`. Pixels stay sharp.
  // Returns where its bottom ends up.
  drawTitleCard(cx, top) {
    const img = this.art.title, b = this.solid.title;
    const k = CONFIG.HUD_LAYOUT.titleScale;
    // (2 pixels of room, so soft see-through edges aren't cut off.)
    const x0 = Math.max(0, b.x0 - 2), y0 = Math.max(0, b.y0 - 2);
    const w = Math.min(img.width, b.x1 + 3) - x0, h = Math.min(img.height, b.y1 + 3) - y0;
    const ctx = drawingContext;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img.canvas || img.elt, x0, y0, w, h, this.snap(cx - (w * k) / 2), this.snap(top), w * k, h * k);
    ctx.imageSmoothingEnabled = true;
    return top + h * k;
  }

  // Every control, in two columns, centred on cx.
  drawControls(cx, top) {
    const left = [
      ["WASD / arrows", "move"],
      ["Left-click", "cast the spell in hand"],
      ["Right-click", "staff swing"],
      ["Q", "open / hide the spell canvas"],
      ["Drag", "draw a symbol"],
      ["Shift + drag", "draw a connecting line"],
      ["Enter", "confirm spell (saves it to the bar)"],
      ["Walk over a drop", "pick it up (spell scroll / mana / health)"],
    ];
    const right = [
      ["Backspace / C", "undo / clear (canvas)"],
      ["Space", "next saved spell"],
      ["1–6 or click slot", "choose a saved spell"],
      ["Right-click slot", "delete a saved spell"],
      ["N", "start the next wave (in a break)"],
      ["P / Esc / H", "pause and show controls"],
      ["M", "sound on / off"],
      ["` (backtick)", "debug info on / off"],
      ["U", "debug: unlock every symbol"],
      ["[ / ]", "debug: start / next wave (tutorial: step)"],
      ["L (paused)", "debug: [ / ] and U anytime"],
    ];
    const L = CONFIG.HUD_LAYOUT;
    this.stoneBox(cx - 470, top - 14, 940, Math.max(left.length, right.length) * 26 + 28, L.stoneLight); // tall enough for the longer column
    const drawColumn = (rows, x) => {
      rows.forEach(([key, what], i) => {
        const y = top + i * 26;
        noStroke();
        fill(L.ink);
        textAlign(RIGHT, TOP);
        textSize(this.crisp(14));
        text(key, x + 150, y);
        fill(L.stoneEdge);
        textAlign(LEFT, TOP);
        text(what, x + 166, y);
      });
    };
    drawColumn(left, cx - 460);
    drawColumn(right, cx + 10);
  }

  // ------------------------------------------------------------------
  // Debug info (toggle with the ` key).
  // ------------------------------------------------------------------
  drawDebug(game) {
    const p = game.players[0];
    const lines = [
      "DEBUG  (` to hide)",
      "FPS: " + Math.round(frameRate()),
      "State: " + game.state + "  " + game.stateTime.toFixed(1) + "s",
      "Player: (" + Math.round(p.x) + ", " + Math.round(p.y) + ") facing " + p.facing +
        "   ground: " + (gameMap.movement ? TERRAIN_NAMES[gameMap.movement.codeAt(p.x, p.y)] : "?") +
        (p.onStairs ? " (ON STAIRS)" : "") + (p.behind ? "  BEHIND" : ""),
      "Enemies: " + game.enemies.length + "   drawn: " + (renderer.enemiesDrawn ?? 0) +
        "   chasing: " + game.enemies.filter((e) => e.mode === "chase").length,
      "Spells: " + game.projectiles.length +
        "   Arrows: " + game.enemyProjectiles.length + "   Effects: " + game.effects.length,
      "Test keys: G = spawn goblin   B = spawn brute",
    ];
    const x = CONFIG.GAME_WIDTH - 372, y = 150;
    textAlign(LEFT, TOP);
    lines.forEach((l, i) => this.outlinedText(l, x + 10, y + 8 + i * 17, 12, 255));
  }

  // ------------------------------------------------------------------
  // Little drawing helpers.
  // ------------------------------------------------------------------
  // The tutorial
  // ------------------------------------------------------------------

  // How much bigger a highlighted thing is right now (1 = normal size).
  // It grows and shrinks back smoothly over pulseTime seconds, then stays
  // at normal size for pulseRest seconds, and again.
  pulseScale() {
    const T = TUTORIAL;
    const u = ((millis() / 1000) % (T.pulseTime + T.pulseRest)) / T.pulseTime; // 0 → 1 while pulsing
    return u < 1 ? 1 + T.pulseGrow * Math.sin(u * Math.PI) : 1;
  }

  // A rectangle (x, y, w, h) made k times bigger around its middle.
  grow(x, y, w, h, k) {
    return { x: x + (w - w * k) / 2, y: y + (h - h * k) / 2, w: w * k, h: h * k };
  }

  // A solid one-colour copy of a picture (same shape), made once per
  // picture and colour, then kept (a WeakMap forgets it if the picture
  // goes away).
  silhouette(source, colour) {
    if (!this.silhouettes) this.silhouettes = new WeakMap();
    let byColour = this.silhouettes.get(source);
    if (!byColour) this.silhouettes.set(source, (byColour = {}));
    const key = colour.join(",");
    if (!byColour[key]) {
      const c = document.createElement("canvas");
      c.width = source.width; c.height = source.height;
      const g = c.getContext("2d");
      g.drawImage(source, 0, 0);
      g.globalCompositeOperation = "source-in"; // keep the shape, change the colour
      g.fillStyle = "rgb(" + key + ")";
      g.fillRect(0, 0, c.width, c.height);
      byColour[key] = c;
    }
    return byColour[key];
  }

  // A solid ring r thick around a picture's shape (draw it BEFORE the
  // picture, which then covers the middle): the one-colour copy, drawn
  // nudged r away in 16 directions (and half as far, for thick rings, so
  // there are no gaps).
  // crop: {x, y, w, h} in the picture's pixels, to use only that part.
  shapeRing(source, x, y, w, h, colour, r, crop = null) {
    const shape = this.silhouette(source, colour);
    const ctx = drawingContext;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const d of r > 3 ? [r, r / 2] : [r]) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
        if (crop) ctx.drawImage(shape, crop.x, crop.y, crop.w, crop.h, x + dx, y + dy, w, h);
        else ctx.drawImage(shape, x + dx, y + dy, w, h);
      }
    }
    ctx.restore();
  }

  // The tutorial's highlight around a picture: a big outline in
  // outlineColour (draw it BEFORE the picture).
  outlineImage(img, x, y, w, h) {
    const T = TUTORIAL, source = img.canvas || img.elt || img;
    this.shapeRing(source, x, y, w, h, T.outlineColour, T.outlineSize);
  }

  // The tutorial's highlight around a rectangle (e.g. the mana bar),
  // growing and shrinking with the pulse.
  outlineRect(x, y, w, h) {
    const T = TUTORIAL, ctx = drawingContext;
    const g = this.grow(x, y, w, h, this.pulseScale());
    const r = T.outlineSize;
    ctx.save();
    ctx.strokeStyle = "rgb(" + T.outlineColour.join(",") + ")";
    ctx.lineWidth = r;
    ctx.strokeRect(g.x - r / 2, g.y - r / 2, g.w + r, g.h + r); // just outside the bar
    ctx.restore();
  }

  // The current tutorial instruction, outlined like the banners. Words
  // marked {blue:…} / {purple:…} in data/tutorial.js are coloured; long
  // messages wrap onto more lines.
  // Where: book closed → just above the spell slots (its last line ends
  // messageGap above them). Book open → just above the book (but below
  // the IN HAND / KILLS boxes); if it doesn't fit there, the text shrinks
  // (not below messageMinSize).
  drawTutorial(game) {
    const t = game.tutorial;
    if (!t || game.state === STATES.PAUSED || game.state === STATES.GAME_OVER) return;
    const T = TUTORIAL;
    const W = CONFIG.GAME_WIDTH, maxW = Math.min(W * 0.9, T.messageMaxWidth);
    const slots = spellBook && spellBook.artLayout();
    // (Leaving room for the slot in hand, which sits higher, with its outline.)
    const L = CONFIG.HUD_LAYOUT;
    const slotsTop = slots ? slots.box.y - (L.slotLift + L.slotOutline) * slots.s : CONFIG.GAME_HEIGHT - 110;
    const continueH = t.waitingForClick() ? T.continueSize + 4 : 0;

    let area; // { top, bottom } the message must fit in
    if (drawingCanvas.isOpen && bookArt) {
      // (book.png has see-through space above the book itself: measure
      // where the solid part starts, once.)
      if (!this.bookSolid) this.bookSolid = this.solidBox(bookArt.book);
      const top = Math.max(T.messageTop, (this.topBoxesBottom || 0) + T.messageGap); // below the IN HAND / KILLS boxes
      area = { top, bottom: bookArt.y + this.bookSolid.y0 * bookArt.scale - T.messageGap };
    } else {
      area = { top: 0, bottom: slotsTop - T.messageGap };
    }

    push();
    // The biggest size (up to messageSize) whose lines fit in the area.
    let size = T.messageSize, lines, lineH;
    for (;;) {
      textSize(this.crisp(size));
      lines = this.wrapColouredWords(this.colouredWords(t.step.message), maxW);
      lineH = size * T.messageLineGap;
      if (lines.length * lineH + continueH <= area.bottom - area.top || size <= T.messageMinSize) break;
      size -= 2;
    }
    const totalH = lines.length * lineH + continueH;
    // Book open or closed: sitting just above the book / the slots.
    const top = area.bottom - totalH;

    textAlign(LEFT, TOP);
    lines.forEach((line, row) => {
      const width = line.reduce((sum, w) => sum + w.width, 0);
      let x = W / 2 - width / 2;
      const y = top + row * lineH;
      for (const w of line) {
        this.outlinedText(w.text, this.snap(x), this.snap(y), size, w.colour ? T.colours[w.colour] : 255);
        x += w.width;
      }
    });
    // "click to continue" under steps that wait for a click.
    if (continueH) {
      textAlign(CENTER, TOP);
      this.outlinedText(T.continueText, W / 2, this.snap(top + lines.length * lineH + 2), T.continueSize, 210);
    }
    pop();
  }

  // "Draw an {blue:element}." → a list of words (each with its trailing
  // space and colour), ready to be wrapped into lines.
  colouredWords(message) {
    const words = [];
    const parts = message.split(/(\{[a-z]+:[^}]*\})/); // keep the {…} pieces
    for (const part of parts) {
      const marked = part.match(/^\{([a-z]+):([^}]*)\}$/);
      const colour = marked ? marked[1] : null;
      const str = marked ? marked[2] : part;
      // Split into words, keeping the spaces with the word before them.
      for (const piece of str.match(/\S+\s*|\s+/g) || []) words.push({ text: piece, colour });
    }
    return words;
  }

  // Put words into lines no wider than maxW (uses the current text size).
  wrapColouredWords(words, maxW) {
    // p5 measures a space at the END of some text as 0 wide, so spaces
    // are measured separately: "x x" minus "xx" = one space.
    // The black outline (outlinedText) eats into the gaps between words,
    // so each space is also widened by the outline's thickness.
    const spaceW = textWidth("x x") - textWidth("xx") + textSize() * CONFIG.HUD_LAYOUT.outline;
    const widthOf = (str) => textWidth(str.trimEnd()) + (str.length - str.trimEnd().length) * spaceW;
    const lines = [[]];
    let lineW = 0;
    for (const w of words) {
      w.width = widthOf(w.text);
      const line = lines[lines.length - 1];
      if (line.length > 0 && lineW + textWidth(w.text.trimEnd()) > maxW && /\s$/.test(line[line.length - 1].text)) {
        lines.push([w]);
        lineW = w.width;
      } else {
        line.push(w);
        lineW += w.width;
      }
    }
    // A line's last space shouldn't count when centring it.
    for (const line of lines) {
      const last = line[line.length - 1];
      if (last) last.width = textWidth(last.text.trimEnd());
    }
    return lines;
  }

  // ------------------------------------------------------------------
  // A solid stone-grey box (colours from the health/mana panel's art)
  // with a thin darker edge.
  stoneBox(x, y, w, h, colour) {
    stroke(CONFIG.HUD_LAYOUT.stoneEdge);
    strokeWeight(2);
    fill(colour);
    rect(this.snap(x), this.snap(y), w, h, 2);
    noStroke();
  }

  // A crisp Pixelify Sans size near `size` screen units (each font pixel
  // a whole number of real pixels).
  crisp(size) {
    const k = gameScreen.scale * pixelDensity();
    const fontPixel = Math.max(1, Math.round(size * CONFIG.BOOK_FONT_PIXEL * k));
    return fontPixel / (CONFIG.BOOK_FONT_PIXEL * k);
  }

  // Text with a black outline (for titles): the outline is drawn first
  // as a thick black stroke, then the letters on top. colour: a grey or
  // [r, g, b(, a)]. alpha fades the outline too. Uses the current textAlign.
  outlinedText(str, x, y, size, colour = 255, alpha = 255) {
    textSize(this.crisp(size));
    noFill();
    stroke(0, alpha);
    strokeWeight(Math.max(2, size * CONFIG.HUD_LAYOUT.outline));
    strokeJoin(ROUND);
    text(str, x, y);
    noStroke();
    fill(colour);
    text(str, x, y);
  }

  // A dark see-through box behind HUD text. alpha 255 = solid.
  // (Only the placeholder panels still use it.)
  panel(x, y, w, h, alpha = 120) {
    noStroke();
    fill(0, alpha);
    rect(x, y, w, h, 8);
  }

  // A bar from 0 to 1 full. shade = colour of the filled part.
  bar(x, y, w, h, amount, shade) {
    noStroke();
    fill(45);
    rect(x, y, w, h, 3);
    fill(shade);
    rect(x, y, w * constrain(amount, 0, 1), h, 3);
  }

  label(str, x, y) {
    noStroke();
    fill(200);
    textAlign(LEFT, CENTER);
    textSize(11);
    text(str, x, y);
  }

  value(str, x, y, align = LEFT) {
    noStroke();
    fill(255);
    textAlign(align, CENTER);
    textSize(12);
    text(str, x, y);
  }

  dimScreen(alpha) {
    noStroke();
    fill(0, alpha);
    rect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);
  }

  // Titles: big, white, outlined in black.
  bigText(str, x, y, size) {
    textAlign(CENTER, CENTER);
    this.outlinedText(str, x, y, size, 255);
  }

  smallText(str, x, y, size = 18) {
    noStroke();
    fill(220);
    textAlign(CENTER, CENTER);
    textSize(this.crisp(size));
    text(str, x, y);
  }
}
