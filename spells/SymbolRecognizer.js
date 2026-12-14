// =====================================================================
// spells/SymbolRecognizer.js — knows your recorded symbols and decides
// which one a new stroke is.
//
// It keeps a list of TEMPLATES: example drawings of each symbol. To
// recognise a stroke, it compares it with every template (using the $P
// recognizer) and picks the closest. If even the closest isn't close
// enough (score below CONFIG.RECOGNIZE_MIN_SCORE), the answer is
// "unknown" instead of a bad guess.
//
// Where templates come from:
//   1. Your browser's localStorage, if you've used the recorder before.
//   2. Otherwise data/templates.js (DEFAULT_TEMPLATES).
// =====================================================================

// The name under which templates are saved in the browser.
// ".v1" lets us change the format later without reading old data wrongly.
const TEMPLATE_STORAGE_KEY = CONFIG.STORAGE_PREFIX + "templates.v1";

class SymbolRecognizer {
  constructor() {
    // Every symbol the game knows about, built from the data files:
    // [{ id: "fire", name: "Fire", kind: "element" }, ...]
    this.symbols = [
      ...Object.keys(ELEMENTS).map((id) => ({ id, name: ELEMENTS[id].name, kind: "element" })),
      ...Object.keys(MODIFIERS).map((id) => ({ id, name: MODIFIERS[id].name, kind: "modifier" })),
    ];

    this.raw = {};        // { fire: [ [[x,y],...], ... ] } as recorded
    this.prepared = [];   // [{ id, cloud }] normalised, ready to compare
    this.representatives = {}; // cache for representative()
    this.load();
  }

  // Look up a symbol's info by id. Returns undefined if unknown.
  getSymbol(id) {
    return this.symbols.find((s) => s.id === id);
  }

  // ---------------- loading & saving ----------------

  load() {
    let data = null;
    // localStorage can fail (private windows, blocked storage), so
    // "try" it and carry on without it if it throws an error.
    try {
      const saved = localStorage.getItem(TEMPLATE_STORAGE_KEY);
      if (saved) data = JSON.parse(saved);
    } catch (err) {
      console.warn("Couldn't read saved templates:", err);
    }
    if (!data) data = DEFAULT_TEMPLATES;

    // Keep only templates for symbols that exist in the data files.
    this.raw = {};
    for (const s of this.symbols) {
      this.raw[s.id] = Array.isArray(data[s.id]) ? data[s.id] : [];
    }
    this.rebuild();
  }

  save() {
    try {
      localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(this.raw));
    } catch (err) {
      console.warn("Couldn't save templates:", err);
    }
  }

  // Re-normalise every template. Only needed when templates change.
  rebuild() {
    this.representatives = {}; // forget cached "typical" drawings
    this.prepared = [];
    for (const id in this.raw) {
      for (const stroke of this.raw[id]) {
        const points = stroke.map(([x, y]) => ({ x, y }));
        this.prepared.push({ id, cloud: PRecognizer.normalize(points) });
      }
    }
  }

  // The most TYPICAL drawing of a symbol: the template that is, on
  // average, closest to all the others. Used as the clean icon on the
  // canvas and in the legend. Returns [[x,y],...] or null if none.
  // Worked out once, then remembered until templates change.
  representative(id) {
    if (this.representatives[id] !== undefined) return this.representatives[id];
    const list = this.raw[id] || [];
    let best = null;
    if (list.length > 0) {
      const clouds = this.prepared.filter((t) => t.id === id).map((t) => t.cloud);
      // Compare against at most 8 others, so big template sets stay quick.
      const sample = clouds.slice(0, 8);
      let bestTotal = Infinity;
      clouds.forEach((c, i) => {
        let total = 0;
        for (const other of sample) total += PRecognizer.distance(c, other);
        if (total < bestTotal) { bestTotal = total; best = list[i]; }
      });
    }
    this.representatives[id] = best;
    return best;
  }

  // ---------------- editing templates ----------------

  count(id) {
    return this.raw[id] ? this.raw[id].length : 0;
  }

  // points: [{x, y}, ...] from a drawn stroke
  addTemplate(id, points) {
    // Store as compact whole-number [x, y] pairs.
    this.raw[id].push(points.map((p) => [Math.round(p.x), Math.round(p.y)]));
    this.rebuild();
    this.save();
  }

  removeLastTemplate(id) {
    if (this.count(id) === 0) return false;
    this.raw[id].pop();
    this.rebuild();
    this.save();
    return true;
  }

  // Text to paste into data/templates.js.
  exportText() {
    return "// Exported from the template recorder. Paste into data/templates.js\n" +
      "const DEFAULT_TEMPLATES = " + JSON.stringify(this.raw) + ";\n";
  }

  // ---------------- recognising ----------------

  // points: [{x, y}, ...]. Returns:
  //   { id: "fire" or null, score: 0..1, reason: "...", candidates: [...] }
  // candidates = every symbol's best score, best first (for testing).
  recognize(points) {
    if (this.prepared.length === 0) {
      return { id: null, score: 0, reason: "No templates recorded yet", candidates: [] };
    }

    const cloud = PRecognizer.normalize(points);

    // Best (smallest) distance for each symbol id.
    const bestById = {};
    for (const t of this.prepared) {
      const d = PRecognizer.distance(cloud, t.cloud);
      if (bestById[t.id] === undefined || d < bestById[t.id]) bestById[t.id] = d;
    }

    // Turn into a sorted list of { id, score }.
    const candidates = Object.keys(bestById)
      .map((id) => ({ id, score: PRecognizer.scoreFromDistance(bestById[id]) }))
      .sort((a, b) => b.score - a.score);

    const top = candidates[0];
    if (top.score < CONFIG.RECOGNIZE_MIN_SCORE) {
      return { id: null, score: top.score, reason: "Not close enough to any symbol", candidates };
    }
    return { id: top.id, score: top.score, reason: "", candidates };
  }
}
