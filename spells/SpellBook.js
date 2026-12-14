// =====================================================================
// spells/SpellBook.js — your saved spells, shown as a SPELL BAR along
// the bottom of the screen.
//
// Each slot holds:
//   spell   — the spell data (what it does, its cost)
//   drawing — a copy of the strokes you drew, shown as a mini picture
//
//   Enter on the spell canvas  → saves the spell into the next free slot
//   Left-click a slot / keys 1–6 → that spell goes in hand
//   Right-click a slot          → deletes it
//
// The bar is saved in the browser (localStorage), so it survives reloads.
// Only the element and modifier ids are saved, not the numbers: when the
// game loads, each spell is REBUILT from the data files. So if you
// rebalance Fire in elements.js, your saved Fire spells change too.
//
// Like the drawing canvas, this is local UI: in co-op, each player has
// their own bar, and choosing a slot just sends "ready this spell".
// =====================================================================

const SPELLBOOK_STORAGE_KEY = CONFIG.STORAGE_PREFIX + "spellbook.v1";

class SpellBook {
  constructor() {
    this.slots = new Array(CONFIG.SPELL_SLOTS).fill(null); // null = empty
    this.selected = -1;  // index of the slot in hand, or -1 for none

    // Layout: a row of boxes centred along the bottom of the screen.
    this.box = 84;
    this.gap = 8;
    const total = CONFIG.SPELL_SLOTS * this.box + (CONFIG.SPELL_SLOTS - 1) * this.gap;
    this.layout();

    this.load();
  }

  // Centre the bar along the bottom. Re-done every frame, because the
  // screen's width changes with the window's shape.
  layout() {
    const total = CONFIG.SPELL_SLOTS * this.box + (CONFIG.SPELL_SLOTS - 1) * this.gap;
    this.x = (CONFIG.GAME_WIDTH - total) / 2;
    this.y = CONFIG.GAME_HEIGHT - this.box - 12;
  }

  get selectedSpell() {
    const slot = this.slots[this.selected];
    return slot ? slot.spell : null;
  }

  // ---------------- changing slots ----------------

  // Save a spell with a picture of its drawing. Returns the slot index,
  // or -1 if the bar is full. The same spell isn't saved twice: it just
  // gets selected.
  add(spell, drawing) {
    const existing = this.slots.findIndex((s) => s && s.spell.name === spell.name);
    if (existing !== -1) {
      this.selected = existing;
      this.save();
      return existing;
    }
    const free = this.slots.indexOf(null);
    if (free === -1) return -1;
    this.slots[free] = { spell, drawing };
    this.selected = free;
    this.save();
    return free;
  }

  // Can this slot be used? Every symbol in its spell must be unlocked.
  // (unlocked = null means everything is allowed.)
  usable(index, unlocked) {
    const slot = this.slots[index];
    if (!slot) return false;
    return !unlocked || spellSymbolIds(slot.spell).every((id) => unlocked.includes(id));
  }

  // Returns the spell in that slot (or null if it's empty or locked).
  select(index, unlocked = null) {
    if (!this.usable(index, unlocked)) return null;
    this.selected = index;
    this.save();
    return this.slots[index].spell;
  }

  // Move to the next usable slot (wrapping round to the start), skipping
  // empty and locked ones. Returns that spell, or null if there's none.
  next(unlocked = null) {
    const n = this.slots.length;
    for (let step = 1; step <= n; step++) {
      const i = (this.selected + step + n) % n;
      if (this.usable(i, unlocked)) return this.select(i, unlocked);
    }
    return null;
  }

  // Empty every slot (a new run starts with a clean bar).
  clearAll() {
    this.slots = new Array(CONFIG.SPELL_SLOTS).fill(null);
    this.selected = -1;
    this.save();
  }

  remove(index) {
    if (!this.slots[index]) return;
    this.slots[index] = null;
    if (this.selected === index) this.selected = -1;
    this.save();
  }

  // Turn the canvas strokes into a small, saveable picture: just the
  // points (rounded), the stroke type, and whether it was used/ignored.
  static snapshot(drawingCanvas) {
    const r = drawingCanvas.buildResult;
    return drawingCanvas.strokes.map((s) => ({
      type: s.type,
      status: r ? (s.type === "symbol" ? r.symbolStatus.get(s) : r.connectorStatus.get(s)) : "used",
      points: s.points.map((p) => [Math.round(p.x), Math.round(p.y)]),
    }));
  }

  // ---------------- saving & loading ----------------

  save() {
    const data = {
      selected: this.selected,
      slots: this.slots.map((s) => s && {
        element: s.spell.element,
        modifiers: [...s.spell.modifiers, ...s.spell.noEffect],
        drawing: s.drawing,
      }),
    };
    try {
      localStorage.setItem(SPELLBOOK_STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn("Couldn't save the spell bar:", err);
    }
  }

  load() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(SPELLBOOK_STORAGE_KEY));
    } catch (err) {
      console.warn("Couldn't read the saved spell bar:", err);
    }
    if (!data || !Array.isArray(data.slots)) return;

    data.slots.slice(0, CONFIG.SPELL_SLOTS).forEach((s, i) => {
      // Skip spells whose element no longer exists, and drop modifiers
      // that were removed from the game (like Pierce).
      if (!s || !ELEMENTS[s.element]) return;
      const mods = s.modifiers.filter((id) => MODIFIERS[id]);
      this.slots[i] = { spell: SpellBuilder.makeSpell(s.element, mods), drawing: s.drawing || [] };
    });
    this.selected = this.slots[data.selected] ? data.selected : -1;
  }

  // ---------------- mouse & drawing ----------------

  // Which slot is at this game-coordinate point? -1 = none.
  slotAt(gx, gy) {
    const art = this.artLayout();
    if (art) {
      for (let i = 0; i < art.slots.length; i++) {
        const r = art.slots[i];
        if (gx >= r.x && gx <= r.x + r.w && gy >= r.y && gy <= r.y + r.h) return i;
      }
      return -1;
    }
    this.layout();
    if (gy < this.y || gy > this.y + this.box) return -1;
    for (let i = 0; i < this.slots.length; i++) {
      const bx = this.x + i * (this.box + this.gap);
      if (gx >= bx && gx <= bx + this.box) return i;
    }
    return -1;
  }

  // player: the local player (for mana, to dim spells you can't afford).
  // ---------------- the art version (spell_slots.png) ----------------

  // Where the slot papers are on screen, or null without the art:
  //   { s (screen units per art pixel), x, y (image's top-left),
  //     box (its solid part on screen), slots: [{x, y, w, h}] }
  // Centred along the bottom, HUD_LAYOUT.margin above the screen edge.
  artLayout() {
    const img = hud && hud.art && hud.art.spellSlots;
    if (!img) return null;
    if (!this.slotsBox) this.slotsBox = hud.solidBox(img);
    const L = CONFIG.HUD_LAYOUT, b = this.slotsBox;
    const s = hud.bottomScale(); // smaller on narrow windows so the whole bar fits
    const solidW = (b.x1 - b.x0 + 1) * s, solidH = (b.y1 - b.y0 + 1) * s;
    const left = (CONFIG.GAME_WIDTH - solidW) / 2;
    const top = CONFIG.GAME_HEIGHT - L.margin - solidH;
    const x = hud.snap(left - b.x0 * s), y = hud.snap(top - b.y0 * s);
    const slots = L.slots.slice(0, CONFIG.SPELL_SLOTS).map((r) => ({ x: x + r.x * s, y: y + r.y * s, w: r.w * s, h: r.h * s }));
    return { s, x, y, box: { x: left, y: top, w: solidW, h: solidH }, slots };
  }

  // Each paper drawn from spell_slots.png (the one in hand lifted a
  // little), with its hotkey number and, if a spell is saved there, the
  // spell's symbols: the element big, its modifiers small underneath.
  // Locked spells are faded a lot, ones you can't afford a little.
  drawArt(player, art) {
    const img = hud.art.spellSlots;
    const L = CONFIG.HUD_LAYOUT, s = art.s;
    const ctx = drawingContext;
    // The controls hint above the slots (not during the tutorial: its
    // instructions sit there instead).
    textAlign(LEFT, BOTTOM);
    if (!game.tutorial) {
      hud.outlinedText("Space = next  ·  1–" + CONFIG.SPELL_SLOTS + " / click = choose  ·  right-click = delete",
        hud.snap(art.box.x), hud.snap(art.box.y - 8), 12, 255);
    }

    for (let i = 0; i < this.slots.length && i < L.slots.length; i++) {
      const r = L.slots[i];
      const lift = i === this.selected ? L.slotLift * s : 0;
      // The paper itself (2 art pixels of room around it). The one in hand
      // first gets a light outline around the paper's shape.
      const crop = { x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 };
      const dx = art.x + crop.x * s, dy = art.y + crop.y * s - lift, dw = crop.w * s, dh = crop.h * s;
      if (i === this.selected) hud.shapeRing(img.canvas || img.elt, dx, dy, dw, dh, L.slotOutlineColour, L.slotOutline * s, crop);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img.canvas || img.elt, crop.x, crop.y, crop.w, crop.h, dx, dy, dw, dh);
      const px = art.x + r.x * s, py = art.y + r.y * s - lift, pw = r.w * s, ph = r.h * s;

      const slot = this.slots[i];
      if (slot) {
        const usable = this.usable(i, player.unlocked);
        ctx.globalAlpha = !usable ? 0.3 : (player.mana < SpellBuilder.quickCost(slot.spell) ? 0.55 : 1);
        this.drawSymbols(slot.spell, px, py, pw, ph, s);
        ctx.globalAlpha = 1;
      }
      ctx.imageSmoothingEnabled = true;

      // Hotkey number, top-left of the paper.
      push();
      if (bookArt && bookArt.font) textFont(bookArt.font);
      noStroke();
      fill(i === this.selected ? CONFIG.BOOK_INK_SYMBOL : CONFIG.BOOK_INK);
      textAlign(LEFT, TOP);
      textSize(hud.pixelFontSize(L.slotNumberSize));
      text(i + 1, hud.snap(px + 3 * s), hud.snap(py + 1 * s));
      pop();
    }
  }

  // A spell's symbols inside a paper (screen rect px, py, pw, ph): the
  // element symbol in the upper part, the modifiers in a row below it,
  // smaller (and squeezed to fit if there are many).
  drawSymbols(spell, px, py, pw, ph, s) {
    const sym = (id) => bookArt && bookArt.symbols[id];
    const drawSym = (id, cx, cy, scale) => {
      const img = sym(id);
      if (!img) return;
      const b = bookArt.symbolBoxes[id];
      drawingContext.drawImage(img.canvas || img.elt, b.x, b.y, b.w, b.h,
        cx - (b.w * scale) / 2, cy - (b.h * scale) / 2, b.w * scale, b.h * scale);
    };
    const mods = [...spell.modifiers, ...(spell.noEffect || [])];
    // Element: as big as fits in the top 60% of the paper.
    const eb = bookArt.symbolBoxes[spell.element];
    if (eb) {
      const fit = Math.min((pw * 0.6) / eb.w, (ph * (mods.length ? 0.42 : 0.6)) / eb.h, s);
      drawSym(spell.element, px + pw / 2, py + ph * (mods.length ? 0.42 : 0.55), fit);
    }
    if (mods.length === 0) return;
    // Modifiers: a row along the bottom.
    const cell = Math.min((pw * 0.9) / mods.length, ph * 0.32);
    mods.forEach((id, j) => {
      const b = bookArt.symbolBoxes[id];
      if (!b) return;
      const fit = Math.min((cell * 0.9) / b.w, (cell * 0.9) / b.h, s * 0.7);
      drawSym(id, px + pw / 2 + (j - (mods.length - 1) / 2) * cell, py + ph * 0.8, fit);
    });
  }

  draw(player) {
    const art = this.artLayout();
    if (art) {
      this.drawArt(player, art);
      return;
    }
    this.layout();
    const mana = player.mana;
    noStroke();
    fill(255);
    textAlign(LEFT, BOTTOM);
    textSize(12);
    text("SPELL BAR   Space = next  ·  1–" + CONFIG.SPELL_SLOTS + " / click = choose  ·  right-click = delete",
      this.x, this.y - 10);

    for (let i = 0; i < this.slots.length; i++) {
      const bx = this.x + i * (this.box + this.gap);
      const slot = this.slots[i];
      const isSel = i === this.selected;
      // The selected slot sits a little higher, so it stands out.
      const by = isSel ? this.y - 6 : this.y;

      fill(slot ? 230 : 140, 235);
      stroke(isSel ? 255 : 40);
      strokeWeight(isSel ? 4 : 1);
      rect(bx, by, this.box, this.box, 6);

      // Hotkey number.
      noStroke();
      fill(30);
      textAlign(LEFT, TOP);
      textSize(12);
      text(i + 1, bx + 5, by + 4);

      if (!slot) {
        fill(80);
        textAlign(CENTER, CENTER);
        textSize(11);
        text("EMPTY", bx + this.box / 2, by + this.box / 2);
        continue;
      }
      if (isSel) {
        fill(30);
        textAlign(RIGHT, TOP);
        textSize(9);
        text("IN HAND", bx + this.box - 5, by + 5);
      }

      // The mini drawing, between the number and the name.
      this.drawMini(slot.drawing, bx + 6, by + 16, this.box - 12, this.box - 40);

      // Name and cost. Casting from the bar is a quick-cast, so show that price.
      const quickCost = SpellBuilder.quickCost(slot.spell);
      fill(20);
      textAlign(CENTER, BOTTOM);
      textSize(9);
      text(this.shortName(slot.spell), bx + this.box / 2, by + this.box - 14);
      textSize(10);
      text(quickCost + " mana", bx + this.box / 2, by + this.box - 3);

      // Locked (uses a symbol you haven't earned this run)? Or can't
      // afford it right now? Dim the whole slot.
      if (!this.usable(i, player.unlocked)) {
        fill(40, 190);
        rect(bx, by, this.box, this.box, 6);
        fill(235);
        textAlign(CENTER, CENTER);
        textSize(12);
        text("LOCKED", bx + this.box / 2, by + this.box / 2);
      } else if (mana < quickCost) {
        fill(60, 140);
        rect(bx, by, this.box, this.box, 6);
      }
    }
  }

  // "Fire + Enlarge + Split" is too long for a slot: use initials for
  // the modifiers, e.g. "Fire +E+S".
  shortName(spell) {
    const mods = [...spell.modifiers].map((id) => MODIFIERS[id].name[0]);
    return ELEMENTS[spell.element].name + (mods.length ? " +" + mods.join("+") : "");
  }

  // Draw saved strokes shrunk to fit a box (keeping their proportions).
  drawMini(drawing, x, y, w, h) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of drawing) {
      for (const [px, py] of s.points) {
        minX = Math.min(minX, px); maxX = Math.max(maxX, px);
        minY = Math.min(minY, py); maxY = Math.max(maxY, py);
      }
    }
    if (minX === Infinity) return; // nothing to draw
    const scale = Math.min(w / ((maxX - minX) || 1), h / ((maxY - minY) || 1));
    const ox = x + (w - (maxX - minX) * scale) / 2;
    const oy = y + (h - (maxY - minY) * scale) / 2;

    noFill();
    for (const s of drawing) {
      const faded = s.status === "ignored" || s.status === "loose";
      if (s.type === "symbol") {
        stroke(faded ? 170 : 30);
        strokeWeight(1.5);
      } else {
        stroke(faded ? 185 : 110);
        strokeWeight(1);
        drawingContext.setLineDash([3, 2]);
      }
      beginShape();
      for (const [px, py] of s.points) vertex(ox + (px - minX) * scale, oy + (py - minY) * scale);
      endShape();
      drawingContext.setLineDash([]);
    }
  }
}
