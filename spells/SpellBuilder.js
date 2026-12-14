// =====================================================================
// spells/SpellBuilder.js — turns a drawing into a SPELL.
//
// Input: the recognised symbol strokes and the connecting-line strokes
// from the DrawingCanvas.
//
// Steps:
//   1. CONNECTIONS — for each connecting line, find which symbol each of
//      its two ends touches. Each line that touches two different
//      symbols links them together.
//   2. CHECK — exactly one element, no unrecognised symbols in the spell,
//      not too many modifiers.
//   3. WALK THE LINKS — start at the element and follow the links to
//      every symbol you can reach, directly or through other modifiers
//      (a "graph search"). Only those modifiers count. Everything else
//      is ignored and shown greyed out.
//   4. STATS & COST — start from the element's stats in elements.js and
//      apply each connected modifier's effects from modifiers.js.
//
// Output, a "build result":
//   {
//     ok: true/false,
//     spell: { element, modifiers, noEffect, stats, cost, name } or null,
//     errors:   ["..."]  why it can't be cast (when ok is false)
//     warnings: ["..."]  things that were ignored (spell still works)
//     symbolStatus:    Map(stroke → "used" | "ignored" | "problem")
//     connectorStatus: Map(stroke → "linked" | "loose")
//     connectorEnds:   Map(stroke → [touchesStart, touchesEnd])
//   }
// A spell is plain data, so it can be saved, sent over a network, or
// cast later by quick-draw without the drawing.
// =====================================================================

const SpellBuilder = {
  // unlocked: symbol ids the player may use (null/undefined = all).
  build(drawing, unlocked) {
    const symbols = drawing.symbols;
    const connectors = drawing.connectors;

    const result = {
      ok: false,
      spell: null,
      errors: [],
      warnings: [],
      symbolStatus: new Map(),
      connectorStatus: new Map(),
      connectorEnds: new Map(),
      connectorTargets: new Map(), // line → [symbol at start, symbol at end] (or null)
    };

    // ---------- 1. CONNECTIONS ----------
    // links[i] = list of symbol indexes connected to symbol i.
    const links = symbols.map(() => []);
    for (const line of connectors) {
      const first = line.points[0];
      const last = line.points[line.points.length - 1];
      const a = this.findTouchedSymbol(first, symbols);
      const b = this.findTouchedSymbol(last, symbols);
      result.connectorEnds.set(line, [a !== -1, b !== -1]);
      result.connectorTargets.set(line, [symbols[a] || null, symbols[b] || null]);

      if (a !== -1 && b !== -1 && a !== b) {
        links[a].push(b);
        links[b].push(a);
        result.connectorStatus.set(line, "linked");
      } else {
        result.connectorStatus.set(line, "loose");
      }
    }
    const looseLines = connectors.filter((c) => result.connectorStatus.get(c) === "loose").length;
    if (looseLines > 0) {
      result.warnings.push(looseLines + " connecting line(s) don't touch two symbols");
    }

    // ---------- 2. CHECK: exactly one element ----------
    // What kind is each symbol? "element", "modifier" or "unknown".
    const kinds = symbols.map((s) => this.kindOf(s));

    // Any LOCKED symbol (recognised, but not earned yet) stops the spell.
    if (unlocked) {
      const locked = symbols.filter((s) => s.recognized && s.recognized.id && !unlocked.includes(s.recognized.id));
      if (locked.length > 0) {
        const names = [...new Set(locked.map((s) => (ELEMENTS[s.recognized.id] || MODIFIERS[s.recognized.id]).name))];
        result.errors.push(names.join(", ") + " is locked: earn it from a reward card after a wave");
        symbols.forEach((s) => result.symbolStatus.set(s, locked.includes(s) ? "locked" : "ignored"));
        return result;
      }
    }

    const elementIndexes = [];
    kinds.forEach((k, i) => { if (k === "element") elementIndexes.push(i); });

    if (symbols.length === 0) {
      result.errors.push("Draw an element symbol to start a spell");
      return result;
    }
    if (elementIndexes.length === 0) {
      result.errors.push("No element: every spell needs one element (" + this.elementNames() + ")");
      symbols.forEach((s, i) => result.symbolStatus.set(s, kinds[i] === "unknown" ? "problem" : "ignored"));
      return result;
    }
    if (elementIndexes.length > 1) {
      result.errors.push("Too many elements: a spell can only have ONE (found " + elementIndexes.length + ")");
      symbols.forEach((s, i) => result.symbolStatus.set(s, kinds[i] === "element" ? "problem" : "ignored"));
      return result;
    }

    // ---------- 3. WALK THE LINKS from the element ----------
    // "Breadth-first search": visit the element, then everything linked
    // to it, then everything linked to THOSE, and so on.
    const start = elementIndexes[0];
    const reached = new Set([start]);
    const queue = [start];
    while (queue.length > 0) {
      const current = queue.shift(); // take the first item off the queue
      for (const next of links[current]) {
        if (!reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }

    // Sort every symbol into used / ignored / problem.
    let ignoredCount = 0;
    const unknownConnected = [];
    const modifierIds = []; // connected modifiers, in the order reached
    symbols.forEach((s, i) => {
      if (!reached.has(i)) {
        result.symbolStatus.set(s, "ignored");
        ignoredCount++;
      } else if (kinds[i] === "unknown") {
        result.symbolStatus.set(s, "problem");
        unknownConnected.push(s);
      } else {
        result.symbolStatus.set(s, "used");
        if (kinds[i] === "modifier") modifierIds.push(s.recognized.id);
      }
    });
    if (ignoredCount > 0) {
      result.warnings.push(ignoredCount + " symbol(s) not connected to the element: ignored");
    }
    if (unknownConnected.length > 0) {
      result.errors.push("A connected symbol wasn't recognised. Redraw it or undo it (Backspace)");
    }
    if (modifierIds.length > CONFIG.MAX_MODIFIERS) {
      result.errors.push("Too many modifiers: " + modifierIds.length + " (max " + CONFIG.MAX_MODIFIERS + ")");
    }
    if (result.errors.length > 0) return result;

    // ---------- 4. STATS & COST ----------
    const elementId = symbols[start].recognized.id;
    result.spell = this.makeSpell(elementId, modifierIds);
    if (result.spell.noEffect.length > 0) {
      // Either the modifier does nothing for this element, or it's an
      // extra copy of a "set" modifier like Split.
      result.warnings.push("Had no effect, so free: " +
        result.spell.noEffect.map((id) => MODIFIERS[id].name).join(", "));
    }
    result.ok = true;
    return result;
  },

  // Build the spell data from an element id and a list of modifier ids.
  // Kept separate so the spell bar can rebuild a saved spell
  // without a drawing.
  makeSpell(elementId, modifierIds) {
    const element = ELEMENTS[elementId];
    // Copy the base stats, so changing them doesn't change elements.js.
    const stats = { ...element.stats };
    const applied = [];   // modifiers that changed something
    const noEffect = [];  // modifiers that changed nothing (not charged)
    const timesUsed = {}; // how many times each modifier has been applied

    for (const id of modifierIds) {
      const effect = MODIFIERS[id].effects[elementId];
      const n = (timesUsed[id] || 0) + 1; // this is copy number n
      let changedSomething = false;

      if (effect && effect.multiply) {
        for (const stat in effect.multiply) {
          // Diminishing returns: the bonus part shrinks with each copy.
          const bonus = (effect.multiply[stat] - 1) * Math.pow(CONFIG.REPEAT_EFFECT_FACTOR, n - 1);
          stats[stat] *= 1 + bonus;
          changedSomething = true;
        }
      }
      if (effect && effect.set && n === 1) {
        // "set" effects only work once; a second copy adds nothing.
        for (const stat in effect.set) stats[stat] = effect.set[stat];
        changedSomething = true;
      }

      timesUsed[id] = n;
      if (changedSomething) applied.push(id);
      else noEffect.push(id);
    }

    return {
      element: elementId,
      modifiers: applied,
      noEffect,
      stats,
      cost: this.manaCost(element.baseCost, applied),
      name: this.spellName(elementId, applied),
    };
  },

  // Base cost + each modifier's cost, each one 25% pricier than the last.
  // Cheapest first, so the total doesn't depend on drawing order.
  manaCost(baseCost, modifierIds) {
    const costs = modifierIds.map((id) => MODIFIERS[id].cost).sort((a, b) => a - b);
    let total = baseCost;
    costs.forEach((c, i) => { total += c * (1 + CONFIG.MODIFIER_COST_STEP * i); });
    return Math.round(total);
  },

  // e.g. "Fire + Enlarge x2 + Enhance". Modifiers are listed in the
  // order they appear in modifiers.js, so the same spell always gets
  // the same name however you drew it.
  spellName(elementId, modifierIds) {
    const parts = [ELEMENTS[elementId].name];
    for (const id of Object.keys(MODIFIERS)) {
      const n = modifierIds.filter((m) => m === id).length;
      if (n > 0) parts.push(MODIFIERS[id].name + (n > 1 ? " x" + n : ""));
    }
    return parts.join(" + ");
  },

  // A one-line summary of the important numbers, for the player.
  describeStats(spell) {
    const s = spell.stats;
    const r = (n) => Math.round(n * 10) / 10; // round to 1 decimal place
    const delivery = ELEMENTS[spell.element].delivery;
    if (delivery === "projectile") {
      let text = "Damage " + r(s.damage) + "  •  Burn " + r(s.burnDps) + "/s for " + r(s.burnDuration) +
        "s  •  Size " + r(s.size);
      if (s.count > 1) text += "  •  " + s.count + " projectiles";
      if (s.explosionRadius > 0) {
        text += "  •  Explodes (radius " + r(s.explosionRadius * (s.explosionScale ?? 1)) + ", " +
          Math.round(s.explosionDamageFactor * 100) + "% damage)";
      }
      return text;
    }
    if (delivery === "shield") {
      let text = "Absorbs " + r(s.absorb) + "  •  " + r(s.duration) + "s  •  Radius " +
        r(s.radius) + "  •  Slows " + Math.round(s.slowAmount * 100) + "%";
      if (s.innerShield) {
        text += "  •  + inner shield (absorbs " + r(s.absorb * s.innerAbsorbFactor) + ", " +
          r(s.duration * s.innerDurationFactor) + "s)";
      }
      return text;
    }
    if (delivery === "teleport") {
      let text = "Teleport range " + r(s.range);
      if (s.clone) text += "  •  Leaves a clone that copies your next fire spell";
      if (s.growScale > 1) {
        text += "  •  You grow " + s.growScale + "x for " + r(s.growDuration) + "s, next spell +" +
          Math.round(s.empowerNext * 100) + "%";
      }
      return text;
    }
    return "";
  },

  // What a spell costs when quick-cast (from the bar, or recast).
  quickCost(spell) {
    return Math.ceil(spell.cost * CONFIG.QUICK_CAST_MULTIPLIER);
  },

  // A copy of a spell with its main stats boosted, e.g. amount 0.25 →
  // +25%. Which stats count as "main" is set per element (empowerStats in
  // elements.js). The original spell isn't changed, so the spell in hand
  // stays normal for later casts.
  empower(spell, amount) {
    const stats = { ...spell.stats };
    for (const stat of ELEMENTS[spell.element].empowerStats) {
      stats[stat] *= 1 + amount;
    }
    return { ...spell, stats, empowered: amount };
  },

  // ---------------- helpers ----------------

  kindOf(stroke) {
    const id = stroke.recognized && stroke.recognized.id;
    if (id && ELEMENTS[id]) return "element";
    if (id && MODIFIERS[id]) return "modifier";
    return "unknown";
  },

  elementNames() {
    return Object.values(ELEMENTS).map((e) => e.name).join(", ");
  },

  // Which symbol does this point touch? Returns its index, or -1.
  // A point "touches" a symbol if it's within CONNECT_DISTANCE of it, or
  // inside it. Recognised symbols have snapped to round ICONS, so for them
  // we measure to the icon's edge; unrecognised scribbles use their line
  // and bounding box. If several match, the closest wins.
  findTouchedSymbol(point, symbols) {
    let best = -1;
    let bestDist = Infinity;
    symbols.forEach((s, i) => {
      let d, inside;
      if (s.icon) {
        const toCentre = Math.hypot(point.x - s.icon.x, point.y - s.icon.y);
        d = Math.max(0, toCentre - s.icon.r);
        inside = toCentre <= s.icon.r;
      } else {
        d = this.distanceToStroke(point, s.points);
        inside = this.insideBox(point, s.points, 0);
      }
      if ((d <= CONFIG.CONNECT_DISTANCE || inside) && d < bestDist) {
        best = i;
        bestDist = d;
      }
    });
    return best;
  },

  // Shortest distance from point p to a stroke (a chain of line pieces).
  distanceToStroke(p, pts) {
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      best = Math.min(best, this.distanceToSegment(p, pts[i - 1], pts[i]));
    }
    if (pts.length === 1) best = Math.hypot(p.x - pts[0].x, p.y - pts[0].y);
    return best;
  },

  // Distance from point p to the straight piece between a and b.
  distanceToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    // t = how far along a→b the closest point is (0 = at a, 1 = at b).
    let t = lengthSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  },

  insideBox(p, pts, margin) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const q of pts) {
      minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
      minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
    }
    return p.x >= minX - margin && p.x <= maxX + margin && p.y >= minY - margin && p.y <= maxY + margin;
  },
};
