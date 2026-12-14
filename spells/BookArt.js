// =====================================================================
// spells/BookArt.js — the spell book's pictures: loading, placing and
// drawing them, and answering "is this point on the drawable page?".
//
// The book picture (718 x 344 "book pixels") is centred on screen and
// scaled to CONFIG.BOOK_HEIGHT_FRACTION of the screen height. Every
// other picture is placed in those same book pixels, so they all move
// and scale together.
//
// To test whether a point is on something, we look at the ALPHA
// (see-through-ness) of that picture's pixel under the point: 0 = clear,
// 255 = solid. That's why clicks follow the drawn shape exactly, not a
// rectangle around it.
// =====================================================================

class BookArt {
  // Load every picture and the font. Call once, with "await", in setup().
  async load() {
    this.book = await loadImage(BOOK_ART.book);
    this.drawArea = await loadImage(BOOK_ART.drawArea);
    this.tools = {};
    for (const [name, path] of Object.entries(BOOK_ART.tools)) {
      this.tools[name] = await loadImage(path);
    }
    // The font: your file first; if it's missing (e.g. a copy of the game
    // uploaded without it), the same font from a public font server; if
    // that can't be reached either, a plain built-in font.
    this.font = "monospace";
    for (const path of [BOOK_ART.font, BOOK_ART.fontOnline]) {
      try {
        this.font = await loadFont(path);
        break;
      } catch (err) {
        console.warn("Couldn't load the book font from " + path);
      }
    }
    this.symbols = {};
    for (const [id, path] of Object.entries(BOOK_ART.symbols)) {
      this.symbols[id] = await loadImage(path);
    }
    // Each symbol's solid part (its picture has see-through margins), so
    // it can be centred on its slot exactly.
    this.symbolBoxes = {};
    this.symbolsBlue = {};
    this.symbolsTrace = {}; // the tutorial's trace outlines (symbol ink colour)
    for (const [id, img] of Object.entries(this.symbols)) {
      const mask = this.alphaOf(img);
      this.symbolBoxes[id] = this.boxOf(mask);
      // A blue copy, for when you've drawn this symbol on the page.
      this.symbolsBlue[id] = this.stencil(mask, CONFIG.BOOK_SYMBOL_HIGHLIGHT);
      this.symbolsTrace[id] = this.stencil(mask, CONFIG.BOOK_INK_SYMBOL);
    }

    // Keep the alpha of the drawable-area picture, so isDrawable() can
    // look it up quickly, and find the rectangle around its white part.
    this.drawMask = this.alphaOf(this.drawArea);
    this.pageBox = this.boxOf(this.drawMask);
    // The rectangle around everything solid (the book plus the tools), so
    // the empty margins of book.png don't count when fitting it on screen.
    this.toolMasks = {};
    let box = this.boxOf(this.alphaOf(this.book));
    for (const [name, img] of Object.entries(this.tools)) {
      this.toolMasks[name] = this.alphaOf(img);
      const b = this.boxOf(this.toolMasks[name]);
      const at = CONFIG.BOOK_TOOLS[name];
      box = this.unionOf(box, { x: at.x + b.x, y: at.y + b.y, w: b.w, h: b.h });
    }
    this.contentBox = box;

    // The highlight outline for each pot, made once from its alpha.
    this.outlines = {
      potSymbol: this.makeOutline(this.toolMasks.potSymbol),
      potConnect: this.makeOutline(this.toolMasks.potConnect),
    };
    this.layout();
  }

  // A picture's alpha values as a plain list: alpha of pixel (x, y) is
  // alpha[y * width + x]. (p5's pixels list holds R, G, B, A for each
  // pixel in turn, so alpha is every 4th number.)
  alphaOf(img) {
    img.loadPixels();
    const w = img.width, h = img.height;
    // d = real pixels per image pixel (1 for a loaded PNG).
    const d = img.pixelDensity ? img.pixelDensity() : 1;
    const alpha = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((y * d) * (w * d) + x * d) * 4;
        alpha[y * w + x] = img.pixels[i + 3];
      }
    }
    return { w, h, alpha };
  }

  // The rectangle (book pixels) around a mask's solid part.
  boxOf(mask) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = 0; y < mask.h; y++) {
      for (let x = 0; x < mask.w; x++) {
        if (mask.alpha[y * mask.w + x] < 128) continue;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  // A picture of an outline around a mask's solid part: every see-through
  // pixel within BOOK_HIGHLIGHT_THICKNESS of a solid one is coloured.
  // It's thickness pixels bigger on every side than the mask.
  makeOutline(mask) {
    const t = CONFIG.BOOK_HIGHLIGHT_THICKNESS;
    const c = CONFIG.BOOK_HIGHLIGHT_COLOR;
    const w = mask.w + 2 * t, h = mask.h + 2 * t;
    const solid = (x, y) => x >= 0 && y >= 0 && x < mask.w && y < mask.h && mask.alpha[y * mask.w + x] >= 128;
    const img = createImage(w, h);
    img.loadPixels();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const mx = x - t, my = y - t; // the same spot in the mask
        if (solid(mx, my)) continue;
        let near = false;
        for (let dy = -t; dy <= t && !near; dy++) {
          for (let dx = -t; dx <= t && !near; dx++) {
            if (dx * dx + dy * dy <= t * t + t && solid(mx + dx, my + dy)) near = true;
          }
        }
        if (!near) continue;
        const i = (y * w + x) * 4;
        img.pixels[i] = c[0]; img.pixels[i + 1] = c[1]; img.pixels[i + 2] = c[2]; img.pixels[i + 3] = 255;
      }
    }
    img.updatePixels();
    return img;
  }

  // Recolour by STENCIL: a new picture where every pixel is colour c,
  // with the see-through-ness (alpha) copied from the mask. So the shape
  // is exactly the original's, in a solid new colour (unlike tint(),
  // which multiplies colours and would darken or muddy them).
  stencil(mask, c) {
    const img = createImage(mask.w, mask.h);
    img.loadPixels();
    for (let i = 0; i < mask.w * mask.h; i++) {
      img.pixels[i * 4] = c[0];
      img.pixels[i * 4 + 1] = c[1];
      img.pixels[i * 4 + 2] = c[2];
      img.pixels[i * 4 + 3] = mask.alpha[i];
    }
    img.updatePixels();
    return img;
  }

  // Which tool (if any) is under this screen point? Checks the alpha of
  // each tool's own picture, so only its drawn shape counts.
  // shown(name): optional test, false = that tool is hidden (tutorial).
  toolAt(gx, gy, shown = null) {
    const b = this.toBook(gx, gy);
    for (const [name, mask] of Object.entries(this.toolMasks)) {
      if (shown && !shown(name)) continue;
      const at = CONFIG.BOOK_TOOLS[name];
      if (this.alphaAt(mask, b.x, b.y, at.x, at.y) >= 128) return name;
    }
    return null;
  }

  // The smallest rectangle holding both rectangles a and b.
  unionOf(a, b) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return {
      x, y,
      w: Math.max(a.x + a.w, b.x + b.w) - x,
      h: Math.max(a.y + a.h, b.y + b.h) - y,
    };
  }

  // Work out the book's scale and position for the current screen size,
  // so the solid part (contentBox) is centred and fills
  // BOOK_HEIGHT_FRACTION of the height. Call whenever the window changes.
  //
  // The scale is then rounded so each book pixel is a WHOLE number of
  // real screen pixels (2, 3, 4...), and the position lands on a real
  // pixel. Together with drawing the art without smoothing, every art
  // pixel comes out as an equal, sharp square. (So the book's size moves
  // in small steps as the window changes, staying close to the fraction.)
  layout() {
    const c = this.contentBox;
    const wanted = CONFIG.BOOK_HEIGHT_FRACTION * CONFIG.GAME_HEIGHT / c.h;
    const widest = CONFIG.BOOK_WIDTH_FRACTION * CONFIG.GAME_WIDTH / c.w;
    const k = this.realPixels();
    let n = Math.max(1, Math.round(Math.min(wanted, widest) * k)); // real px per book px
    if (n > 1 && n / k > widest) n--; // rounding up mustn't overflow the width
    this.scale = n / k;
    // x, y = where book pixel (0, 0) lands on screen.
    this.x = this.snap((CONFIG.GAME_WIDTH - c.w * this.scale) / 2 - c.x * this.scale);
    this.y = this.snap((CONFIG.GAME_HEIGHT - c.h * this.scale) / 2 - c.y * this.scale);
  }

  // Screen units → book pixels, and back.
  toBook(gx, gy) {
    return { x: (gx - this.x) / this.scale, y: (gy - this.y) / this.scale };
  }
  toScreen(bx, by) {
    return { x: this.x + bx * this.scale, y: this.y + by * this.scale };
  }

  // The drawable page's rectangle in screen units (where the spell
  // canvas puts its strokes).
  pageRect() {
    const b = this.pageBox;
    const p = this.toScreen(b.x, b.y);
    return { x: p.x, y: p.y, w: b.w * this.scale, h: b.h * this.scale };
  }

  // Alpha of a mask at book pixel (bx, by); ox, oy = where the mask's
  // top-left corner sits on the book. Outside the picture = 0.
  alphaAt(mask, bx, by, ox = 0, oy = 0) {
    const x = Math.floor(bx - ox), y = Math.floor(by - oy);
    if (x < 0 || y < 0 || x >= mask.w || y >= mask.h) return 0;
    return mask.alpha[y * mask.w + x];
  }

  // Is this screen point on the drawable part of the right page?
  isDrawable(gx, gy) {
    const b = this.toBook(gx, gy);
    return this.alphaAt(this.drawMask, b.x, b.y) >= 128;
  }

  // Real screen pixels per screen unit (the game's zoom x the screen's
  // pixel density, e.g. 2 on a Retina screen).
  realPixels() {
    return gameScreen.scale * pixelDensity();
  }

  // A crisp text size (screen units) near CONFIG.BOOK_TEXT_SIZES[name]
  // (book pixels, so it scales with the book; "hint" = the corner hint's
  // fixed size): one that makes each font pixel a whole number of real
  // pixels.
  fontSize(name) {
    const wanted = name === "hint" ? CONFIG.BOOK_HINT_TEXT_SIZE : CONFIG.BOOK_TEXT_SIZES[name] * this.scale;
    const k = this.realPixels();
    const fontPixel = Math.max(1, Math.round(wanted * CONFIG.BOOK_FONT_PIXEL * k)); // real pixels
    return fontPixel / (CONFIG.BOOK_FONT_PIXEL * k);
  }

  // Round a position to a whole real pixel, so the font's pixels line up
  // with the screen's (otherwise they'd fall between pixels and blur).
  snap(v) {
    const k = this.realPixels();
    return Math.round(v * k) / k;
  }

  // Draw the book, the tools and their labels (in screen units).
  // activePot: "potSymbol" or "potConnect", the pot to outline.
  // shown(name): optional test, false = don't draw that tool (tutorial).
  // glow: tool names the tutorial highlights (outlined, pulsing bigger).
  draw(activePot, shown = null, glow = []) {
    const isShown = (name) => !shown || shown(name);
    const s = this.scale;
    // No smoothing: each art pixel is stretched into a sharp square.
    drawingContext.imageSmoothingEnabled = false;
    image(this.book, this.x, this.y, this.book.width * s, this.book.height * s);

    // The active pot's outline (behind the pot; pixels kept square).
    const outline = this.outlines[activePot];
    if (outline && isShown(activePot)) {
      const t = CONFIG.BOOK_HIGHLIGHT_THICKNESS;
      const at = CONFIG.BOOK_TOOLS[activePot];
      const p = this.toScreen(at.x - t, at.y - t);
      image(outline, p.x, p.y, outline.width * s, outline.height * s);
    }
    for (const [name, img] of Object.entries(this.tools)) {
      if (!isShown(name)) continue;
      const at = CONFIG.BOOK_TOOLS[name];
      const p = this.toScreen(at.x, at.y);
      let r = { x: p.x, y: p.y, w: img.width * s, h: img.height * s };
      if (glow.includes(name)) {
        r = hud.grow(r.x, r.y, r.w, r.h, hud.pulseScale()); // bigger, around its middle
        hud.outlineImage(img, r.x, r.y, r.w, r.h);
        drawingContext.imageSmoothingEnabled = false;
      }
      image(img, r.x, r.y, r.w, r.h);
    }
    drawingContext.imageSmoothingEnabled = true; // back to normal

    // The words on the tools.
    push();
    textFont(this.font);
    textSize(this.fontSize("label"));
    textAlign(CENTER, CENTER);
    noStroke();
    fill(CONFIG.BOOK_INK);
    for (const [name, label] of Object.entries(CONFIG.BOOK_TOOL_LABELS)) {
      if (!isShown(name)) continue;
      const at = CONFIG.BOOK_TOOLS[name];
      const p = this.toScreen(at.x + label.x, at.y + label.y);
      text(label.text, this.snap(p.x), this.snap(p.y));
    }
    pop();
  }
}
